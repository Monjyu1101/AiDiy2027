"use strict";
// AiDiy Robo 0.10.0. No product-specific operations or transport dependencies.
const protocol = "aidiy.robo", version = "0.10.0", maxBytes = 16384;
const isObject = x => !!x && typeof x==="object" && !Array.isArray(x);
const isId = x => Number.isSafeInteger(x) && x>0;
const keys = (value, names) => isObject(value) && Object.keys(value).length===names.length &&
  names.every(k=>Object.hasOwn(value,k));

function encode(value) {
  const text=JSON.stringify(value, (_k,v)=>{
    if ((typeof v==="number" && !Number.isFinite(v)) || (typeof v==="string" && !v.isWellFormed())) {
      throw Error("Invalid JSON value");
    }
    return v;
  });
  const line=Buffer.from(text+"\n","utf8");
  if(line.length>maxBytes) throw Error("Oversized message");
  return line;
}

function parse(text) {
  const value=JSON.parse(text,(_key,v)=>{
    if(typeof v==="number" && !Number.isFinite(v)) throw Error("Invalid number");
    return v;
  });
  // JSON.parse alone accepts duplicate or escaped-equivalent keys.
  const stack=[];
  for(const m of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/gu)) {
    if(m[0]==="{") stack.push(new Set());
    else if(m[0]==="}") stack.pop();
    else {
      const s=JSON.parse(m[0]);
      if(!s.isWellFormed()) throw Error("Invalid Unicode");
      if(/^\s*:/.test(text.slice(m.index+m[0].length))) {
        const seen=stack.at(-1);
        if(seen.has(s)) throw Error("Duplicate key");
        seen.add(s);
      }
    }
  }
  if(!isObject(value)) throw Error("Expected an object");
  return value;
}

function lines(receive) {
  const decoder=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true});
  let tail=Buffer.alloc(0);
  return chunk=>{
    let start=0;
    for(;;) {
      const pos=chunk.indexOf(10,start);
      const part=chunk.subarray(start,pos<0?chunk.length:pos);
      if(tail.length+part.length>=maxBytes) throw Error("Oversized message");
      tail=tail.length ? Buffer.concat([tail,part]) : part;
      if(pos<0) return;
      const msg=parse(decoder.decode(tail));
      tail=Buffer.alloc(0);
      receive(msg);
      start=pos+1;
    }
  };
}

class Rejected extends Error {
  constructor(reply) {
    super(reply.message);
    this.code=reply.error.code;
    this.path=reply.error.path;
  }
}

function client(send, fail, timeout=750) {
  const pending=new Map();
  let next=0, closed=false;
  function close() {
    closed=true;
    for(const job of pending.values()) {
      clearTimeout(job.timer);
      job.reject(Error("Session closed"));
    }
    pending.clear();
  }
  function abort(reason, timeout=false) {
    if(!closed) { close(); fail(reason,timeout); }
  }
  function request(method, fields={}, priority=false) {
    return new Promise((resolve,reject)=>{
      if(closed) throw Error("Session closed");
      if(!isObject(fields) || "id" in fields || "method" in fields) throw Error("Invalid fields");
      if(next===Number.MAX_SAFE_INTEGER || pending.size>=(priority || method==="stop" ? 16 : 15)) {
        abort("制御の送信待ち・停止");
        throw Error("Too many requests");
      }
      const id=++next;
      const line=encode({id,method,...fields});
      const timer=setTimeout(()=>abort("制御の応答なし・停止",true),timeout);
      pending.set(id,{resolve,reject,timer});
      try { send(line); } catch { abort("制御の送信失敗・停止"); }
    });
  }
  function accept(reply) {
    const job=pending.get(reply?.id);
    const ok=reply?.result==="OK", fields=["id","result","message","data"];
    if(!ok) fields.push("error");
    if(!job || !keys(reply,fields) || typeof reply.message!=="string" ||
       (ok ? !isObject(reply.data) : reply.result!=="NG" || reply.data!==null || typeof reply.error?.code!=="string")) {
      abort("要求と応答が一致しません・停止");
      throw Error("Invalid response");
    }
    clearTimeout(job.timer);
    pending.delete(reply.id);
    if(ok) job.resolve(reply.data); else job.reject(new Rejected(reply));
  }
  return {request,accept,close};
}

function validName(s) {
  return typeof s==="string" && s.length>0 && [...s].length<=64 &&
    s.normalize("NFC")===s && s.trim()===s && !/\p{Cc}/u.test(s);
}

async function discover(rpc,onFirstPage,{includeInit=false,includeModules=false,includeLifecycle=false}={}) {
  const devices=Object.create(null), pages=new Set([1]);
  let info, page;
  do {
    const fields=page ? {page} : {};
    let data;
    for(;;) {
      try {
        data=await rpc.request("listDevices",{...fields,...(includeInit?{includeInit:true}:{}),
          ...(includeModules?{includeModules:true}:{}),...(includeLifecycle?{includeLifecycle:true}:{})});
        break;
      } catch(error) {
        // 一覧の未対応項目だけを外す。更新要求の再送や署名方式の切替はしない。
        if(page || !(error instanceof Rejected) || error.code!=="INVALID_REQUEST") throw error;
        if(includeLifecycle) includeLifecycle=false;
        else if(includeModules) includeModules=false;
        else if(includeInit) includeInit=false;
        else throw error;
      }
    }
    const timing=data.timing;
    if(!keys(data,["protocol","version","profile","timing","devices","next"]) ||
        data.protocol!==protocol || data.version!==version || !isObject(data.devices) ||
        !keys(timing,["syncMs","validMs","timeoutMs"]) || !Object.values(timing).every(isId) ||
        timing.syncMs>=timing.validMs || timing.validMs>timing.timeoutMs || timing.timeoutMs>60000 ||
        typeof data.profile!=="string") throw Error("制御プロトコルまたは通信条件が一致しません。");
    if(!info) {
      info={profile:data.profile,timing,devices};
      await onFirstPage?.(info);
    } else if(info.profile!==data.profile || Object.keys(timing).some(k=>timing[k]!==info.timing[k])) {
      throw Error("取得中に構成が変わりました。");
    }
    for(const [name,item] of Object.entries(data.devices)) {
      const expected=["language","commands"];
      if(includeInit && item?.init===true) expected.push("init");
      if(includeLifecycle && item?.start===true && item?.stop===true) expected.push("start","stop");
      if(includeModules && item?.module===true) expected.push("module");
      if(!validName(name) || Object.hasOwn(devices,name) || !keys(item,expected) ||
         !validName(item.language) ||
         !Array.isArray(item.commands) || !item.commands.length || !item.commands.every(validName) ||
         new Set(item.commands).size!==item.commands.length) throw Error("機器の定義が不正です。");
      devices[name]=item;
    }
    page=data.next;
    if(page!==null && (!isId(page) || pages.has(page))) throw Error("機器一覧の続きが不正です。");
    pages.add(page);
  } while(page!==null);
  return info;
}

module.exports={protocol,version,encode,lines,client,discover,isId,keys,validName,Rejected};
