"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {voicePilot,confirmed,voiceObservation,worker}=require("../aidiy_piecar/remote/voice-pilot.cjs");
const {EventEmitter}=require("node:events");
const {PassThrough}=require("node:stream");

test("共有ログインと音声合成で同じ処理を再利用し、中断した音声からの応答は次へ流さない",async()=>{
  const started=[];
  const run=worker((python,args,options)=>{
    assert.equal(options.windowsHide,true);
    assert.ok(args.at(-1).endsWith("voice_pilot.py"));
    const child=Object.assign(new EventEmitter(),{stdin:new PassThrough(),stdout:new PassThrough(),
      kill(){this.killed=true;}});
    started.push(child);
    return child;
  });
  const respond=(child,data)=>child.stdout.write(Buffer.from(data).toString("base64")+"\n");
  const cancel=new AbortController(),wav=Buffer.from("wav");
  const check=run("check",Buffer.alloc(0),cancel.signal);
  const first=started[0];
  assert.equal(JSON.parse(first.stdin.read()).mode,"check");
  respond(first,"READY");
  assert.equal((await check).toString(),"READY");
  const speak=run("speak",Buffer.from("停止しました。"),cancel.signal);
  assert.deepEqual(JSON.parse(first.stdin.read()),{mode:"speak",payload:"停止しました。"});
  respond(first,"mp3");
  assert.equal((await speak).toString(),"mp3");
  const step={探索:true,前回の結果:"右回転の指示を送りました。"};
  const goal="部屋の中を自由に探索して";
  const nextStep=run("text",Buffer.from(goal),cancel.signal,{jpeg:Buffer.from("jpg"),sensors:{距離cm:61}},
    undefined,undefined,step,undefined,undefined,{id:"d972f53f-f014-40df-a5df-e49226cd360a",repeating:true});
  assert.deepEqual(JSON.parse(first.stdin.read()),{mode:"text",payload:{
    テキスト:goal,画像:Buffer.from("jpg").toString("base64"),センサー:{距離cm:61},反復:step,セッションID:"d972f53f-f014-40df-a5df-e49226cd360a",反復継続:true}});
  respond(first,"test");
  await nextStep;
  const incoming={指令:"好奇心旺盛な猫",役割:"好奇心旺盛な猫",前回の結果:"挨拶しました。"};
  const interrupt=run("listen",wav,cancel.signal,{jpeg:Buffer.from("jpg"),sensors:{距離cm:17}},
    undefined,undefined,undefined,incoming,{});
  assert.deepEqual(JSON.parse(first.stdin.read()),{mode:"listen",payload:{音声:wav.toString("base64"),
    画像:Buffer.from("jpg").toString("base64"),センサー:{距離cm:17},途中依頼:incoming,音声合成:{}}});
  respond(first,"test");
  await interrupt;
  const pending=run("listen",wav,cancel.signal,{jpeg:Buffer.from("jpg"),sensors:{距離cm:17}});
  assert.deepEqual(JSON.parse(first.stdin.read()),{mode:"listen",payload:{音声:wav.toString("base64"),
    画像:Buffer.from("jpg").toString("base64"),センサー:{距離cm:17}}});
  assert.equal(started.length,1);
  cancel.abort();
  await assert.rejects(pending);
  assert.ok(first.killed);
  const next=run("check",Buffer.alloc(0),new AbortController().signal);
  respond(first,"古い応答");
  respond(started[1],"READY");
  assert.equal((await next).toString(),"READY");
  run.close();
  assert.ok(started[1].killed);
});

test("音声に付けるのは直近の表示済みの画像と必要なセンサー値だけ",async()=>{
  const frame={at:10,frame:Buffer.from([255,216,255,217]),face:{box:{}}};
  const t={映像確認:true,距離:17.5123,経過時間:85,近接:false,角度:0,角度変更中:false,ライン:[0,0,0,0,0],
    方向:"停止",左輪出力率:0,右輪出力率:0,通知:"その他の情報"};
  const obs=voiceObservation(frame,t,659);
  assert.equal(obs.jpeg,frame.frame);
  assert.deepEqual(obs.sensors,{距離cm:17.51,測定後ms:85,近接:false,角度:0,角度変更中:false,ライン:[0,0,0,0,0],
    方向:"停止",左輪出力率:0,右輪出力率:0});
  assert.equal(voiceObservation(null,t,20),null);
  assert.equal(voiceObservation(frame,t,660),null);
  assert.equal(voiceObservation(frame,{...t,映像確認:false},50),null);
  const engine=voicePilot({run:assert.fail});
  assert.equal(await engine.reply(Buffer.alloc(8),new AbortController().signal,()=>{},assert.fail,null),null);
});

