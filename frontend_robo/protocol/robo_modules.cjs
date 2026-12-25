"use strict";
// 署名鍵の管理とファイルの選択は機器別の送信側に任せる。
const {setTimeout:delay}=require("node:timers/promises");
const {createHash}=require("node:crypto");
const {keys,isId,validName}=require("./robo_protocol.cjs");
const states=["idle","receiving","testing","ready","updated","failed","cancelled","rollback"];
const sha=s=>typeof s==="string" && /^[a-f0-9]{64}$/.test(s);
const natural=n=>Number.isSafeInteger(n) && n>=0;

function signedMessage(identity,device,info) {
  if(!validName(identity) || !validName(device) || !validName(info.format)) throw Error("署名対象が不正です。");
  return Buffer.from(["aidiy.robo.module.v1",info.format,identity,device,info.baseSha,info.version,
    info.size,info.sha,""].join("\n"),"utf8");
}

function status(value) {
  if(!keys(value,["format","maxBytes","chunkBytes","version","sha","highestVersion","state","update","received"]) ||
     !validName(value.format) || !isId(value.maxBytes) || value.maxBytes>32768 ||
     !isId(value.chunkBytes) || value.chunkBytes>4096 || !natural(value.version) ||
     !natural(value.highestVersion) || value.version>value.highestVersion || !sha(value.sha) ||
     !states.includes(value.state) || !natural(value.received) || value.received>value.maxBytes ||
     (["receiving","testing","ready"].includes(value.state) ? !isId(value.update) :
       value.update!==null || value.received!==0)) throw Error("モジュールの更新状態が不正です。");
  return value;
}

async function getModuleStatus(rpc,device) {
  if(!validName(device)) throw Error("機器名が不正です。");
  return status(await rpc.request("getModuleStatus",{device}));
}

async function updateModule(rpc,device,{prepare,sync,check=()=>{},pause=delay}) {
  const before=await getModuleStatus(rpc,device);
  if(before.update!==null) throw Error("機器を更新中です。");
  check();
  const {source,info}=await prepare(before);
  if(!Buffer.isBuffer(source) || !keys(info,["format","baseSha","version","size","sha","signature"]) ||
      info.format!==before.format || info.baseSha!==before.sha || !isId(info.version) ||
      info.version<=before.highestVersion || info.size!==source.length || !source.length ||
      source.length>before.maxBytes || createHash("sha256").update(source).digest("hex")!==info.sha ||
      typeof info.signature!=="string" || !/^[A-Za-z0-9+/]{86}==$/.test(info.signature)) {
    throw Error("モジュールの版、形式、署名を確認してください。");
  }
  if(info.sha===before.sha) return before;
  let update;
  const requireProgress=(value,received,states)=>{
    if(value.update!==update || value.received!==received || !states.includes(value.state) ||
       value.format!==before.format || value.sha!==before.sha || value.version!==before.version ||
       value.highestVersion!==before.highestVersion || value.chunkBytes!==before.chunkBytes ||
       value.maxBytes!==before.maxBytes) throw Error("モジュールの検証が完了しませんでした。");
  };
  try {
    check();
    const startSync=await sync();
    check();
    let value=status(await rpc.request("beginModuleUpdate",{device,info,sync:startSync}));
    update=value.update;
    requireProgress(value,0,["receiving"]);
    while(value.received<source.length) {
      check();
      const offset=value.received, chunk=source.subarray(offset,offset+before.chunkBytes);
      value=status(await rpc.request("writeModuleChunk",{device,update,offset,data:chunk.toString("base64")}));
      const end=offset+chunk.length;
      requireProgress(value,end,end===source.length ? ["testing","ready"] : ["receiving"]);
    }
    for(let count=0; value.state==="testing"; count++) {
      if(count>=120) throw Error("モジュールの試験が時間切れです。");
      await pause(75);
      check();
      value=await getModuleStatus(rpc,device);
      requireProgress(value,source.length,["testing","ready"]);
    }
    check();
    const commitSync=await sync();
    check();
    const done=status(await rpc.request("commitModuleUpdate",{device,update,sync:commitSync}));
    update=null;
    const verified=await getModuleStatus(rpc,device);
    if(![done,verified].every(v=>v.state==="updated" && v.format===info.format &&
         v.version===info.version && v.highestVersion===info.version && v.sha===info.sha)) {
      throw Error("確定したモジュールの版を確認できません。");
    }
    return verified;
  } finally {
    if(update) await rpc.request("cancelModuleUpdate",{device,update}).catch(()=>{});
  }
}

module.exports={getModuleStatus,updateModule,signedMessage};
