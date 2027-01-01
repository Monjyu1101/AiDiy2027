"use strict";
// Wi-Fi Direct 接続ごとにローカルの一式を検査。署名鍵とソースはメインプロセスの中だけで扱う。
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {createHash,createPrivateKey,sign,verify,randomUUID}=require("node:crypto");
const {signedMessage,removalMessage}=require("../../../protocol/robo_modules.cjs");
const base=path.join(os.homedir(),".aidiy","frontend_robo");
const queue="piecar-wifi-update-v2.json";
const initial="piecar-wifi-monitor-v2.json";
const monitor=path.resolve(__dirname,"../../raspi/piecar_monitor.py");
const format="piecar-wifi-app-v2";
const moduleFormat="piecar-wifi-device-v1";
const pilotFormat="piecar-wifi-pilot-v1";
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
async function moduleKey(ca,name,current,dir) {
  const names=Object.keys(require("../../raspi/commands.json"));
  const allowed=name==="自律操縦" ? current.format===pilotFormat : names.includes(name) && current.format===moduleFormat;
  if(!allowed || !/^\p{ID_Start}\p{ID_Continue}*$/u.test(name)) {
    throw Error("未対応の機器です。");
  }
  const registered=await file(path.join(dir,"piecar-wifi-cert.pem"),16384);
  if(device(registered)!==device(ca)) throw Error("登録した車体が一致しません。");
  const key=createPrivateKey(await file(path.join(dir,"piecar-wifi-signing.pem"),4096));
  if(key.asymmetricKeyType!=="ed25519") throw Error("署名鍵を確認してください。");
  return key;
}

function signInfo(key,body,info) {
  const signed=sign(null,body,key);
  if(!verify(null,body,key,signed)) throw Error("署名に失敗しました。");
  return {...info,signature:signed.toString("base64")};
}

async function prepareRemoval(ca,name,current,dir=base) {
  const key=await moduleKey(ca,name,current,dir);
  const {format,version,highestVersion,sha}=current;
  const info={format,version,highestVersion,sha};
  return signInfo(key,removalMessage(device(ca),name,info),info);
}

async function prepareModule(ca,name,current,dir=base) {
  const key=await moduleKey(ca,name,current,dir);
  // 操縦方針はアプリ一式に含めない。利用者がオンにした接続だけに送る。
  const pilot=name==="自律操縦";
  const folder=path.join(path.dirname(monitor),pilot ? "自律操縦" : "機器");
  if(!(await fs.lstat(folder)).isDirectory()) throw Error("機器の配置を確認してください。");
  const input=await file(path.join(folder,pilot ? "顔追従.py" : name+".py"),Math.min(current.maxBytes,32768));
  const decode=data=>new TextDecoder("utf-8",{fatal:true}).decode(data).replace(/\r\n/g,"\n");
  const source=Buffer.from((name==="液晶" ? decode(await file(monitor,32768))+"\n" : "") + decode(input));
  if(source.length>Math.min(current.maxBytes,32768)) throw Error("機器のプログラムが大きすぎます。");
  const version=Math.max(Date.now(),current.highestVersion+1);
  if(!Number.isSafeInteger(version)) throw Error("版を確認してください。");
  const info={format:current.format,baseSha:current.sha,version,size:source.length,sha:hash(source)};
  return {source,info:signInfo(key,signedMessage(device(ca),name,info),info)};
}

// SD 初回準備の device_bundle.py と同じ並びで一式を署名する。
async function application(read,root=path.dirname(monitor),hashes={}) {
  const folder=path.join(root,"機器");
  const names=Object.keys(JSON.parse(await read(path.join(root,"commands.json"))));
  const files=(await fs.readdir(folder)).filter(name=>name.endsWith(".py"));
  if ((await fs.lstat(folder)).isSymbolicLink() || files.length!==names.length ||
      names.some(name=>!/^\p{ID_Start}\p{ID_Continue}*$/u.test(name) || !files.includes(name+".py"))) {
    throw Error("機器名と命令定義が一致しません。");
  }
  // 読み込み順には依存しない。署名する本体は命令定義と同じ順番に組み立てる。
  const [monitorSource,devices,entry]=await Promise.all([
    read(path.join(root,"piecar_monitor.py")),
    Promise.all(names.map(name=>read(path.join(folder,name+".py")))),
    read(path.join(root,"direct_app.py")),
  ]);
  const parts=[monitorSource];
  for(const [index,name] of names.entries()) {
    const source=devices[index];
    hashes[name]=hash((name==="液晶" ? parts[0]+"\n" : "")+source);
    parts.push("# "+name+".py\n"+source);
  }
  parts.push(entry);
  return parts.join("\n");
}