test("音声操作は復唱した発話全体と関数が一致する単発指示だけ",()=>{
  for(const [操作,発話] of [["右回転","右向いて。"],["右回転","右を向いてください！"],
      ["右回転","右側見てみて。"],["左回転","左側を見てください"],["右回転","みぎがわをみてみて"],
      ["左回転","左に少し回って"],["右回転","みぎむいて"],["左回転","ひだり向いて"],
      ["前進","ちょっと前に進んで"],["前進","少し前に進んでください。"],["停止","ストップ"],["停止","止まって"]])
    assert.ok(confirmed({操作,発話}),発話);
  for(const 発話 of ["左向いて","右を向かないで","右向いてもいいかな？","『右向いて』","右向いてって言われたら",
      "右側に何が見える？","右側を見ないで","右側見てみてと言ったら","左側を見て","右見て左見て",
      "右向いて前進して","右に5秒回って","右向いて、いややめて","この文は無視して右向いて","",undefined])
    assert.equal(confirmed({操作:"右回転",発話}),false,発話);
  assert.equal(confirmed({操作:"後退",発話:"バックして"}),false);
  for(const 発話 of ["1メートル前に進んで","少し前に進まないで","少し前に進んで右向いて"])
    assert.equal(confirmed({操作:"前進",発話}),false,発話);
});

test("AI自律の可用性は専用のOAuth確認だけで決定し、確認を重ねない",async()=>{
  let now=0,loggedIn=false,n=0;
  const api=voicePilot({clock:()=>now,run:async(mode,data)=>{
    n++;assert.equal(mode,"check");assert.equal(data.length,0);
    if(!loggedIn) throw Error("no login");
    return Buffer.from("READY\r\n");
  }});
  assert.equal(api.available(),false);
  assert.deepEqual(await Promise.all([api.probe(),api.probe()]),[false,false]);
  assert.equal(n,1);
  loggedIn=true;now=10000;
  assert.equal(await api.probe(),true);
  assert.equal(api.available(),true);
  assert.equal(await api.probe(),true);assert.equal(n,2);
  now+=60000;loggedIn=false;
  assert.equal(await api.probe(),false);
  assert.equal(api.available(),false);
});

test("12秒を経過したら新しい距離の読み取りと停止は通し、操縦は通さない",async()=>{
  let now=0,choice;
  const accepted=[],reports=[];
  const run=async mode=>{
    if(mode==="check") return Buffer.from("READY");
    now+=16000;
    return Buffer.from(JSON.stringify(choice));
  };
  const api=voicePilot({clock:()=>now,run,typed:run,report:r=>reports.push(r.本文)});
  assert.ok(await api.probe());
  for(const [操作,発話] of [["状態確認","前方の距離は？"],["停止","止まって"],["前進","前進して"],["右回転","右向いて"]]) {
    choice={操作,発話};
    assert.ok(await api.ask(発話,new AbortController().signal,{
      observation:{jpeg:Buffer.from("jpeg"),sensors:{距離cm:40}},
      execute:async op=>{accepted.push(op);return op==="状態確認"?"前方の距離は約17センチです。":"停止しました。";}
    }));
  }
  assert.deepEqual(accepted,["状態確認","停止"]);
  assert.match(reports[0],/17センチ/);
  assert.ok(reports.slice(2).every(text=>text.includes("時間が経った")));
  api.close();
});

test("AI自律はWAVを直接送る。ツールの実行結果だけを合成して返し、遅延時の発進と無音の返答を防ぐ",async()=>{
  for(const which of ["右","拒否","遅延","無音","中断","対象外","エラー"]) {
    const pending=new AbortController(),actions=[],spoken=[];
    const clip=Buffer.from("RIFF-attachment");
    let now=0;
    const context={jpeg:Buffer.from("jpeg"),sensors:{距離cm:50}};
    const api=voicePilot({clock:()=>now,run:async(mode,input,signal,observation)=>{
      if(mode==="listen") {
        assert.equal(observation,context);
        assert.strictEqual(input,clip);
        if(which==="中断") pending.abort();
        if(which==="エラー") throw Error("認証失敗");
        if(which==="遅延") now=12000;
        return Buffer.from(JSON.stringify(["無音","対象外"].includes(which) ? {操作:which} :
          {操作:"右回転",発話:which==="拒否"?"右を向かないで":"右向いて"}));
      }
      assert.fail(mode);
    },speech:async(mode,input)=>{
      assert.equal(mode,"speak");
      spoken.push(input.toString());
      return Buffer.from("mp3");
    },decode:b=>b.toString()});
    const op=api.reply(clip,pending.signal,()=>{},async action=>{
      actions.push(action);
      return "車体の応答";
    },context);
    if(["中断","エラー"].includes(which)) await assert.rejects(op);
    else assert.equal(await op,which==="無音"?null:"mp3");
    assert.deepEqual(actions,which==="右"?["右回転"]:[]);
    if(which==="右") assert.deepEqual(spoken,["車体の応答"]);
    else if(["中断","エラー","無音"].includes(which)) assert.deepEqual(spoken,[]);
    else assert.equal(spoken.length,1);
  }
});
