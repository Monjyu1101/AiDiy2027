"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const robo=require("../../protocol/robo_protocol.cjs");
const {controller}=require("../aidiy_piecar/remote/controller.cjs");
const {preset,matchesPreset}=require("../aidiy_piecar/remote/wheels.js");
const commands=require("../../piecar/raspi/commands.json");
const timing={syncMs:150,timeoutMs:750,validMs:450};
const info={protocol:"aidiy.robo",version:"0.10.0",profile:"PieCar Wi-Fi",timing,next:null};
const step={命令:"走行",左輪推力:0.5,右輪推力:0.45,走行秒数:0.5};
const start={命令:"走行",左輪推力:25/100,右輪推力:25/100,走行秒数:1.95};
const flush=()=>new Promise(setImmediate);

function fixture(t,{program,expectedFailures=[],sound=[]}={}) {
  let now=10, seq=0;
  const log=[], failures=[];
  const sample={方向:"停止",出力率:0,左輪出力率:0,右輪出力率:0,停止理由:"",角度:0,角度変更中:false,走行連動:false,オウム返し:"オフ",再生レベル:null,近接:false,距離:38.5,経過時間:14,ライン:[0,0,0,0,0],
    映像確認:true,試用中:false,強制停止中:false,出力上限:100,通知:"",モード:"模擬"};
  const devices=Object.fromEntries(Object.entries(commands).map(([name,items])=>
    [name,{language:"ja",commands:Object.keys(items)}]));
  for(const device of ["マイク","スピーカー"]) if(!sound.includes(device)) delete devices[device];
  devices.追加センサー={language:"ja",commands:["湿度を取得"]};
  const rpc={
    close(){},
    async request(method,fields={},priority=false) {
      log.push({method,...fields,priority});
      if(method==="listDevices") return {...info,devices};
      if(method==="describeCommand") return structuredClone(commands[fields.device][fields.command]);
      if(method==="heartbeat") return {sync:++seq};
      if(method==="getActionStatus" && fields.action===63)
        return {action:63,state:"completed",remainingMs:0,value:{}};
      if(method==="cancelAction") return {action:fields.action,state:"cancelled",remainingMs:0,reason:"個別中断"};
      if(method==="renewAction") return {action:fields.action,state:"running",remainingMs:1950};
      if(method==="executeCommand") {
        const {command,device}=fields;
        const spec=commands[device][command];
        if(command==="音声仕様を取得") return device==="マイク"
          ? {形式:"PCM_S16LE",サンプリング周波数:16000,チャンネル数:1,音量しきい値:2500,送信継続時間:2000}
          : {形式:"WAV",サンプリング周波数:16000,チャンネル数:1,量子化ビット数:16,最大秒数:12};
        if(device==="スピーカー" && command==="試験再生") return {action:63,state:"running",remainingMs:10000};
        if(device==="スピーカー" && command==="再生") return {action:61,state:"running",remainingMs:15000};
        if(spec.kind==="read") return {...sample};
        if(spec.kind==="stop") return {};
        if(device==="前方距離計") return {action:47,state:"running",remainingMs:650};
        return {action:45,state:"running",remainingMs:Math.ceil(fields.params.走行秒数*1000)};
      }
      throw Error("unexpected request");
    }
  };
  const use=controller(rpc,{program,clock:()=>now,close:reason=>failures.push(reason)});
  t.after(()=>{use.dispose();assert.deepEqual(failures,expectedFailures);});
  return {use,rpc,log,sample,devices,advance:ms=>{now+=ms;}};
}

test("定期処理は749msまで継続し、750msで送信せず停止して判定時点の計測値を残す",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,advance,log}=fixture(t,{expectedFailures:["制御の応答なし・停止"]});
  await use.start();
  advance(749);
  t.mock.timers.tick(timing.syncMs);
  await flush();
  assert.deepEqual(use.syncTiming(),{delayed:false,同期経過ms:0,応答経過ms:0,
    最大同期間隔ms:749,最大応答間隔ms:749,ログ取得中:false});
  const length=log.length;
  advance(750);
  t.mock.timers.tick(timing.syncMs);
  advance(600);
  assert.equal(log.length,length);
  assert.deepEqual(use.syncTiming(),{delayed:true,同期経過ms:750,応答経過ms:750,
    最大同期間隔ms:750,最大応答間隔ms:750,ログ取得中:false});
});