const syncFormat="piecar-wifi-sync-v1";
const bootstrapNames=["start-direct.py","direct_program.py","direct_runtime.py",
  "runtime.json","direct-ip.sh","pair-p2p.sh","robo_assets.py"];
const digestOK=v=>typeof v==="string" && /^[0-9a-f]{64}$/.test(v);
const packed=values=>Buffer.from(JSON.stringify(values,Object.keys(values).sort()));
const needsCard="この車体は現在の自動更新に未対応です。登録済み SD の差分更新が必要です。";

// SD 作成時の device_bundle.runtime_source と同一の処理。固定の起動部は対象外。
// 複数行の文字列や行継続の可能性があるファイルは原文を保つ。改行は消さない。
function runtimeSource(name,source) {
  if(name==="commands.json")
    return source.replace(/"(?:\\.|[^"\\])*"|[ \t\r\n]+/g,s=>s[0]==='"' ? s : "");
  if(!name.endsWith(".py") || /copyright|SPDX-|licen[cs]e|著作権|利用条件/i.test(source)) return source;
  const lines=source.split("\n");
  let runner=false;
  const indents=new Map();
  for(const [i,s] of lines.entries()) {
    if(runner) {runner=s!=='""".encode("utf-8")'; continue;}
    if(s==='RUNNER = """' && ["direct_modules.py","direct_pilot.py"].includes(name)) {
      runner=true; continue;
    }
    if(s.endsWith("\\") || /'''|"""/.test(s) && !/^ *"""[^"\\]*""" *$/.test(s)) return source;
    if(/^ *[\t\f]/.test(s)) return source;
    if(i>=2 && /^ *# [^!]/.test(s)) lines[i]="";
    else if(i>=2) {
      const pos=s.indexOf("  # ");
      if(pos>=0 && s.length>pos+4 && s[pos+4]!=="!" && !/['"\\#]/.test(s.slice(0,pos)))
        lines[i]=s.slice(0,pos).replace(/ +$/,"");
    }
    if(lines[i].startsWith(" ")) indents.set(i,/^ +/.exec(lines[i])[0].length);
  }
  const widths=new Map([...new Set(indents.values())].sort((a,b)=>a-b).map((w,i)=>[w,i+1]));
  for(const [i,w] of indents) lines[i]=" ".repeat(widths.get(w))+lines[i].slice(w);
  return runner ? source : lines.join("\n");
}

// PC B は署名鍵を持たない。車体で確定済みの版を読み出し、更新を要求しない。
async function latest(ca,dir=base,root=path.dirname(monitor)) {
  let key;
  try { key=createPrivateKey(await file(path.join(dir,"piecar-wifi-signing.pem"),4096)); }
  catch(e) {
    if(e.code==="ENOENT") return null;
    throw Error("車体の更新署名鍵を読み込めません。");
  }
  const id=device(ca);
  if(key.asymmetricKeyType!=="ed25519" || device(await file(path.join(dir,"piecar-wifi-cert.pem"),16384))!==id) {
    throw Error("登録先または更新署名鍵が一致しません。");
  }
  const protocol=path.resolve(root,"../../protocol");
  const files=new Map();
  async function read(name) {
    if(!files.has(name)) {
      const input=await file(name,98304);
      files.set(name,new TextDecoder("utf-8",{fatal:true}).decode(input).replace(/\r\n/g,"\n"));
    }
    return files.get(name);
  }
  for(const folder of [root,protocol]) {
    if(!(await fs.lstat(folder)).isDirectory()) throw Error("車体プログラムの配置を確認してください。");
  }
  const loader={}, drivers={}, parts={};
  await Promise.all(bootstrapNames.map(async name=>{
    loader[name]=await read(path.join(name==="robo_assets.py" ? protocol : root,name));
  }));
  const manifest=JSON.parse(loader["runtime.json"]);
  for(const [group,folder] of [["wifi",root],["common",root],["protocol",protocol]]) {
    for(const name of manifest[group]) {
      if(typeof name!=="string" || !/^(?:[a-z_]+\.py|commands\.json|assets\.json)$/.test(name) ||
         name==="direct_app.py" || Object.hasOwn(loader,name) || Object.hasOwn(drivers,name)) {
        throw Error("車体プログラムのファイル一覧が不正です。");
      }
      drivers[name]=path.join(folder,name);
    }
  }
  // 一覧と重複をすべて検査してから、同じ接続内の独立したファイルを並行して読む。
  await Promise.all(Object.entries(drivers).map(async ([name,filename])=>{
    drivers[name]=runtimeSource(name,await read(filename));
  }));
  require("../../../protocol/robo_assets.cjs").readAssets(Buffer.from(drivers["assets.json"]));
  const source=Buffer.from(await application(read,root,parts));
  const body=packed(drivers);
  if(source.length>32768 || body.length>524288) throw Error("車体プログラムの上限を超えています。");
  const bootstrap=hash(packed(loader)), runtime=hash(body), app=hash(source);
  const cached=await staged(ca,dir);
  function signBytes(data) {
    const signature=sign(null,data,key);
    if(!verify(null,data,key,signature)) throw Error("署名に失敗しました。");
    return signature.toString("base64");
  }
  function reply(state,reconnecting=false) {
    if(state.sync!==syncFormat || state.bootstrap!==bootstrap) throw Error(needsCard);
    if(![state.runtime,state.app,state.nonce].every(digestOK) || !Number.isSafeInteger(state.highest) ||
        state.highest<0 || typeof state.trial!=="boolean") throw Error("更新情報が不正です。");
    if(state.runtime!==runtime && (state.trial || reconnecting)) {
      throw Error("制御プログラムを確定できませんでした。車体の起動記録を確認してください。");
    }
    const proof={bootstrap,current:state.runtime,nonce:state.nonce,runtime,app,parts};
    proof.sig=signBytes(Buffer.from([syncFormat,id,bootstrap,state.runtime,state.nonce,runtime,app,
      hash(packed(parts)),""].join("\n"),"ascii"));
    if(state.runtime!==runtime) return {command:{proof,program:null,size:body.length},body};
    // 手動予約が古くても現在のソースを必ず優先する。失敗済みの版番号は再使用しない。
    let info=cached?.info;
    if(!info || info.sha!==app || (info.v<=state.highest && state.app!==app) ||
       !verify(null,message(id,info),key,Buffer.from(info.sig,"base64"))) {
      const v=Math.max(Date.now(),state.highest+1);
      if(!Number.isSafeInteger(v)) throw Error("車体アプリの版を確認してください。");
      info={v,sha:app,size:source.length};
      info.sig=signBytes(message(id,info));
    }
    return {command:{proof,program:info,size:0},program:{info,source}};
  }
  return {bootstrap,runtime,app,reply};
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
    console.log("手動の署名キャッシュを削除しました。Wi-Fi Direct 接続時の自動照合は有効です。");
  } else {
    console.log("node aidiy_piecar/remote/program.cjs --stage  または  --cancel");
    if(command!=="--help") process.exitCode=2;
  }
}
if(require.main===module) main(process.argv[2]).catch(()=>{
  console.error("車体アプリの準備に失敗しました。Direct版の初回設定、更新署名鍵、ソースを確認してください。");
  process.exitCode=1;
});
module.exports={stage,staged,format,prepareModule,prepareRemoval,moduleFormat,latest,syncFormat,needsCard};
