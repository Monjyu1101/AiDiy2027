"use strict";
// 標準版の署名はカード設定時、開発版は --stage 時。接続時は準備済みの成果物だけを読む。
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {createHash,createPrivateKey,sign,verify,randomUUID}=require("node:crypto");
const {signedMessage}=require("../../../protocol/robo_modules.cjs");
const base=path.join(os.homedir(),".aidiy","frontend_robo");
const queue="piecar-wifi-update-v2.json";
const initial="piecar-wifi-monitor-v2.json";
const app=path.resolve(__dirname,"../../raspi/direct_app.py");
const monitor=path.resolve(__dirname,"../../../piecar/raspi/piecar_monitor.py");
const format="piecar-wifi-app-v2";
const moduleFormat="piecar-wifi-device-v1";
const hash=data=>createHash("sha256").update(data).digest("hex");
const device=ca=>hash(ca.toString("ascii").replace(/\r\n/g,"\n"));
const message=(id,info)=>Buffer.from([format,id,info.v,info.sha,""].join("\n"),"ascii");

async function file(name,max) {
  const stat=await fs.lstat(name);
  if(!stat.isFile() || stat.size<1 || stat.size>max) throw Error("車体アプリのファイルを確認してください。");
  return fs.readFile(name);
}

async function readProgram(ca,dir,name) {
  let record;
  try { record=JSON.parse(await file(path.join(dir,name),48000)); }
  catch(e) {
    if(e.code==="ENOENT") return null;
    throw Error("準備済みの車体アプリを読み込めません。再作成してください。");
  }
  if(record?.device!==device(ca)) return null;
  const {info,data}=record;
  const source=Buffer.from(typeof data==="string" ? data : "","base64");
  if(record.format!==format || !Number.isSafeInteger(info?.v) || info.v<=0 ||
     !source.length || source.length>32768 || info.size!==source.length || hash(source)!==info.sha ||
     typeof info.sig!=="string" || !/^[A-Za-z0-9+/]{86}==$/.test(info.sig)) {
    throw Error("準備済みの車体アプリの照合に失敗しました。再作成してください。");
  }
  return {info:{v:info.v,sha:info.sha,size:info.size,sig:info.sig},source};
}

async function staged(ca,dir=base) {
  return await readProgram(ca,dir,queue) ?? await readProgram(ca,dir,initial);
}

// 画面からは公開済みの機器名のみ受ける。パス、ソース、署名内容は指定させない。
async function prepareModule(ca,name,current,dir=base) {
  const names=Object.keys(require("../../../piecar/raspi/commands.json"));
  if(!names.includes(name) || !/^\p{ID_Start}\p{ID_Continue}*$/u.test(name) || current.format!==moduleFormat) {
    throw Error("未対応の機器です。");
  }
  const folder=path.join(path.dirname(monitor),"機器");
  if(!(await fs.lstat(folder)).isDirectory()) throw Error("機器の配置を確認してください。");
  const input=await file(path.join(folder,name+".py"),Math.min(current.maxBytes,32768));
  const decode=data=>new TextDecoder("utf-8",{fatal:true}).decode(data).replace(/\r\n/g,"\n");
  const source=Buffer.from((name==="液晶" ? decode(await file(monitor,32768))+"\n" : "") + decode(input));
  if(source.length>Math.min(current.maxBytes,32768)) throw Error("機器のプログラムが大きすぎます。");
  const registered=await file(path.join(dir,"piecar-wifi-cert.pem"),16384);
  if(device(registered)!==device(ca)) throw Error("登録した車体が一致しません。");
  const key=createPrivateKey(await file(path.join(dir,"piecar-wifi-signing.pem"),4096));
  const version=Math.max(Date.now(),current.highestVersion+1);
  if(key.asymmetricKeyType!=="ed25519" || !Number.isSafeInteger(version)) throw Error("署名鍵か版を確認してください。");
  const info={format:moduleFormat,baseSha:current.sha,version,size:source.length,sha:hash(source)};
  const body=signedMessage(device(ca),name,info);
  const signed=sign(null,body,key);
  if(!verify(null,body,key,signed)) throw Error("署名に失敗しました。");
  info.signature=signed.toString("base64");
  return {source,info};
}

// SD 初回準備の device_bundle.py と同じ並びで一式を署名する。
async function application(read) {
  const root=path.dirname(monitor), folder=path.join(root,"機器");
  const names=Object.keys(JSON.parse(await read(path.join(root,"commands.json"))));
  const files=(await fs.readdir(folder)).filter(name=>name.endsWith(".py"));
  if ((await fs.lstat(folder)).isSymbolicLink() || files.length!==names.length ||
      names.some(name=>!/^\p{ID_Start}\p{ID_Continue}*$/u.test(name) || !files.includes(name+".py"))) {
    throw Error("機器名と命令定義が一致しません。");
  }
  const parts=[await read(monitor)];
  for(const name of names) parts.push("# "+name+".py\n"+await read(path.join(folder,name+".py")));
  parts.push(await read(app));
  return parts.join("\n");
}

async function stage(dir=base,sourceFile=null) {
  const ca=await file(path.join(dir,"piecar-wifi-cert.pem"),16384);
  const key=createPrivateKey(await file(path.join(dir,"piecar-wifi-signing.pem"),4096));
  if(key.asymmetricKeyType!=="ed25519") throw Error("署名鍵を確認してください。");
  const read=async name=>new TextDecoder("utf-8",{fatal:true}).decode(await file(name,32768)).replace(/\r\n/g,"\n");
  const source=Buffer.from(sourceFile ? await read(sourceFile) : await application(read));
  if(source.length>32768) throw Error("車体アプリは表示プログラム込みで32 KiBまでです。");
  const id=device(ca), info={v:Date.now(),sha:hash(source),size:source.length};
  const signed=sign(null,message(id,info),key);
  if(!verify(null,message(id,info),key,signed)) throw Error("署名に失敗しました。");
  info.sig=signed.toString("base64");
  const record={format,device:id,info,data:source.toString("base64")};
  const temp=path.join(dir,queue+"."+randomUUID());
  try {
    await fs.writeFile(temp,JSON.stringify(record)+"\n",{mode:0o600,flag:"wx"});
    await fs.rename(temp,path.join(dir,queue));
  } finally { await fs.rm(temp,{force:true}); }
  const saved=await staged(ca,dir);
  if(!saved || !saved.source.equals(source) || saved.info.sig!==info.sig) throw Error("更新の読み戻しに失敗しました。");
  return info.sha;
}

async function main(command) {
  if(command==="--stage") {
    const sha=await stage();
    console.log("次回の接続時に車体アプリ "+sha.slice(0,8)+" を照合します。");
  } else if(command==="--cancel") {
    await fs.rm(path.join(base,queue),{force:true});
    await fs.rm(path.join(base,initial),{force:true});
    console.log("PCの送信予約を取り消しました。");
  } else {
    console.log("node aidiy_piecar_wifi/remote/program.cjs --stage  または  --cancel");
    if(command!=="--help") process.exitCode=2;
  }
}
if(require.main===module) main(process.argv[2]).catch(()=>{
  console.error("車体アプリの準備に失敗しました。Direct版の初回設定、更新署名鍵、ソースを確認してください。");
  process.exitCode=1;
});
module.exports={stage,staged,format,prepareModule,moduleFormat};
