"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {protocol,version,encode,lines,client,discover,Rejected}=require("../../protocol/robo_protocol.cjs");
const stop={device:"走行部",command:"停止",params:{}};
const response=(id,data={})=>({id,result:"OK",message:"",data});

test("日本語の途中で分割、複数行の結合、上限ちょうどを受信する",()=>{
  const values=[], read=lines(x=>values.push(x));
  const sample={id:1,method:"executeCommand",...stop};
  const input=encode(sample);
  assert.match(input.toString("utf8"),/走行部/);
  for(const byte of input) read(Buffer.of(byte));
  const limit={x:" ".repeat(16384-encode({x:""}).length)};
  assert.equal(encode(limit).length,16384);
  read(Buffer.concat([encode(response(1)),encode(limit),encode(limit)]));
  assert.deepEqual(values,[sample,response(1),limit,limit]);
  assert.throws(()=>encode({x:limit.x+" "}));
  assert.throws(()=>lines(()=>{})(Buffer.alloc(16384,32)));
});

test("重複項目、壊れた文字列、非有限値は受理しない",()=>{
  for(const text of ['{"命令":1,"\\u547d令":2}','{"params":{"走行秒数":1,"走行秒数":2}}',
      '{"x":"\\ud800"}','{"x":1e999}','\ufeff{}','[]']) {
    assert.throws(()=>lines(()=>{})(Buffer.from(text+"\n")));
  }
  assert.throws(()=>lines(()=>{})(Buffer.from([123,34,255,34,58,49,125,10])));
  assert.throws(()=>encode({x:Infinity}));
  assert.throws(()=>encode({x:"\udc00"}));
});

test("通常の未応答15件があっても、機器への停止を先に送信できる", async()=>{
  const sent=[], failure=[];
  const rpc=client(line=>sent.push(JSON.parse(line)),msg=>failure.push(msg));
  const pending=Array.from({length:15},()=>rpc.request("heartbeat"));
  const stopped=rpc.request("executeCommand",stop,true);
  assert.deepEqual(sent[15],{id:16,method:"executeCommand",...stop});
  rpc.accept(response(16));
  assert.deepEqual(await stopped,{});
  for(const {id} of sent.slice(0,15)) rpc.accept(response(id,{sync:id}));
  assert.equal((await Promise.all(pending)).length,15);
  assert.deepEqual(failure,[]);
  rpc.close();
});

test("start と stop は一覧で対にして通知し、未対応なら既存の init 一覧を維持する",async()=>{
  const calls=[];
  const entry={language:"ja",commands:["状態を取得"],init:true};
  const listing={protocol,version,profile:"試験",timing:{syncMs:150,validMs:450,timeoutMs:750},next:null};
  const rpc={request(method,fields) {
    assert.equal(method,"listDevices");
    calls.push(fields);
    return {...listing,devices:{車体:{...entry,start:true,stop:true}}};
  }};
  const flags={includeInit:true,includeLifecycle:true};
  const info=await discover(rpc,null,flags);
  assert.deepEqual(calls,[flags]);
  assert.equal(info.devices.車体.stop,true);
  assert.equal(info.devices.車体.start,true);
  await assert.rejects(discover({request:()=>({...listing,devices:{車体:{...entry,start:true}}})},null,flags));
  const legacy={request(method,fields) {
    calls.push(fields);
    if(fields.includeLifecycle) throw new Rejected({message:"未対応",error:{code:"INVALID_REQUEST"}});
    return {...listing,devices:{車体:entry}};
  }};
  assert.deepEqual((await discover(legacy,null,flags)).devices.車体,entry);
  assert.deepEqual(calls.slice(1),[flags,{includeInit:true}]);
});

test("基本メソッド stop は未応答15件でも停止専用の枠を使う",async()=>{
  const sent=[];
  const rpc=client(line=>sent.push(JSON.parse(line)),assert.fail);
  const pending=Array.from({length:15},()=>rpc.request("heartbeat"));
  const stopped=rpc.request("stop",{device:"車体"});
  assert.deepEqual(sent[15],{id:16,method:"stop",device:"車体"});
  rpc.accept(response(16,{devices:{}}));
  await stopped;
  for(const {id} of sent.slice(0,15)) rpc.accept(response(id,{sync:id}));
  await Promise.all(pending);
  rpc.close();
});

test("応答がない操作を再送せず通信を打ち切る",async()=>{
  const sent=[], failure=[];
  const rpc=client(line=>sent.push(line),msg=>failure.push(msg),12);
  await assert.rejects(rpc.request("executeCommand",stop,true));
  await assert.rejects(rpc.request("heartbeat"));
  assert.equal(sent.length,1);
  assert.equal(failure.length,1);
});

test("不明な応答、二重応答、成功と本文の矛盾は通信を打ち切り、正常な NG は区別する",async()=>{
  for(const bad of [response(22),response(1),response(2,null),{...response(2),error:{code:"UNKNOWN_DEVICE"}}]) {
    const failure=[];
    const rpc=client(()=>{},msg=>failure.push(msg));
    const first=rpc.request("executeCommand",stop,true);
    rpc.accept({id:1,result:"NG",message:"対象がありません",data:null,error:{code:"UNKNOWN_DEVICE"}});
    await assert.rejects(first,e=>e instanceof Rejected && e.code==="UNKNOWN_DEVICE");
    assert.equal(failure.length,0);
    const second=rpc.request("heartbeat");
    assert.throws(()=>rpc.accept(bad));
    await assert.rejects(second);
    assert.equal(failure.length,1);
  }
});