test("周期が正常で同期の応答だけが届かない時はPC遅延と区別する",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,rpc,advance}=fixture(t,{expectedFailures:["制御の応答なし・停止"]});
  await use.start();
  rpc.request=()=>new Promise(()=>{});
  for(let i=0;i<5;i++) {
    advance(150);
    t.mock.timers.tick(150);
  }
  assert.deepEqual(use.syncTiming(),{delayed:false,同期経過ms:150,応答経過ms:750,
    最大同期間隔ms:150,最大応答間隔ms:750,ログ取得中:false});
});

test("監視タイマーより先に遅い同期応答が届いても750ms以上途絶えた接続を延長しない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  for(const age of [749,750,874]) {
    const expired=age>=timing.timeoutMs;
    const {use,advance,log,rpc}=fixture(t,{expectedFailures:expired?["制御の応答なし・停止"]:[]});
    await use.start();
    const request=rpc.request;
    let respond;
    rpc.request=(method,...args)=>method==="heartbeat" ?
      new Promise(resolve=>{respond=resolve;}) : request(method,...args);
    // 前回の応答から150msで送信し、PCのタイマーが止まっている間に受信する。
    advance(timing.syncMs);
    t.mock.timers.tick(timing.syncMs);
    await flush();
    const before=log.length;
    advance(age-timing.syncMs);
    respond({sync:2});
    await flush();
    assert.equal(use.syncTiming().応答経過ms,expired?age:0);
    assert.equal(use.syncTiming().最大応答間隔ms,age);
    assert.equal(use.syncTiming().delayed,false);
    assert.equal(log.length,before+(expired?0:1));
    use.dispose();
  }
});

test("定期処理を750ms実行できなければ、古い映像への応答をきっかけに同期を再開しない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,advance,log}=fixture(t,{expectedFailures:["制御の応答なし・停止"]});
  await use.start();
  const count=log.length;
  advance(750);
  use.acknowledge(23);
  await flush();
  t.mock.timers.tick(150);
  assert.equal(log.length,count);
  assert.equal(use.syncTiming().delayed,true);
});

test("ログ取得中は要求中のみ記録し、取得済みのログ表示と区別する",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,rpc,advance}=fixture(t);
  await use.start();
  let finish;
  rpc.request=()=>new Promise(resolve=>{finish=resolve;});
  const reading=use.getLogs();
  assert.equal(use.syncTiming().ログ取得中,true);
  finish({page:1,next:null,entries:[]});
  await reading;
  advance(749.9);
  assert.equal(use.syncTiming().ログ取得中,false);
  assert.equal(use.syncTiming().delayed,false);
  advance(0.1);
  assert.equal(use.syncTiming().delayed,true);
});

test("音声の有無は共通の一覧・命令定義・仕様読み取りで決め、未搭載の機器へ送らない",async t=>{
  for(const sound of [[],["マイク"],["スピーカー"],["マイク","スピーカー"]]) {
    const {use,log}=fixture(t,{sound});
    const found=await use.start();
    assert.deepEqual(found,sound.length ? {speaker:sound.includes("スピーカー")} : null);
    assert.deepEqual(log.filter(x=>x.method==="executeCommand" && x.command==="音声仕様を取得").map(x=>x.device),sound);
    for(const device of sound) {
      assert.deepEqual(log.filter(x=>x.device===device && x.method==="describeCommand").map(x=>x.command),
        Object.keys(commands[device]));
    }
    if(!sound.includes("スピーカー")) {
      assert.equal(await use.requestPlayback(7,()=>true),false);
      assert.equal(await use.testSpeaker(),false);
      assert.ok(!log.some(x=>x.device==="スピーカー"));
    }
  }
});

