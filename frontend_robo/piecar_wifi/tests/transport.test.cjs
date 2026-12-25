const {test}=require("node:test");
const assert=require("node:assert/strict");
const {endpoint,parseFrames,discoveryMessages}=require("../aidiy_piecar_wifi/remote/transport.cjs");
function packet(n){
  const b=Buffer.from([0,0,0,0,0,0,0,4,255,216,255,217]);b.writeUInt32BE(n);return b;
}
test("映像受信の実効Mbpsとfpsは完成したJPEGから計算し、停止時に古い値を残さない",()=>{
 let now=0;
 const meter=require("../aidiy_piecar_wifi/remote/transport.cjs").videoMeter(()=>now);
 assert.equal(meter.read(),null);
 for(let i=1;i<=15;i++) {now=i*1000/15;meter.add(40000);}
 assert.deepEqual(meter.read(),{fps:15,mbps:"4.80"});
 now=3010;
 assert.equal(meter.read(),null);
});
test("requires one exact native endpoint pair",()=>{
 const good={local:"172.31.250.20",remote:"172.31.250.1"};
 assert.equal(endpoint([{local:"192.168.0.9",remote:"192.168.0.1"},good],good.remote),good);
 for(const bad of [[],[good,good],[{...good,local:"127.0.0.1"}],[{...good,local:good.remote}]]){
   assert.throws(()=>endpoint(bad,good.remote));
 }
});
test("Windowsの分割・連結された検索進捗と最終アドレスを分け、識別情報は出さない",()=>{
 const stages=[];
 const parse=discoveryMessages(text=>stages.push(text));
 assert.equal(parse('{"stage":"sea'),undefined);
 const pairs=[{local:"172.31.250.20",remote:"172.31.250.1"}];
 assert.deepEqual(parse('rch","attempt":2,"limit":8}\r\n{"stage":"pairing","private":"private-name"}\n'+
   '{"stage":"link"}\n{"stage":"ip"}\r\n'+JSON.stringify(pairs)+'\r\n'),pairs);
 assert.match(stages[0],/自動検索中.*2 \/ 8/);
 assert.match(stages[1],/ペアリング/);
 assert.match(stages[2],/ペアリング済み.*接続中/);
 assert.match(stages[3],/アドレス/);
 assert.doesNotMatch(stages.join(" "),/private-name|172\.31/);
 for (const line of ['{}','null','bad','{"stage":"search","attempt":9,"limit":8}','x'.repeat(8200)]) {
   assert.throws(()=>discoveryMessages(()=>assert.fail())(line+'\n'),/Wi-Fi Direct/);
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

const {waitForTransport,radioHint,connectionMessage,openTransport,registrationError}=require("../aidiy_piecar_wifi/remote/transport.cjs");

test("検出後の登録失敗は検索失敗と区別し、原因を断定せずチャンネルを示す",async()=>{
 const failure=status=>registrationError("WFD_PAIRING_RESULT_"+status);
 const hint=async()=>"PCは5GHz・36ch、車体はチャンネル自動選択です。";
 const message=await connectionMessage(failure("Failed"),hint);
 assert.match(message.message,/車体を検出.*登録に失敗.*36ch.*自動選択/);
 assert.doesNotMatch(message.message,/デバイスの追加|見つかりません/);
 for (const reason of ["AccessDenied","RemoteDeviceHasAssociation","TooManyConnections","NotReadyToPair"]) {
   const error=failure(reason);
   assert.equal(await connectionMessage(error,()=>assert.fail()),error);
   assert.match(error.message,/車体を検出/);
 }
 assert.doesNotMatch(failure("private-name").message,/private-name/);
 assert.match((await connectionMessage(failure("Failed"),async()=>"")).message,/SDの登録PC/);
});

test("同時1チャンネルのPCでは通常Wi-Fiのバンドとチャンネルだけを示す",()=>{
 const bands="    SSID : private-network\r\n    Band : 5 GHz\r\n    Channel : 36\r\n";
 const caps="    Number of Concurrent Channels Supported     : 1\r\n";
 assert.match(radioHint(bands,caps),/5GHz.*36ch.*1チャンネル/);
 assert.doesNotMatch(radioHint(bands,caps),/private-network/);
 assert.match(radioHint(bands.replace("5 GHz","2.4 GHz").replace("36","6"),caps),/2\.4GHz.*6ch/);
 assert.match(radioHint("バンド：2.4 GHz\nチャネル : 11\n","サポートされる同時チャネル数 : 1\n"),/2\.4GHz.*11ch/);
 assert.equal(radioHint(bands,caps.replace("1","2")),"");
 assert.equal(radioHint(bands,caps+caps),"");
 assert.equal(radioHint("",caps),"");
});

test("登録後の無応答とアドレス消失では登録を維持し再接続を案内する",async()=>{
 for (const code of ["ETIMEDOUT","EHOSTUNREACH","ENETUNREACH","EADDRNOTAVAIL"]) {
   const error=Object.assign(Error("private address"),{code});
   const msg=await connectionMessage(error,async()=>"PCは5GHz・36ch・同時1チャンネルです。");
   assert.match(msg.message,/ペアリング済み.*1分後に再接続/);
   assert.doesNotMatch(msg.message,/削除|登録に失敗|private address/);
   if(code!=="EADDRNOTAVAIL")assert.match(msg.message,/IP取得後に応答なし.*36ch/);
 }
 assert.match((await connectionMessage({code:"ECONNREFUSED"})).message,/ペアリング済み.*待ち受け/);
});

test("TCPの無応答とTLS開始後の無応答を区別し、認証後に通信が切れても再認証しない",async t=>{
 const {EventEmitter}=require("node:events");
 const tls=require("node:tls");
 let stage;
 t.mock.method(tls,"connect",()=>{
   const socket=new EventEmitter();
   socket.setTimeout=(_ms,fn)=>socket.once("timeout",fn);
   socket.destroy=err=>{if(err)socket.emit("error",err);queueMicrotask(()=>socket.emit("close"));};
   queueMicrotask(()=>{
     if(stage==="TLS")socket.emit("connect");
     socket.emit("timeout");
   });
   return socket;
 });
 await assert.rejects(openTransport({},{}),{code:"ETIMEDOUT"});
 stage="TLS";
 await assert.rejects(openTransport({},{}),error=>/TLS応答/.test(error.message)&&!error.code);
 const err=Object.assign(Error("after login"),{code:"ETIMEDOUT",afterHandshake:true});
 assert.equal(await connectionMessage(err),err);
 let count=0;
 await assert.rejects(waitForTransport({},{},null,{dial:async()=>{count++;throw err;},pause:async()=>{}}),e=>e===err);
 assert.equal(count,1);
});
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
  await check("ETIMEDOUT",3);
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
