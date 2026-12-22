const {test}=require("node:test");
const assert=require("node:assert/strict");
const {endpoint,parseFrames}=require("../aidiy_piecar_direct/remote/transport.cjs");
function packet(n){
  const b=Buffer.from([0,0,0,0,0,0,0,4,255,216,255,217]);b.writeUInt32BE(n);return b;
}
test("requires one exact native endpoint pair",()=>{
 const good={local:"172.31.250.20",remote:"172.31.250.1"};
 assert.equal(endpoint([{local:"192.168.0.9",remote:"192.168.0.1"},good],good.remote),good);
 for(const bad of [[],[good,good],[{...good,local:"127.0.0.1"}],[{...good,local:good.remote}]]){
   assert.throws(()=>endpoint(bad,good.remote));
 }
});
test("fragmented and combined TLS chunks keep video frames in order",()=>{
 const frames=[];const parse=parseFrames((id,buf)=>frames.push([id,buf.length]));
 const combined=Buffer.concat([packet(1),packet(2)]);
 parse(combined.subarray(0,3));parse(combined.subarray(3,16));parse(combined.subarray(16));
 assert.deepEqual(frames,[[1,4],[2,4]]);assert.throws(()=>parse(packet(2)));
});
test("invalid size or JPEG rejected",()=>{
 const b=packet(1);b.writeUInt32BE(262145,4);assert.throws(()=>parseFrames(()=>{})(b));
 const sanitized=packet(1);sanitized[11]=0;assert.throws(()=>parseFrames(()=>{})(sanitized));
});

const {waitForTransport}=require("../aidiy_piecar_direct/remote/transport.cjs");
test("one connection click waits for the Pi listener without rescanning or re-pairing",async()=>{
 const pair={local:"172.31.250.20",remote:"172.31.250.1"}, cfg={}, res={};
 let calls=0, pauses=0;
 const dial=async(p,c)=>{
   assert.equal(p,pair);assert.equal(c,cfg);
   if(++calls<=2) throw Object.assign(Error("not listening"),{code:"ECONNREFUSED"});
   return res;
 };
 assert.equal(await waitForTransport(pair,cfg,null,{dial,pause:async()=>{pauses++;}}),res);
 assert.equal(calls,3);assert.equal(pauses,2);
});
test("network retries are bounded, cancelable and never repeat auth failures",async()=>{
 async function check(code, expected) {
   let calls=0;
   const error=Object.assign(Error("failed"),{code});
   await assert.rejects(waitForTransport({}, {}, null, {
     dial:async()=>{calls++;throw error;}, pause:async()=>{},
   }),e=>e===error);
   assert.equal(calls,expected);
 }
 await check("EHOSTUNREACH",6);
 await check("ERR_TLS_CERT_ALTNAME_INVALID",1);
 await check(undefined,1);
 const abort=new AbortController();
 let calls=0;
 await assert.rejects(waitForTransport({}, {}, null, {
   signal:abort.signal,
   dial:async()=>{calls++;throw Object.assign(Error("not yet"),{code:"ECONNREFUSED"});},
   pause:async()=>{abort.abort();},
 }),{name:"AbortError"});
 assert.equal(calls,1);
});