test("Q5+ の試聴は停車を再確認し、一度だけ標準命令を実行して完了を待つ",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,sample,log}=fixture(t,{sound:["スピーカー"]});
  sample.映像確認=false;
  await use.start();
  assert.equal(log.some(x=>x.method==="executeCommand" && x.command==="試験再生"),false);
  const start=log.length;
  const playing=use.testSpeaker();
  assert.equal(await use.testSpeaker(),false);
  assert.equal(await playing,true);
  assert.deepEqual(log.slice(start).map(x=>x.command||x.method),["heartbeat","状態を取得","試験再生","getActionStatus"]);
  assert.deepEqual(log.at(-2),{method:"executeCommand",device:"スピーカー",command:"試験再生",
    params:{USB識別子:"1233:1719",再生音量:30},sync:2,priority:false});
  assert.deepEqual(log.at(-1),{method:"getActionStatus",device:"スピーカー",action:63,priority:false});
  sample.方向="前進";
  assert.equal(await use.testSpeaker(),false);
  assert.equal(log.at(-1).command,"状態を取得");
});

test("音声の合成中に同期が切れても、映像と状態を確認して一度だけ再生する",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,rpc,advance,log,sample}=fixture(t,{sound:["スピーカー"]});
  await use.start();
  const request=rpc.request;
  rpc.request=(method,...args)=>method==="getActionStatus" ?
    Promise.resolve({action:61,state:"completed",remainingMs:0,value:{}}) : request(method,...args);
  advance(timing.validMs+1);
  const start=log.length;
  let sent=0;
  assert.equal(await use.requestPlayback(7,()=>{sent++;return true;}),true);
  assert.equal(sent,1);
  assert.deepEqual(log.slice(start).map(x=>x.command || x.method),["heartbeat","状態を取得","再生"]);
  assert.equal(log.at(-1).sync,2);
  // 2回の合成待ちの間にも定期同期は動く。失効させるのは指令の450msの有効期間のみ。
  t.mock.timers.tick(timing.syncMs);
  await flush();
  advance(timing.validMs+1);
  sample.映像確認=false;
  assert.equal(await use.requestPlayback(8,()=>{sent++;return true;}),false);
  assert.equal(sent,1);
  assert.equal(log.filter(x=>x.method==="executeCommand" && x.command==="再生").length,1);
});

test("再生前の照会が進行中なら重ねず、発話の中断や停止後は再生しない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  for(const cancel of ["発話","停止"]) {
    const {use,rpc,advance,log}=fixture(t,{sound:["スピーカー"]});
    await use.start();
    const request=rpc.request;
    let resume,current=true;
    rpc.request=async(...args)=>{
      const value=await request(...args);
      if(!resume && args[1]?.command==="状態を取得") await new Promise(r=>{resume=r;});
      return value;
    };
    advance(timing.validMs+1);
    use.acknowledge(9);
    await flush();
    const count=log.length;
    const playing=use.requestPlayback(9,()=>assert.fail("中断した音声を転送"),()=>current);
    assert.equal(log.length,count);
    if(cancel==="停止") assert.equal(await use.command({命令:"停止"}),true);
    else current=false;
    resume();
    assert.equal(await playing,false);
    assert.equal(log.some(x=>x.method==="executeCommand" && x.command==="再生"),false);
    use.dispose();
  }
});

test("WAVの転送中止は受理済みのスピーカー動作だけをcancelActionで中断する",async t=>{
  const {use,log}=fixture(t,{sound:["スピーカー"]});
  await use.start();
  assert.equal(await use.requestPlayback(7,()=>false),false);
  assert.deepEqual(log.slice(-2),[
    {method:"executeCommand",device:"スピーカー",command:"再生",params:{音声番号:7},sync:1,priority:false},
    {method:"cancelAction",device:"スピーカー",action:61,priority:false},
  ]);
});

