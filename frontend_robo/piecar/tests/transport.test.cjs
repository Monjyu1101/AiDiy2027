const {test}=require("node:test");
const assert=require("node:assert/strict");
const {endpoint,parseFrames,discoveryMessages,btDiagnostic}=require("../aidiy_piecar/remote/transport.cjs");
test("BT診断は固定の段階・エラー種別に限定し、機器名・生のデータを記録しない",()=>{
  assert.equal(btDiagnostic("connect","ready"),"ready");
  assert.equal(btDiagnostic("error","V4_timeout"),"V4_timeout");
  assert.equal(btDiagnostic("error","write_heartbeat InvalidStateError"),"write_heartbeat InvalidStateError");
  assert.equal(btDiagnostic("error","write_heartbeat private"),"通信エラー");
  assert.equal(btDiagnostic("connect","private"),null);
  assert.equal(btDiagnostic("sensors","cm=18 lines=00000"),null);
  assert.equal(btDiagnostic("pi","private"),null);
});
function packet(n){
  const b=Buffer.from([0,0,0,0,0,0,0,4,255,216,255,217]);b.writeUInt32BE(n);return b;
}
test("映像受信の実効Mbpsとfpsは完成したJPEGから計算し、停止時に古い値を残さない",()=>{
 let now=0;
 const meter=require("../aidiy_piecar/remote/transport.cjs").videoMeter(()=>now);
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
const testPeer="A".repeat(64);
const testEndpoints=[{local:"172.31.250.20",remote:"172.31.250.1"}];
function discoveryLine(step) {
 if(Array.isArray(step)) return JSON.stringify(step)+"\r\n";
 const state=typeof step==="string" ? {stage:step} : step;
 return JSON.stringify({private:"private-name",...state})+"\r\n";
}
const firstSearch={stage:"search",attempt:1,limit:8};
const paired={stage:"peer",peer:testPeer,registered:true};
const radioSample={stage:"radio",channel:11};
const encodeSteps=steps=>steps.map(discoveryLine).join("");
test("Windowsの分割・連結された検索進捗と最終アドレスを分け、識別情報は出さない",()=>{
 const stages=[];
 const parse=discoveryMessages(text=>stages.push(text));
 const wire=encodeSteps([firstSearch,{...firstSearch,attempt:2},"settle",radioSample,"pairing",paired,"link","ip",testEndpoints]);
 assert.equal(parse(wire.slice(0,16)),undefined);
 assert.deepEqual(parse(wire.slice(16)),testEndpoints);
 assert.match(stages[1],/自動検索中.*2 \/ 8/);
 assert.match(stages[3],/ペアリング/);
 assert.match(stages[4],/ペアリング済み.*接続中/);
 assert.match(stages[5],/アドレス/);
 assert.doesNotMatch(stages.join(" "),/private-name|172\.31|A{64}/);
 for (const line of ['{}','null','bad','{"stage":"search","attempt":11,"limit":10}','x'.repeat(8200)]) {
   assert.throws(()=>discoveryMessages(()=>assert.fail())(line+'\n'),/Wi-Fi Direct/);
 }
});
test("登録直前のチャンネルと変化だけを示し、不正な値・旧再試行要求は受け付けない",()=>{
 const stages=[], radio=[];
 const parser=()=>discoveryMessages(text=>stages.push(text),assert.fail,data=>radio.push(data));
 for(const channel of [11,0,-1]) {
   parser()(encodeSteps([firstSearch,"settle","roaming",{...firstSearch,attempt:2},"settle",{stage:"radio",channel},"pairing"]));
 }
 assert.deepEqual(radio,[{チャンネル:11},{状態:"未接続"},{状態:"取得不可"}]);
 assert.match(stages[1],/通常Wi-Fi/);
 assert.match(stages[2],/保留/);
 assert.match(stages[3],/再検索/);
 assert.match(stages[5],/ペアリング.*11ch/);
 assert.doesNotMatch(stages.slice(6).join(" "),/11ch|再試行/);
 assert.doesNotMatch(JSON.stringify({radio,stages}),/private/);
 for(const channel of ["11","private",-2,234,3.5,null])
   assert.throws(()=>parser()(encodeSteps([firstSearch,"settle",{stage:"radio",channel}])),/接続段階/);
 assert.throws(()=>parser()(encodeSteps([firstSearch,"settle",radioSample,"pairing","pair-retry"])),/接続段階/);
 const {windowsFailure}=require("../aidiy_piecar/remote/transport.cjs");
 assert.match(windowsFailure("WFD_CHANNEL_UNSTABLE").message,/登録・参加要求を送らず/);
 assert.equal(windowsFailure("WFD_PAIRING_TIMEOUT").code,"WFD_REGISTRATION_FAILED");
});
test("登録済み・初回・無線切替の全経路で欠落、重複、順序逆転を検査する",t=>{
 // 実装の遷移表を参照せず、許される完了列を列挙する。同じ終端を持つ有効な別経路は除く。
 const paths=[];
 for(let count=1;count<=10;count++) {
   const searches=Array.from({length:count},(_,i)=>({...firstSearch,attempt:i+1,limit:10}));
   for(let change=0;change<count;change++) {
     const rows=searches.slice();
     if(change) rows.splice(change,0,"settle","roaming");
     for(const registration of [[],["pairing"]])
       paths.push([...rows,"settle",radioSample,...registration,paired,"link","ip",testEndpoints]);
   }
 }
 const valid=new Set(paths.map(encodeSteps)), invalid=new Set();
 assert.equal(valid.size,110);
 for(const path of paths) {
   let checked=0;
   const read=discoveryMessages(()=>{},(id,registered)=>{assert.equal(id,testPeer);assert.ok(registered);checked++;});
   for(const step of path.slice(0,-1)) assert.equal(read(discoveryLine(step)),undefined);
   assert.deepEqual(read(discoveryLine(testEndpoints)),testEndpoints);
   assert.equal(checked,1);
   assert.throws(()=>read(discoveryLine(testEndpoints)),/順序/);
   for(let n=0;n<path.length;n++) {
     const before=path.slice(0,n), after=path.slice(n+1);
     if(after.length) invalid.add(encodeSteps([...before,...after]));
     invalid.add(encodeSteps([...before,path[n],path[n],...after]));
     if(after.length) invalid.add(encodeSteps([...before,after[0],path[n],...after.slice(1)]));
   }
 }
 for(const extra of [[firstSearch,{...paired,registered:false}],[firstSearch,{...paired,peer:"?"}],
                      [firstSearch,{...firstSearch,attempt:2,limit:4}], [firstSearch,"settle",paired]])
   invalid.add(encodeSteps([...extra,"link","ip",testEndpoints]));
 for(const wire of valid) invalid.delete(wire);
 t.diagnostic("有効な完了列 "+valid.size+" 通り、拒否する変更列 "+invalid.size+" 通り");
 assert.ok(invalid.size>400);
 for(const wire of invalid)
   assert.throws(()=>discoveryMessages(()=>{})(wire),/Wi-Fi Direct/);
});
test("参加失敗を解消後、同一の登録先を再検索。途中の中止・認証エラー・別の車体では再試行しない",async()=>{
 const {connectRegistered}=require("../aidiy_piecar/remote/transport.cjs");
 const {EventEmitter}=require("node:events");
 const peer="A".repeat(64), shown=[];
 discoveryMessages(m=>shown.push(m),(p,paired)=>{assert.equal(p,peer);assert.ok(paired);})(
   encodeSteps([firstSearch,"settle",radioSample,paired]));
 assert.equal(shown.length,2);
 assert.doesNotMatch(shown[0],/A{64}/);
 for(const scenario of ["join","port","ip","peer","auth","cancel","registration","denied","limit"]) {
   const job={abort:new AbortController()};
   let closed=0, opens=0, scans=0, waits=0;
   const opts={
     async link(_name,_addr,signal,progress,{peer:old,saved,identify}) {
       scans++;
       if(scans===2) { assert.equal(old,peer);assert.equal(saved,scenario!=="ip"); }
       identify(scenario==="peer"&&scans>1?"B".repeat(64):peer,scenario!=="registration");
       if(scenario==="denied") throw Object.assign(Error("denied"),{code:"WFD_LINK_FAILED_80070005"});
       if((scans===1 || scenario==="limit") && !["ip","auth"].includes(scenario))
         throw Object.assign(Error("join"),{code:scenario==="port"?"WFD_LINK_FAILED_80070288":"WFD_LINK_FAILED_8007001F"});
       const child=Object.assign(new EventEmitter(),{exitCode:null,signalCode:null});
       return {child,close(){closed++;child.emit("exit");}};
     },
     async open(pair,cfg) {
       opens++;
       assert.equal(cfg.reconnecting,false);
       if(opens===1 && ["ip","auth"].includes(scenario))
         throw Object.assign(Error("timeout"),{code:"ETIMEDOUT",afterHandshake:scenario==="auth"});
       return "connected";
     },
     async pause(ms){waits++;assert.ok(ms>=6000);if(scenario==="cancel") job.abort.abort();}
   };
   const result=connectRegistered(job,{},()=>{},assert.fail,opts);
   if(["join","port","ip"].includes(scenario)) assert.equal(await result,"connected");
   else await assert.rejects(result);
   assert.equal(scans,["join","port","ip","peer","limit"].includes(scenario)?2:1,scenario);
   assert.equal(waits,["auth","registration","denied"].includes(scenario)?0:1,scenario);
   assert.equal(closed,scenario==="ip"?1:0,scenario);
 }
});

test("Windowsのアドレス取得後は入力を閉じて解放し、検索中止時だけ直ちに終了する",async()=>{
 const {EventEmitter}=require("node:events");
 const {PassThrough}=require("node:stream");
 const filename=require.resolve("../aidiy_piecar/remote/transport.cjs");
 const local=require("node:module").createRequire(filename);
 for(const mode of ["stop","ip","abort","order"]) {
   let killed=0,ended=0,detected=0;
   const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),stderr:new PassThrough(),
       kill(){killed++;queueMicrotask(()=>child.emit("close"));}});
   child.stdin.on("finish",()=>{ended++;queueMicrotask(()=>child.emit("close"));});
   const mod={exports:{}};
   require("node:vm").runInNewContext(require("node:fs").readFileSync(filename,"utf8"),{
     module:mod,__dirname:require("node:path").dirname(filename),process:{platform:"win32",env:{}},
     setTimeout,clearTimeout,AbortSignal,AbortController,
     require:s=>s==="node:child_process"?{spawn:()=>child}:local(s)
   });
   const abort=new AbortController();
   const p=mod.exports.windowsLink("mock","192.0.2.1",abort.signal,()=>{},{detected(){detected++;}});
   if(mode==="abort") {
     abort.abort();
     await assert.rejects(p);
   } else if(mode==="order") {
     child.stdout.write(encodeSteps([firstSearch,paired]));
     await assert.rejects(p,e=>e.diagnosis==="WFD_ORDER");
   } else {
     const pairs=mode==="ip" ? [] : [{remote:"192.0.2.1",local:"192.0.2.2"}];
     child.stdout.write(encodeSteps([firstSearch,"settle",radioSample,paired,"link","ip",pairs]));
     if(mode==="stop") {
       const current=await p;
       const release=current.close();
       abort.abort();
       await release;
       await current.close();
     } else await assert.rejects(p,e=>e.code==="WFD_NO_IP");
   }
   const received=mode==="stop"||mode==="ip";
   assert.deepEqual([ended,killed,detected],received?[1,0,1]:[0,1,0],mode);
 }
});
test("検出90秒と接続180秒は別枠。再検索と更新の再起動で延ばさない",async()=>{
 const {connectRegistered}=require("../aidiy_piecar/remote/transport.cjs");
 for (const scenario of ["search","boundary","justInTime","repeat","restart","expired","timeout","cancel"]) {
   let ms=0, openCount=0, links=0, active, scheduled=[];
   const job={abort:new AbortController()}, peer="A".repeat(64);
   const step=to=>{ms=to; if(active && active.until<=ms) active.fire();};
   const options={
     clock:()=>ms,
     schedule:(fire,delay)=>{scheduled.push(ms+delay);return active={until:ms+delay,fire};},
     cancel:token=>{if(active===token)active=undefined;},
     link:async(_name,_ip,signal,_progress,{identify,detected})=>{
       links++;
       if(scenario==="search") {step(90000);signal.throwIfAborted();}
       if(links===1) step(scenario==="boundary"?90000:89999);
       detected();
       if(scenario==="cancel") job.abort.abort();
       if(scenario==="timeout") {step(269999);signal.throwIfAborted();}
       identify(peer,true);
       if(scenario==="repeat" && links===1) {
         step(240000);
         throw Object.assign(Error("no response"),{code:"WFD_LINK_TIMEOUT"});
       }
       return {child:{exitCode:null,signalCode:null,once(){}},close(){}};
     },
     open:async()=>{
       openCount++;
       if(scenario==="restart" && links===1) {
         step(258000);
         throw Object.assign(Error("restarting"),{code:"PIECAR_RESTART"});
       }
       step(scenario==="justInTime" ? 269998 : 269999);
       return {close(){}};
     },
     pause:async delay=>step(ms+delay)
   };
   if(scenario==="expired") {job.connectUntil=200;ms=205;}
   const p=connectRegistered(job,{latest:{app:"one",runtime:"two"}},()=>{},assert.fail,options);
   if(scenario==="justInTime") await p;
   else if(scenario==="cancel") await assert.rejects(p,e=>e.name==="AbortError");
   else await assert.rejects(p,e=>e.diagnosis===(["search","boundary"].includes(scenario)?"WFD_DISCOVERY_TIMEOUT":"WFD_CONNECT_TIMEOUT"),scenario);
   if(["repeat","restart"].includes(scenario)) assert.equal(links,2);
   if(["expired","timeout","boundary","search","cancel"].includes(scenario)) assert.equal(openCount,0);
   if(scenario==="expired") assert.equal(links,0);
   else assert.deepEqual(scheduled,["search","boundary"].includes(scenario)?[90000]:[90000,269999]);
   assert.equal(active,undefined);
   assert.equal(job.retryMessage,undefined);
 }
});
test("Windowsが応答しなくても期限で中断し、遅れて返った接続を解放する",async()=>{
 const {connectRegistered}=require("../aidiy_piecar/remote/transport.cjs");
 for(const wait of ["scan","link","open"]) {
   let fire, resolveLate, released=0, active;
   const late=new Promise(r=>{resolveLate=r;});
   const channel={child:{exitCode:null,signalCode:null,once(){}},close(){released++;}};
   const result=connectRegistered({abort:new AbortController()},{},()=>{},assert.fail,{
     schedule:fn=>{fire=fn;return 1;},cancel:()=>{},clock:()=>1,
     link:async(_name,_address,signal,_progress,{detected})=>{
       active=signal;
       if(wait!=="scan") detected();
       return wait==="open" ? channel : late;
     },
     open:async()=>late
   });
   await new Promise(r=>setImmediate(r));
   fire();
   await assert.rejects(result,e=>e.diagnosis===(wait==="scan"?"WFD_DISCOVERY_TIMEOUT":"WFD_CONNECT_TIMEOUT"));
   assert.equal(active.aborted,true);
   resolveLate(channel);
   await new Promise(r=>setImmediate(r));
   assert.equal(released,1);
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

const {waitForTransport,radioHint,connectionMessage,openTransport,registrationError}=require("../aidiy_piecar/remote/transport.cjs");

test("Windows の進捗 XML が混ざっても参加失敗を判別し、端末名や生の例外を表示しない",()=>{
 const {windowsFailure}=require("../aidiy_piecar/remote/transport.cjs");
 const message=code=>windowsFailure("#< CLIXML\r\n"+code+"\r\n<Objs><Obj>private-name</Obj></Objs>\r\n");
 assert.equal(message("WFD_LINK_FAILED_8007001F").code,"WFD_LINK_FAILED_8007001F");
 assert.match(message("WFD_NO_VIRTUAL_ADAPTER").message,/仮想アダプター/);
 assert.match(message("WFD_NOT_FOUND").message,/車体が見つかりません/);
 assert.match(message("WFD_PEER_CHANGED").message,/同じ登録/);
 assert.match(message("WFD_PAIRING_CANCELED").message,/中止/);
 for(const reason of ["WFD_INVALID","error containing private-name","", "WFD_NOT_FOUND"])
   assert.doesNotMatch(message(reason).message,/XML|private-name|WFD_/);
});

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
 assert.match(message.message,/BT.*Piログ.*到達点/);
 const noBand=await connectionMessage(failure("Failed"),async()=>"");
 assert.match(noBand.message,/車体を検出.*登録に失敗.*BT.*Piログ.*到達点/);
 assert.doesNotMatch(noBand.message,/SD|削除|チャンネル|GHz/);
 assert.match(require("../aidiy_piecar/remote/transport.cjs").windowsFailure("WFD_PAIRING_REJECTED").message,/SDの初回設定/);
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
  const deadlines=[];
 t.mock.method(tls,"connect",()=>{
   const socket=new EventEmitter();
    socket.setTimeout=(ms,fn)=>{deadlines.push(ms);if(fn) socket.once("timeout",fn);};
   socket.destroy=err=>{if(err)socket.emit("error",err);queueMicrotask(()=>socket.emit("close"));};
   queueMicrotask(()=>{
     if(stage==="TLS")socket.emit("connect");
     socket.emit("timeout");
   });
   return socket;
 });
 await assert.rejects(openTransport({},{}),{code:"ETIMEDOUT"});
 stage="TLS";
 await assert.rejects(openTransport({},{}),error=>/TLS応答/.test(error.message)&&!error.code&&error.diagnosis==="TLS_TIMEOUT");
  assert.deepEqual(deadlines,[8000,8000,3000]);
 const err=Object.assign(Error("after login"),{code:"ETIMEDOUT",afterHandshake:true});
 assert.equal(await connectionMessage(err),err);
 let count=0;
 await assert.rejects(waitForTransport({},{},null,{dial:async()=>{count++;throw err;},pause:async()=>{}}),e=>e===err);
 assert.equal(count,1);
});
test("one connection click waits for the Pi listener without rescanning or re-pairing",async()=>{
  const logs=[];
  const pair={local:"172.31.250.20",remote:"172.31.250.1"}, cfg={connectionLog:(...args)=>logs.push(args)}, res={};
 let calls=0, pauses=0;
 const dial=async(p,c)=>{
   assert.equal(p,pair);assert.equal(c,cfg);
   if(++calls<=2) throw Object.assign(Error("not listening"),{code:"ECONNREFUSED"});
   return res;
 };
 assert.equal(await waitForTransport(pair,cfg,null,{dial,pause:async()=>{pauses++;}}),res);
 assert.equal(calls,3);assert.equal(pauses,2);
  assert.deepEqual(logs.map(([name,e])=>[name,e.試行,e.結果]),[["TCP接続待ち",1,"ECONNREFUSED"],["TCP接続待ち",2,"ECONNREFUSED"]]);
  assert.doesNotMatch(JSON.stringify(logs),/172\.31\.|not listening/);
});
test("network retries are bounded, cancelable and never repeat auth failures",async()=>{
 async function check(code, expected) {
   let calls=0;
   const waits=[];
   const error=Object.assign(Error("failed"),{code});
   await assert.rejects(waitForTransport({}, {}, null, {
     dial:async()=>{calls++;throw error;}, pause:async ms=>{waits.push(ms);},
   }),e=>e===error);
   assert.equal(calls,expected);
   assert.deepEqual(waits,[600,750,900,1050,1200].slice(0,expected-1));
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