test("全ボタンとAIは同じ左右推力・時間なら通信内容も同一",async t=>{
  // 両者の仮想時計に合わせ、実行負荷で片方だけ定期送信が進むのを防ぐ。
  t.mock.timers.enable({apis:["setInterval"]});
  const signs={前進:[1,1],後退:[-1,-1],左折:[0,1],右折:[1,0],左回転:[-1,1],右回転:[1,-1]};
  const powers=[30,60,90,100];
  assert.deepEqual(Object.keys(commands.走行部).filter(k=>commands.走行部[k].kind==="action"),["走行"]);
  assert.equal(matchesPreset(step,powers),false);
  for(const [dir,[left,right]] of Object.entries(signs)) for(const pwm of powers) {
    const remote=fixture(t), ai=fixture(t);
    await Promise.all([remote.use.start(),ai.use.start()]);
    remote.use.acknowledge(1);
    ai.use.acknowledge(1);
    await flush();
    const cycles=powers.indexOf(pwm);
    for(let i=0;i<cycles;i++) {
      remote.advance(timing.syncMs);
      ai.advance(timing.syncMs);
      t.mock.timers.tick(timing.syncMs);
      await flush();
    }
    const input=preset(dir,pwm);
    const params={左輪推力:left*pwm/100,右輪推力:right*pwm/100,走行秒数:1.95};
    // リモコンからの受け付けだけを制限し、共通の走行命令や AI の指定は制限しない。
    assert.equal(matchesPreset(input,powers),dir==="前進" || pwm===powers[0]);
    assert.equal(matchesPreset(preset(dir,5),powers),true);
    assert.equal(await remote.use.command(input),true);
    assert.equal(await ai.use.observe().実行({命令:"走行",...params}),true);
    assert.deepEqual(remote.log.at(-1),ai.log.at(-1));
    assert.deepEqual(remote.log.at(-1),{method:"executeCommand",device:"走行部",command:"走行",sync:2+cycles,params,priority:false});
    assert.equal(await ai.use.command({method:"renewAction"}),false);
    remote.use.dispose(); ai.use.dispose();
  }
});

test("AI と共通の入口で左右別の範囲・欠測・前方の近接を検査する",async t=>{
  const {use,log,sample}=fixture(t);
  await use.start();
  for(const bad of [{左輪推力:NaN},{右輪推力:Infinity},{左輪推力:true},{左輪推力:1.0001},
                    {右輪推力:-1.01},{左輪推力:0,右輪推力:0},{速度倍率:1},{命令:"走行を保持"}]) {
    assert.equal(await use.command({...step,...bad}),false);
  }
  sample.距離=1.9;
  use.acknowledge(1);
  await flush();
  assert.equal(use.observe().後退のみ,true);
  assert.equal(await use.observe().実行(step),false);
  assert.equal(await use.command({...step,右輪推力:-.2}),false);
  assert.equal(log.some(x=>x.method==="executeCommand" && x.command==="走行"),false);
  assert.equal(await use.observe().実行({...step,左輪推力:-.2,右輪推力:-.5}),true);
});

test("三つの停止はすべて日本語の宛先・命令と空の引数。継続は動作番号を維持する",async t=>{
  const {use,log}=fixture(t);
  await use.start();
  assert.equal(use.status().renewMs,1000);
  assert.equal(await use.command(start),true);
  assert.equal(await use.command({method:"renewAction"}),true);
  assert.deepEqual(log.at(-1),{method:"renewAction",device:"走行部",action:45,sync:1,priority:false});
  for(const [device,command] of [["走行部","停止"],["車体","全体停止"],["車体","強制停止"]]) {
    const first=log.length;
    assert.equal(await use.command({命令:command}),true);
    assert.deepEqual(log[first],{method:"executeCommand",device,command,params:{},priority:true});
    await flush();
    assert.equal(await use.command({method:"renewAction"}),false);
  }
  assert.equal(use.status().locked,true);
  assert.equal(await use.command(start),false);
  assert.equal(await use.command({命令:"停止"}),true);
  await flush();
  assert.equal(await use.command(start),false);
});

test("走行開始の応答より先に停止でき、遅れた受理・継続から再発進しない",async t=>{
  const {use,rpc,log}=fixture(t);
  await use.start();
  const original=rpc.request;
  let reply;
  rpc.request=async (...args)=>{
    const result=original(...args);
    if(args[1]?.command==="走行") await new Promise(r=>{reply=r;});
    return result;
  };
  const pending=use.command(start);
  const stop=use.command({命令:"停止"});
  assert.deepEqual(log.slice(-2).map(x=>x.command),["走行","停止"]);
  assert.equal(await stop,true);
  reply();
  assert.equal(await pending,false);
  assert.equal(await use.command({method:"renewAction"}),false);
  assert.equal(log.filter(row=>row.method==="executeCommand" && row.command==="走行").length,1);
});

test("AI は一回の観測で一回だけ実行。余分な引数や期限切れを拒否し、停止は常時可能",async t=>{
  const {use,log,advance}=fixture(t);
  await use.start();
  use.acknowledge(1);
  await flush();
  for(const bad of [{...step,autoStopMs:5000},{...step,左輪推力:"0.5"},{...step,走行秒数:0},
                    {...step,命令:"右"},{...step,命令:"前進"},{...step,出力率:25}]) {
    assert.equal(await use.observe().実行(bad),false);
  }
  const old=use.observe();
  advance(450);
  assert.equal(await old.実行(step),false);
  assert.equal(await old.実行({命令:"停止"}),true);
  await flush();
  use.acknowledge(2);
  const choice=use.observe();
  assert.equal(choice.観測.後方距離,null);
  assert.equal(await choice.実行(step),true);
  assert.equal(await choice.実行(step),false);
  const steps=log.filter(x=>x.command==="走行" && x.method==="executeCommand");
  assert.equal(steps.length,1);
  assert.deepEqual(steps[0].params,{走行秒数:0.5,左輪推力:0.5,右輪推力:0.45});
  assert.equal(await old.実行({命令:"停止"}),true);
});

test("同じ機器名でも強制停止の効果が異なれば操作を開始しない",async t=>{
  const {use,rpc,log}=fixture(t);
  const request=rpc.request;
  rpc.request=async (...args)=>{
    const result=await request(...args);
    if(args[1]?.command==="強制停止") result.lock=false;
    return result;
  };
  await assert.rejects(use.start(),/命令定義/);
  assert.equal(log.some(x=>x.method==="executeCommand"),false);
});

test("状態取得が遅れても同期と停止は通し、停止前の応答で新しい照会を解除しない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,rpc,sample,advance,log}=fixture(t);
  await use.start();
  log.length=0;
  const request=rpc.request, pending=[];
  rpc.request=async(...args)=>{
    const value=await request(...args);
    if(args[1]?.command==="状態を取得") await new Promise(resolve=>pending.push(resolve));
    return value;
  };
  const tick=async()=>{
    advance(timing.syncMs);
    t.mock.timers.tick(timing.syncMs);
    await flush();
  };
  sample.距離=40;
  use.acknowledge(1);
  await flush();
  use.acknowledge(2);
  await tick();
  await tick();
  assert.equal(pending.length,1);
  assert.deepEqual(log.filter(x=>x.method==="heartbeat").map(x=>x.seen.車載カメラ),[1,2,2]);
  sample.距離=60;
  assert.equal(await use.command({命令:"停止"}),true);
  await flush();
  assert.ok(log.some(x=>x.command==="停止" && x.priority));
  assert.equal(pending.length,2);
  pending[0]();
  await flush();
  await tick();
  assert.equal(pending.length,2);
  assert.equal(use.status().sampledFrame,0);
  pending[1]();
  await flush();
  assert.equal(use.status().telemetry.距離,60);
  assert.equal(use.status().sampledFrame,2);
  await tick();
  assert.equal(pending.length,3);
  pending[2]();
  await flush();
});

test("新しい映像や同期だけでは前の観測を延命しない",async t=>{
  // 観測の応答を保留する間も、同期番号はこの試験で進めた分だけに固定する。
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,rpc,advance,log}=fixture(t);
  await use.start();
  advance(451);
  const request=rpc.request;
  let resume;
  rpc.request=async (...args)=>{
    const result=await request(...args);
    if(args[1]?.command==="状態を取得") await new Promise(resolve=>{resume=resolve;});
    return result;
  };
  use.acknowledge(18);
  await flush();
  const pending=use.observe();
  assert.deepEqual(pending.候補,["停止"]);
  assert.equal(await pending.実行(step),false);
  assert.equal(log.some(x=>x.method==="executeCommand" && x.command==="走行"),false);
  use.acknowledge(19);
  resume();
  await flush();
  const confirmed=use.observe();
  assert.equal(confirmed.観測.映像番号,18);
  assert.equal(await confirmed.実行(step),true);
  assert.equal(log.at(-1).sync,2);
});

test("追加の引数規則や動作条件を読み飛ばして走行しない", async t=>{
  const {use,rpc,log}=fixture(t);
  const request=rpc.request;
  rpc.request=async (...args)=>{
    const result=await request(...args);
    if(args[1]?.command==="走行") result.conditions="ここでは別の観測も必要です。";
    return result;
  };
  await assert.rejects(use.start(),/命令定義/);
  assert.equal(log.some(x=>x.method==="executeCommand"),false);
});

test("複数ページと別言語。循環、重複、版違い、正規化されていない名前は拒否",async()=>{
  const a={...info,devices:{右腕:{language:"ja",commands:["上げる"]}},next:2};
  const b={...info,devices:{"Left arm":{language:"en",commands:["Raise"]}}};
  const get=second=>robo.discover({request:async(m,p)=>p.page?second:a});
  assert.deepEqual(Object.keys((await get(b)).devices),["右腕","Left arm"]);
  for(const bad of [a,{...b,next:1},{...b,devices:a.devices},{...b,version:"0.10"},{...b,other:1},
                    {...b,devices:{右手:{language:"ja",commands:["読む"],alias:"right"}}},
                    {...b,devices:{["か\u3099"]:{language:"ja",commands:["読む"]}}}]) {
    await assert.rejects(get(bad));
  }
});

test("初期化直前の同期応答が期限切れならリセットせず、監視の再開でも二重切断しない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const {use,rpc,devices,log,advance}=fixture(t,{expectedFailures:["制御の応答なし・停止"]});
  devices.車体.init=devices.走行部.init=true;
  await use.start();
  const request=rpc.request;
  let respond;
  rpc.request=(method,...args)=>method==="heartbeat" ?
    new Promise(resolve=>{respond=resolve;}) : request(method,...args);
  const resetting=use.initialize();
  await flush();
  advance(600);
  t.mock.timers.tick(150);
  advance(150);
  respond({sync:2});
  assert.equal(await resetting,null);
  t.mock.timers.tick(150);
  assert.ok(!log.some(item=>item.method==="init"));
  assert.equal(use.syncTiming().応答経過ms,750);
});

test("車体リセットは全体停止後に新同期で1回だけ行い、観測から呼べない",async t=>{
  const {use,rpc,devices,log}=fixture(t);
  devices.車体.init=devices.走行部.init=true;
  const request=rpc.request;
  rpc.request=async(method,fields,priority)=>{
    if(method==="init"){
      log.push({method,...fields});
      return {devices:{走行部:{result:"OK",message:"初期化しました"}}};
    }
    return request(method,fields,priority);
  };
  await use.start();
  assert.equal(log[0].includeInit,true);
  assert.equal(use.status().initAvailable,true);
  assert.equal(use.observe().initialize,undefined);
  assert.equal(await use.command(start),true);
  const from=log.length;
  assert.deepEqual(await use.initialize(),[{device:"走行部",result:"OK",message:"初期化しました"}]);
  assert.deepEqual(log.slice(from,from+3),[
    {method:"executeCommand",device:"車体",command:"全体停止",params:{},priority:true},
    {method:"heartbeat",priority:false},
    {method:"init",device:"車体",sync:2},
  ]);
  assert.equal(await use.command({method:"renewAction"}),false);
});

test("旧カードでは一覧だけを従来形式で再取得し、初期化を公開しない",async t=>{
  const {use,rpc,log}=fixture(t);
  const request=rpc.request;
  rpc.request=async(method,fields,priority)=>{
    if(method==="listDevices"&&fields?.includeInit){
      log.push({method,...fields});
      throw new robo.Rejected({message:"旧形式のみ",error:{code:"INVALID_REQUEST"}});
    }
    return request(method,fields,priority);
  };
  await use.start();
  assert.deepEqual(log.slice(0,4),[{method:"listDevices",includeInit:true,includeModules:true,includeLifecycle:true},
    {method:"listDevices",includeInit:true,includeModules:true},
    {method:"listDevices",includeInit:true},{method:"listDevices",priority:false}]);
  assert.equal(use.status().initAvailable,false);
  assert.equal(await use.initialize(),null);
  assert.equal(await use.command(start),true);
});

test("初期化失敗後に同一接続で走行を再開しない",async t=>{
  const {use,rpc,devices}=fixture(t);
  devices.車体.init=devices.走行部.init=true;
  const request=rpc.request;
  rpc.request=(method,...args)=>method==="init" ?
    Promise.resolve({devices:{走行部:{result:"NG",message:"未確認"}}}) : request(method,...args);
  await use.start();
  assert.equal((await use.initialize())[0].result,"NG");
  await flush();
  assert.equal(use.status().locked,true);
  assert.equal(await use.command(start),false);
});

test("試用中は車体リセットの要求を送らない",async t=>{
  const {use,devices,sample,log}=fixture(t,{program:"testing"});
  devices.車体.init=devices.走行部.init=true;
  sample.試用中=true;
  await use.start();
  const first=log.length;
  assert.equal(await use.initialize(),null);
  assert.equal(log.length,first);
});

test("広告された機器の個別結果が欠けていたら未確認で切断する",async t=>{
  const {use,devices,rpc}=fixture(t,{expectedFailures:["初期化を確認できないため切断しました"]});
  devices.車体.init=devices.走行部.init=devices.車載カメラ.init=true;
  const request=rpc.request;
  rpc.request=(method,...args)=>method==="init" ?
    Promise.resolve({devices:{走行部:{result:"OK",message:""}}}) : request(method,...args);
  await use.start();
  assert.equal(await use.initialize(),null);
});

test("初期化応答待ちの停止・切断後に以前の応答を採用しない",async t=>{
  for(const ending of ["stop","dispose"]){
    const {use,devices,rpc,log}=fixture(t);
    devices.車体.init=devices.走行部.init=true;
    const request=rpc.request;
    let finish;
    rpc.request=(method,...args)=>method==="init" ?
      new Promise(resolve=>{finish=resolve;}) : request(method,...args);
    await use.start();
    const reset=use.initialize();await flush();
    if(ending==="stop") await use.command({命令:"強制停止"}); else use.dispose();
    const length=log.length;
    finish({devices:{走行部:{result:"OK",message:""}}});
    assert.equal(await reset,null);
    if(ending==="dispose") assert.equal(log.length,length);
  }
});

test("近接の実測、未取得、ライン検出を区別し、減速しても左右比を保つ",async t=>{
  for(const [距離,ライン] of [[null,[0,0,0,0,0]],[20,[0,0,0,0,0]],[22,[0,0,1,0,0]],[17,[1,1,1,1,1]]]) {
    const {use,sample,log}=fixture(t);
    Object.assign(sample,{距離,ライン});
    await use.start();
    assert.equal(matchesPreset(preset("前進",5),[30,60,90]),true);
    assert.equal(await use.command(preset("左折",90)),true);
    assert.deepEqual(log.at(-1).params,{左輪推力:0,右輪推力:.05,走行秒数:1.95});
    await use.command({命令:"停止"});await flush();
    assert.equal(await use.command({...step,左輪推力:-.4,右輪推力:-.8}),true);
    assert.deepEqual(log.at(-1).params,{左輪推力:-.025,右輪推力:-.05,走行秒数:.5});
  }
  const {use,sample}=fixture(t);
  Object.assign(sample,{距離:42,近接:true});
  await use.start();
  assert.equal(await use.command(preset("前進",90)),false);
  assert.equal(await use.command(preset("後退",30)),true);
});

test("センサー角度はリモコンとAIで同一の絶対角度。横向きの値は前方距離にしない",async t=>{
  t.mock.timers.enable({apis:["setInterval"]});
  const remote=fixture(t),ai=fixture(t);
  for(const f of [remote,ai]) {await f.use.start();f.use.acknowledge(1);await flush();}
  const input={命令:"角度を指定",角度:-15};
  assert.equal(await remote.use.command({...input,角度:46}),false);
  assert.equal(await remote.use.command(input),true);
  assert.equal(await ai.use.observe().実行(input),true);
  assert.deepEqual(remote.log.find(x=>x.command===input.命令 && x.method==="executeCommand"),
    ai.log.find(x=>x.command===input.命令 && x.method==="executeCommand"));
  ai.sample.角度=-15;
  ai.advance(150);ai.use.acknowledge(2);t.mock.timers.tick(150);await flush();
  const side=ai.use.observe();
  assert.equal(side.観測.センサ距離,38.5);
  assert.equal(side.観測.前方距離,null);
  assert.deepEqual(side.候補,["角度を指定","停止"]);
  assert.equal(await ai.use.command(start),false);
  assert.equal(await side.実行({命令:"角度を指定",角度:0}),true);
});
