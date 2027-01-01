"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {audioReceiver}=require("../aidiy_piecar/remote/audio.cjs");
const {voicePilot}=require("../aidiy_piecar/remote/voice-pilot.cjs");

const flush=()=>new Promise(setImmediate);
const header=(number,word)=>{
  const h=Buffer.alloc(8);
  h.writeUInt32BE(number);
  h.writeUInt32BE(word,4);
  return h;
};
const explore="部屋の中を自由に探索して",cat="好奇心旺盛な猫";
const right={操作:"右回転",発話:"右を向いて"};
const chat=(発話,応答)=>({操作:"会話",発話,応答});
const tts=(発話,本文)=>({操作:"音声合成",発話,本文,呼出ID:"call_1"});

// 実際のマイク受信・反復・WAV送出をつなぎ、外部サービスと車輪だけを差し替える。
async function setup(t,options={}) {
  t.mock.timers.enable({apis:["setTimeout"]});
  const session=new AbortController(),requests=[],operations=[],spoken=[],packets=[],reports=[],events=[];
  let input,now=0,frame=0,number=0;
  const trace=(event,data)=>events.push({event,...data});
  const capture=()=>({jpeg:Buffer.from("jpeg"+ ++frame),sensors:{距離cm:100+frame},display:!!options.expression});
  const context=()=>({signal:session.signal,observation:capture(),...input.prompt()});
  async function route(mode,data,signal,observation,previous,history,step,incoming,speech,scope) {
    if(mode==="check") return Buffer.from("READY");
    const text=mode==="text" ? data.toString() : "";
    const r={mode,data,text,signal,observation,history,step,incoming,speech,...scope};
    requests.push(r);
    const result=await (text ? options.text?.(r) ?? {操作:"左回転",発話:text} : options.audio?.(r) ?? right);
    return Buffer.from(JSON.stringify(result));
  }
  const pilot=voicePilot({
    expression:options.expression,
    clock:()=>now,run:route,typed:route,repeatContext:options.context ?
      (op,after)=>options.context(context,op,after) : context,log:trace,report:r=>reports.push(r.本文),
    speech:async(mode,data,signal)=>{
      spoken.push(data.toString());
      await options.speak?.(data.toString(),signal);
      return Buffer.from([spoken.length]);
    },decode:b=>Buffer.alloc(1280,b[0]),
    job:async()=>{operations.push("Codex");throw Error("unexpected job");},
  });
  input=audioReceiver({
    trace,speaker:true,clock:()=>now,capture,autonomy:pilot,
    operate:async(op,_motion,confirm)=>{
      operations.push(op);
      if((typeof options.confirmed==="function" ? options.confirmed(op) : options.confirmed)!==false) confirm();
      return options.result?.(op) ?? op+"の結果";
    },
    request:options.request ?? (async(_id,transfer)=>transfer()),write:b=>packets.push(b),
  });
  t.after(()=>{session.abort();input.close();pilot.close();});
  assert.ok(await pilot.probe());
  pilot.startConversation(session.signal);
  input.receive(header(0,1));
  assert.ok(input.setMode("AI自律"));
  input.pilot(true);
  assert.ok(pilot.repeat(true));
  const begin=(count=25)=>{
    const frame=Buffer.concat([header(++number,0x40000000+1280),Buffer.alloc(1280,17)]);
    input.receive(Buffer.concat(Array(count).fill(frame)));
  };
  const end=async()=>{input.receive(header(number,0));await flush();};
  return {pilot,input,requests,operations,spoken,packets,reports,events,session,begin,end,
    async say(){begin();await end();},
    async tick(ms=750){now+=ms;t.mock.timers.tick(ms);await flush();},
    ask:text=>pilot.ask(text,session.signal,context()),
  };
}

for(const after of [false,true]) test("回答前の目と音声合成を一度ずつ実行し、最後に回答だけを読む "+(after?"声→目":"目→声"),async t=>{
  const gate=Promise.withResolvers(),seen=[],question="目を笑顔にして挨拶して";
  const eyes={操作:"表情",表情:"^^",呼出ID:"call_eyes"};
  const f=await setup(t,{
    expression:pair=>{seen.push(pair);return true;},
    audio:r=>{
      if(after && !r.speech.受理) return tts(question,"やっほー。");
      if(!r.eyes.受理) return eyes;
      if(!r.speech.受理) return tts(question,"やっほー。");
      return gate.promise;
    }
  });
  f.pilot.repeat(false);
  await f.say();
  assert.deepEqual(seen,["^^"]);
  assert.deepEqual(f.spoken,["やっほー。"]);
  assert.deepEqual(f.operations,[]);
  assert.equal(f.requests.length,3);
  assert.equal(new Set(f.requests.map(r=>r.id)).size,1);
  assert.deepEqual(f.requests[0].eyes,{});
  assert.deepEqual(f.requests[2].eyes,{表情:"^^",呼出ID:"call_eyes",受理:true,音声後:after});
  assert.deepEqual(f.requests[2].data,f.requests[0].data);
  gate.resolve(chat(question,"こんにちは。"));
  await flush();
  assert.deepEqual(f.spoken,["やっほー。","こんにちは。"]);
  assert.deepEqual(f.operations,[]);
  assert.equal(f.packets.length,2);
});

test("猫の反復は表情だけの途中応答を表示し、会話や車輪を追加せず元の目的を続ける",async t=>{
  const shown=[];
  const f=await setup(t,{expression:pair=>{shown.push(pair);return true;},
    text:r=>r.eyes.受理 ? {操作:"見守り",発話:r.text} : {操作:"表情",表情:"><",呼出ID:"call_eyes"}});
  assert.ok(await f.ask("好奇心旺盛な活発な猫のように振る舞って"));
  assert.deepEqual(shown,["><"]);
  assert.deepEqual(f.operations,[]);
  assert.deepEqual(f.spoken,[]);
  assert.equal(f.pilot.repeatActive(),true);
  assert.ok(f.requests.every(r=>r.repeating && r.step.役割==="指定の役"));
});

test("猫の反復の15秒待ちは観測待ちの期限に含めず、次の画像で再開する",async t=>{
  let waiting=true;
  const f=await setup(t,{context:normal=>waiting ? {wait:true} : normal(),
    text:r=>({操作:"見守り",発話:r.text})});
  await f.ask("好奇心旺盛な活発な猫のように振る舞って");
  await f.tick(15000);
  assert.equal(f.pilot.repeatActive(),true);
  assert.equal(f.requests.length,1);
  waiting=false;
  await f.tick(200);
  assert.equal(f.requests.length,2);
  assert.equal(f.pilot.repeatActive(),true);
  assert.deepEqual(f.operations,[]);
});

test("猫の例文を単発で送ると見守り専用で会話し、車輪や反復を始めない",async t=>{
  const f=await setup(t,{text:r=>chat(r.text,"窓の光が気になるにゃ。")});
  f.pilot.repeat(false);
  const prompt="好奇心旺盛な活発な猫のように振る舞って";
  assert.ok(await f.ask(prompt));
  await f.tick(16000);
  assert.equal(f.requests.length,1);
  assert.equal(f.requests[0].text,prompt);
  assert.equal(f.requests[0].repeating,false);
  assert.deepEqual(f.requests[0].step,{探索:false,前回の結果:"",役割:"指定の役"});
  assert.deepEqual(f.operations,[]);
  assert.equal(f.pilot.repeatActive(),false);
  assert.deepEqual(f.spoken,["窓の光が気になるにゃ。"]);
});

test("切断後に終了した表情ツールを次の車体に送らない",async t=>{
  const gate=Promise.withResolvers(),shown=[];
  const f=await setup(t,{expression:p=>shown.push(p),audio:()=>gate.promise});
  await f.say();
  f.session.abort();
  gate.resolve({操作:"表情",表情:"vv",呼出ID:"call_late"});
  await flush();
  assert.deepEqual(shown,[]);
  assert.deepEqual(f.operations,[]);
});

test("探索より音声の一手を優先し、前の判定だけ取り消す。新しい観測で反復を継続",async t=>{
  const gate=Promise.withResolvers();
  const f=await setup(t,{text:r=>r.step.前回の結果 ? {操作:"状態確認",発話:r.text} : gate.promise});
  const task=f.ask(explore);
  f.begin();
  gate.resolve({操作:"前進",発話:explore});
  await flush();
  assert.deepEqual(f.operations,[]);
  await f.end();
  assert.equal(await task,false);
  await f.tick(749);
  assert.equal(f.requests.length,2);
  const [typed,voice]=f.requests;
  assert.equal(typed.signal.aborted,true);
  assert.deepEqual(voice.incoming,{指令:explore,前回の結果:""});
  assert.equal(voice.mode,"listen");
  assert.equal(voice.data.toString("ascii",0,4),"RIFF");
  assert.deepEqual(voice.data.subarray(44+5*1280,44+6*1280),Buffer.alloc(1280,17));
  assert.notDeepEqual(voice.observation,typed.observation);
  assert.deepEqual(f.operations,["右回転"]);
  assert.deepEqual(f.spoken,["右回転の結果"]);
  assert.equal(f.pilot.repeating(),true);
  assert.ok(f.pilot.repeatActive());
  await f.tick(1);
  assert.deepEqual(f.operations,["右回転","状態確認"]);
  assert.equal(f.requests[2].text,explore);
  assert.match(f.requests[2].step.前回の結果,/右回転の結果/);
  assert.notDeepEqual(f.requests[2].observation,typed.observation);
});

const activeCat="好奇心旺盛な活発な猫のように振舞って";
const look={操作:"右回転",発話:"右側見てみて"};
test("会話中に右側を一度だけ見て新しい観測で会話を継続。次の画面指令で目的を切り替える",async t=>{
  const f=await setup(t,{
    text:r=>r.text===activeCat ? {操作:"見守り",発話:r.text} : {操作:"左回転",発話:r.text},
    audio:()=>look, result:()=>"右回転の指示を送りました。",
  });
  await f.ask(activeCat);
  await f.say();
  await f.tick(750);
  assert.deepEqual(f.operations,["右回転"]);
  await f.tick(30000);
  assert.equal(f.requests.length,4);
  assert.equal(f.pilot.repeatActive(),true);
  assert.deepEqual(f.spoken,["右回転の指示を送りました。"]);
  await f.ask("左向いて");
  const [start,voice,again,,next]=f.requests;
  assert.equal(again.text,activeCat);
  assert.match(again.step.前回の結果,/一度実行済み/);
  assert.equal(start.text,activeCat);
  assert.equal(voice.incoming.指令,activeCat);
  assert.equal(voice.incoming.役割,"指定の役");
  assert.equal(next.id,start.id);
  assert.notEqual(next.id,voice.id);
  assert.equal(next.text,"左向いて");
  assert.equal(next.step,undefined);
  assert.deepEqual(next.history.at(-1),{番号:1,発話:look.発話,応答:"右回転の指示を送りました。"});
  assert.notDeepEqual(next.observation,voice.observation);
  assert.deepEqual(f.operations,["右回転","左回転"]);
  assert.ok(f.pilot.repeatActive());
});

for(const reason of ["車体応答なし","チェック解除","手動停止","保護停止","観測の時間切れ","切断"]) {
  test("右側を見た後、"+reason+"なら走行しない。人の停止と通信終了以外は目的を保つ",async t=>{
    const f=await setup(t,{
      text:r=>({操作:"見守り",発話:r.text}),audio:()=>look,confirmed:reason!=="車体応答なし",
      context:ctx=>reason==="保護停止" ? {halt:"保護停止"} : reason==="観測の時間切れ" ? {wait:true} : ctx(),
    });
    await f.ask(activeCat);
    await f.say();
    if(reason==="チェック解除") f.pilot.repeat(false);
    if(reason==="手動停止") f.pilot.pauseRepeat();
    if(reason==="切断") f.session.abort();
    await f.tick(750);
    await f.tick(13000);
    await f.tick(30000);
    assert.equal(f.pilot.repeatActive(),["車体応答なし","保護停止","観測の時間切れ"].includes(reason));
    assert.deepEqual(f.operations,["右回転"]);
    assert.equal(f.requests.length,2);
  });
}

for(const interim of [true,false]) for(const sent of [true,false])
test("音声指令の"+(interim?"途中案内":"最終回答")+"は次のテキスト指令で"+(sent?"再生を継続":"転送前に破棄"),async t=>{
  const played=Promise.withResolvers(),question="今何が見える？";
  let valid;
  const f=await setup(t,{
    audio:r=>{
      if(!interim) return chat(question,"青い空が見えるよ。");
      if(!r.speech.受理) return tts(question,"よく見てみるね。");
      return new Promise((_,reject)=>r.signal.addEventListener("abort",()=>reject(r.signal.reason),{once:true}));
    },
    request:async(id,transfer,current)=>{
      if(id!==1) return transfer();
      valid=current;
      if(sent) assert.ok(transfer());
      await played.promise;
      return current() && (sent || transfer());
    },
  });
  f.pilot.repeat(false);
  await f.say();
  assert.equal(valid(),true);
  await f.ask("左を向いて");
  await flush();
  assert.deepEqual(f.operations,["左回転"]);
  assert.equal(valid(),sent);
  assert.equal(f.packets.length,sent ? 1 : 0);
  played.resolve();
  await flush();
  assert.deepEqual(f.packets.map(b=>b[52]),sent ? [1,2] : [2]);
  assert.equal(f.input.status().playing,false);
});

test("質問の途中案内を先に車体へ送り、回答完了後に新しい観測で探索を再開する",async t=>{
  const gate=Promise.withResolvers(),question="今何が見える？";
  const f=await setup(t,{audio:r=>r.speech.受理 ? gate.promise : tts(question,"よく見てみるね。")});
  await f.ask(explore);
  await flush();
  await f.say();
  await f.tick(2000);
  assert.deepEqual(f.operations,["左回転"]);
  assert.deepEqual(f.spoken,["左回転の結果","よく見てみるね。"]);
  assert.equal(f.packets.length,2);
  const [,a,b]=f.requests;
  assert.deepEqual(a.incoming,{指令:explore,前回の結果:"左回転の結果"});
  assert.deepEqual(a.history,[{番号:1,発話:explore,応答:"左回転の結果"}]);
  assert.deepEqual(a.speech,{});
  assert.deepEqual(b.speech,{発話:question,本文:"よく見てみるね。",呼出ID:"call_1",受理:true});
  assert.deepEqual(b.data,a.data);
  assert.deepEqual(b.observation,a.observation);
  assert.ok(a.id && a.id!==f.requests[0].id);
  assert.equal(a.id,b.id);
  gate.resolve(chat("今何が見える","黄色い車が見えるよ。"));
  await flush();
  assert.deepEqual(f.spoken.slice(1),["よく見てみるね。","黄色い車が見えるよ。"]);
  assert.deepEqual(f.packets.map(b=>[b.readUInt32BE(),b.toString("ascii",8,12),b[52]]),
    [[1,"RIFF",1],[2,"RIFF",2],[3,"RIFF",3]]);
  assert.deepEqual(f.operations,["左回転","左回転"]);
  assert.ok(f.pilot.repeatActive());
  const next=f.requests.at(-1);
  assert.equal(next.text,explore);
  assert.equal(next.history.at(-1).応答,"黄色い車が見えるよ。");
  assert.deepEqual(f.requests.map(r=>r.repeating),[true,false,false,true]);
  assert.deepEqual(f.events.filter(e=>e.event==="判定").map(e=>e.推論レベル),["persistent","high","persistent"]);
  assert.notDeepEqual(next.observation,b.observation);
});

test("反復と割り込み会話は接続中の履歴を共有する。次も元の指令を続け、再接続で履歴を消す",async t=>{
  const question="好きな色は青だよ";
  const f=await setup(t,{
    text:r=>({発話:r.text,操作:"状態確認"}),
    audio:r=>r.history.some(h=>h.発話===question) ? chat("何色だった？","青だよ。") : chat(question,"覚えたよ。"),
  });
  await f.ask("距離を教えて");
  await f.say();
  await f.tick();
  await f.say();
  await f.tick();
  const [first,voice1,step1,voice2,step2]=f.requests;
  assert.deepEqual(first.history,[]);
  assert.deepEqual(voice1.history.map(h=>h.発話),["距離を教えて"]);
  assert.deepEqual(step1.history.map(h=>h.発話),["距離を教えて",question]);
  assert.deepEqual(voice2.history.map(h=>h.発話),["距離を教えて",question,"距離を教えて"]);
  assert.equal(step2.history.at(-1).応答,"青だよ。");
  assert.equal(step2.text,"距離を教えて");
  assert.equal(voice2.incoming.前回の結果,"状態確認の結果");
  assert.deepEqual(f.requests.map(r=>r.repeating),[true,false,true,false,true]);
  assert.ok(first.id && voice1.id && first.id!==voice1.id);
  assert.equal(first.id,step1.id);
  assert.equal(step1.id,step2.id);
  assert.equal(voice1.id,voice2.id);
  assert.equal(f.spoken.at(-1),"青だよ。");
  f.pilot.repeat(false);
  await f.say();
  assert.equal(f.requests.at(-1).history.at(-2).発話,"何色だった？");
  assert.equal(f.requests.at(-1).incoming,undefined);
  assert.equal(f.requests.at(-1).id,voice1.id);
  f.session.abort();
  f.pilot.startConversation(new AbortController().signal);
  await f.say();
  assert.deepEqual(f.requests.at(-1).history,[]);
  assert.ok(![first.id,voice1.id].includes(f.requests.at(-1).id));
  assert.equal(f.pilot.repeatActive(),false);
});

test("反復を止めての音声を優先し、画面操作まで走行を保留する",async t=>{
  let voice={操作:"停止",発話:"反復を止めて。"};
  const f=await setup(t,{audio:()=>voice});
  await f.ask(explore);
  await flush();
  await f.say();
  await f.tick(30000);
  assert.deepEqual(f.operations,["左回転","停止"]);
  assert.equal(f.pilot.repeating(),true);
  assert.equal(f.pilot.repeatActive(),true);
  assert.equal(f.pilot.repeatPurpose(),null);
  voice=right;
  await f.say();
  await f.tick(60000);
  assert.deepEqual(f.operations,["左回転","停止"]);
  assert.equal(f.pilot.repeatActive(),true);
  assert.ok(f.reports.some(text=>text.includes("操縦を保留中")));
  await f.ask(explore);
  assert.deepEqual(f.operations,["左回転","停止","左回転"]);
});

test("会話が重なって二度期限切れになっても、古い操縦を送らず会話後の観測で一手だけ判断する",async t=>{
  const goals=[Promise.withResolvers(),Promise.withResolvers()];
  let seen=0;
  const f=await setup(t,{
    text:r=>goals[seen++]?.promise ?? {発話:r.text,操作:"左回転"},
    audio:()=>chat("何が見える？","壁が見えるよ。"),
  });
  const first=f.ask(explore);
  for(const gate of goals) {
    await f.tick(12001);
    await f.say();
    gate.resolve({発話:explore,操作:"前進"});
    await flush();
    assert.deepEqual(f.operations,[]);
    await f.tick(750);
  }
  await first;
  assert.ok(f.pilot.repeatActive());
  assert.deepEqual(f.operations,["左回転"]);
  assert.equal(f.events.filter(r=>r.event==="反復再観測").length,2);
  assert.equal(new Set(f.requests.map(r=>r.observation.jpeg.toString())).size,5);
});

test("反復中の短音は会話・命令にせず、元の見守りと返答を維持する",async t=>{
  const gate=Promise.withResolvers();
  const f=await setup(t,{text:r=>({操作:"見守り",発話:r.text}),audio:()=>gate.promise});
  await f.ask(cat);
  await f.tick(14900);
  f.begin(10);
  await f.tick(100);
  assert.equal(f.requests.length,1);
  await f.end();
  assert.equal(f.requests.length,2);
  assert.ok(f.requests.every(q=>q.mode==="text"));
  await f.say();
  const question=f.requests.at(-1);
  assert.equal(question.mode,"listen");
  f.begin(11);
  gate.resolve(chat("何色？","黄色だよ。"));
  await flush();
  await f.end();
  assert.equal(question.signal.aborted,false);
  assert.deepEqual(f.operations,[]);
  assert.deepEqual(f.spoken,["黄色だよ。"]);
  assert.deepEqual(f.events.filter(r=>r.event==="短音除外").map(r=>r.音声ms),[400,440]);
  assert.ok(f.pilot.repeatActive());
});

test("判定だけで期限切れになった途中指令を送らず、元の目的を新しい画像で再開する",async t=>{
  const pending=Promise.withResolvers();
  const f=await setup(t,{audio:()=>pending.promise});
  await f.ask(explore);
  await f.say();
  const image=f.requests.at(-1).observation.jpeg;
  await f.tick(14588);
  pending.resolve(right);
  await flush();
  assert.deepEqual(f.operations,["左回転"]);
  assert.ok(f.events.some(e=>e.event==="反復再観測" && e.理由==="応答期限切れ"));
  assert.ok(!f.events.some(e=>e.event==="反復保留"));
  await f.tick();
  assert.deepEqual(f.operations,["左回転","左回転"]);
  assert.equal(f.requests.at(-1).text,explore);
  assert.notDeepEqual(f.requests.at(-1).observation.jpeg,image);
  assert.match(f.requests.at(-1).step.前回の結果,/未送信/);
});

for(const elapsed of [11999,12000]) {
  test(`短音の判定待ちも操縦期限に含める（${elapsed} ms）`,async t=>{
    const gate=Promise.withResolvers();
    const f=await setup(t,{audio:()=>gate.promise});
    await f.say();
    await f.tick(11800);
    f.begin(1);
    gate.resolve(right);
    await flush();
    assert.deepEqual(f.operations,[]);
    await f.tick(elapsed-11800);
    await f.end();
    assert.ok(f.events.some(e=>e.event==="短音除外" && e.音声ms===40));
    assert.deepEqual(f.operations,elapsed<12000 ? ["右回転"] : []);
    if(elapsed===12000) assert.ok(f.events.some(e=>e.event==="操作結果" && e.理由==="応答期限切れ"));
  });
}

test("割り込み指令が短音の確認待ちで未送信のまま期限切れなら、再観測して元の反復を続ける",async t=>{
  const answer=Promise.withResolvers();
  const f=await setup(t,{audio:()=>answer.promise});
  await f.ask(explore);
  await f.say();
  await f.tick(11800);
  f.begin(1);
  answer.resolve(right);
  await flush();
  await f.tick(200);
  await f.end();
  await f.tick();
  assert.deepEqual(f.operations,["左回転","左回転"]);
  assert.equal(f.requests.at(-1).text,explore);
  assert.ok(f.events.some(e=>e.event==="反復再観測" && e.理由==="応答期限切れ"));
});

test("途中指令を送信した後で応答が不明な場合は再送も反復の自動再開もしない",async t=>{
  const pending=Promise.withResolvers();
  const f=await setup(t,{confirmed:op=>op!=="右回転",result:op=>op==="右回転" ? pending.promise : "受理"});
  await f.ask(explore);
  await f.say();
  assert.deepEqual(f.operations,["左回転","右回転"]);
  await f.tick(13000);
  pending.resolve(null);
  await flush();
  await f.tick(20000);
  assert.deepEqual(f.operations,["左回転","右回転"]);
  assert.ok(f.events.some(e=>e.event==="反復保留"));
});

test("反復の役名を呼んだ単発指令は一度だけ実行し、補われた速度と時間は使わない",async t=>{
  const goal="あなたはずんだもん。自由に探索して。";
  let 発話="ねえ、ずんだもん。ちょっと聞いて。右を見てください。";
  const f=await setup(t,{audio:()=>({操作:"右回転",発話,速度:45,操縦秒数:.9})});
  await f.ask(goal);
  await f.tick();
  await f.say();
  assert.deepEqual(f.operations,["左回転","左回転","右回転"]);
  assert.equal(f.requests.at(-1).incoming.指令,goal);
  assert.equal(f.requests.at(-1).incoming.役割,"指定の役");
  const decision=f.events.find(e=>e.入力方法==="音声" && e.操作==="右回転");
  assert.equal(decision.指定速度,undefined);
  assert.equal(decision.操縦秒数,.5);
  await f.tick();
  assert.equal(f.requests.at(-1).text,goal);
  assert.equal(f.operations.at(-1),"左回転");
  await f.ask("あなたはうさぎ。自由に探索して");
  発話="ずんだもん、右を見て。";
  await f.say();
  assert.equal(f.operations.at(-1),"左回転");
  発話="うさぎ、右を見て。";
  await f.say();
  assert.equal(f.operations.at(-1),"右回転");
  const count=f.operations.length;
  f.pilot.repeat(false);
  await f.say();
  assert.equal(f.operations.length,count,"反復を解除した後に前の名前を使わない");
  発話="ねえ、ちょっと聞いて。右を見てください。";
  await f.say();
  assert.equal(f.operations.length,count+1);
  assert.equal(f.operations.at(-1),"右回転");
});

test("反復待機中の音声も一回限り。音声に同じ操作を繰り返させない",async t=>{
  const f=await setup(t);
  await f.say();
  assert.deepEqual(f.requests[0].incoming,{指令:"",前回の結果:""});
  await f.tick(30000);
  assert.deepEqual(f.operations,["右回転"]);
  assert.equal(f.pilot.repeatActive(),false);
});

test("発話判定中の画面停止とチェック解除で遅着した回答を破棄",async t=>{
  let gate;
  const f=await setup(t,{audio:()=>gate.promise});
  for(const cancel of [()=>f.pilot.pauseRepeat("画面操作"),()=>f.pilot.repeat(false),()=>f.session.abort()]) {
    gate=Promise.withResolvers();
    f.pilot.repeat(true);
    await f.say();
    const last=f.requests.at(-1);
    cancel();
    gate.resolve(right);
    await flush();
    assert.ok(last.signal.aborted);
    assert.deepEqual(f.operations,[]);
    assert.deepEqual(f.spoken,[]);
    assert.deepEqual(f.packets,[]);
  }
});

test("音声合成後の同文は一度だけ。途中で異なる操作に書き換えられても動かない",async t=>{
  const results=[tts("教えて","こんにちは！"),chat("教えて","こんにちは。"),
    tts("元気？","元気だよ。"),right,tts("話して","はい。"),tts("話して","もう一度。")];
  const f=await setup(t,{audio:()=>results.shift()});
  await f.say();
  await f.say();
  await f.say();
  assert.deepEqual(f.spoken,["こんにちは！","元気だよ。","はい。"]);
  assert.equal(f.packets.length,3);
  assert.deepEqual(f.operations,[]);
  assert.equal(f.events.filter(r=>r.event==="音声解析終了" && r.理由==="応答なし").length,0);
});

test("反復の会話も一手として続き、途中の見守り後も元の文と新しい画像で判断する",async t=>{
  const goal="周りの様子を教えて";
  const replies=[chat(goal,"箱があるね。"),{操作:"見守り",発話:goal},chat(goal,"明るくなったね。"),{操作:"前進",発話:goal}];
  const f=await setup(t,{text:()=>replies.shift()});
  await f.ask(goal);
  assert.equal(f.pilot.repeatActive(),true);
  await f.tick(15000);
  assert.deepEqual(f.requests[1].step,{探索:false,役割:"会話",前回の結果:"箱があるね。"});
  await f.tick(15000);
  assert.equal(f.requests[2].step.前回の結果,"静かに見守っています。");
  assert.notDeepEqual(f.requests[2].observation.jpeg,f.requests[0].observation.jpeg);
  assert.deepEqual(f.spoken,["箱があるね。","明るくなったね。"]);
  await f.tick(15000);
  assert.equal(f.requests.length,4);
  assert.ok(f.requests.every(r=>r.repeating && r.id===f.requests[0].id && r.text===goal));
  assert.equal(f.pilot.repeatActive(),true);
  assert.equal(f.pilot.repeatPurpose().explore,false);
  assert.deepEqual(f.operations,[]);
});

test("車輪オフの表示はPCに残し、割り込み音声の後も反復の履歴や前回の結果には渡さない",async t=>{
  const goal="好奇心旺盛な活発な猫のように振る舞って。車体も自由に操作して。";
  const f=await setup(t,{
    text:r=>({発話:r.text,操作:"左回転"}),audio:()=>look,
    result:op=>"車輪はオフです。"+op+"の指令を確認しました。",
  });
  await f.ask(goal);
  await f.say();
  await f.tick(750);
  await f.tick(200);
  assert.deepEqual(f.operations,["左回転","右回転","左回転"]);
  assert.deepEqual(f.requests.map(r=>r.autonomous),[true,false,true]);
  assert.equal(f.requests[1].incoming.前回の結果,"左回転の指令を確認しました。");
  assert.match(f.requests[2].step.前回の結果,/右回転の指令を確認しました/);
  assert.equal(f.requests[2].history.at(-1).応答,"右回転の指令を確認しました。");
  assert.ok(f.reports.some(r=>r.includes("車輪はオフ")));
  assert.ok(!JSON.stringify(f.requests).includes("車輪はオフ"));
});

test("猫の役割と自由操縦を二文で依頼でき、挨拶後も探索して停止する",async t=>{
  const goal="好奇心旺盛な猫としてふるまって。車体も自由に操作して。";
  const replies=[chat(goal,"どっちを見ようかな。"),...["右回転","前進","停止"].map(操作=>({操作,発話:goal}))];
  const f=await setup(t,{text:()=>replies.shift()});
  await f.ask(goal);
  assert.deepEqual(f.requests[0].step,{探索:true,役割:"指定の役",前回の結果:""});
  for(const 前回の結果 of ["どっちを見ようかな。","右回転の結果","前進の結果 直近の走行指令（操作と速度）右回転→前進。"]) {
    await f.tick();
    const next=f.requests.at(-1);
    assert.deepEqual(next.step,{探索:true,役割:"指定の役",前回の結果});
    assert.equal(next.text,goal);
    assert.equal(next.id,f.requests[0].id);
    assert.ok(next.repeating);
  }
  assert.ok(f.pilot.repeatActive());
  f.pilot.pauseRepeat("画面操作");
  await f.tick(30000);
  assert.equal(f.requests.length,4);
  assert.deepEqual(f.operations,["右回転","前進","停止"]);
  assert.equal(f.pilot.repeatActive(),false);
});

test("役ごとの行動表を使わず、入力した役と目的を維持して左右別に操縦できる",async t=>{
  const f=await setup(t,{text:r=>({操作:"操縦",発話:r.text,左輪推力:.45,右輪推力:.27,操縦秒数:.6})});
  for(const goal of ["あなたはずんだもん。車体も自由に操作して。",
     "ゆったり泳ぐ魚のように振る舞って。車体も自由に操作して。","好奇心旺盛なうさぎになって自由に動いて",
     "あなたは人です。自由に走って。","自立型ロボットとしてうごいてほしい"]) {
    assert.ok(await f.ask(goal));
    await f.tick();
    const result=f.requests.slice(-2);
    assert.ok(result.every(r=>r.text===goal && r.step.役割==="指定の役" && r.step.探索),goal);
    assert.equal(f.pilot.repeatPurpose()?.input,goal);
    assert.deepEqual(f.operations.slice(-2),["右折","右折"]);
  }
});

test("車体から受け取った走行中の出力変化は対応する次の一手にだけ渡す",async t=>{
  const f=await setup(t,{text:r=>({操作:"左回転",発話:r.text,速度:45,操縦秒数:.7})});
  await f.ask(explore);
  for(const [方向,左輪出力率,右輪出力率] of [["右回転",8,-8],["左回転",-45,45],
    ["左回転",-5,5],["左回転",NaN,3],["停止",0,0]]) f.pilot.observeDrive({方向,左輪出力率,右輪出力率});
  await f.tick();
  assert.match(f.requests.at(-1).step.前回の結果,/左-45%、右45%→左-5%、右5%/);
  await f.tick();
  assert.doesNotMatch(f.requests.at(-1).step.前回の結果,/車体出力率/);
});

test("推力の直接指定は自由探索に限り、有効範囲を外れた操作は送信しない",async t=>{
  const pair={操作:"操縦",左輪推力:.45,右輪推力:-.45,操縦秒数:.6};
  let choice=pair;
  const f=await setup(t,{text:r=>({...choice,発話:r.text}),audio:()=>({...pair,発話:"右見て"})});
  for(const text of ["あなたはずんだもん","右見て","自由に操作しないで","「車体を自由に動かして」と言って"]) {
    await f.ask(text);
    assert.deepEqual(f.operations,[],text);
  }
  for(const invalid of [{左輪推力:1.01},{右輪推力:-2},{左輪推力:0,右輪推力:0},
     {操縦秒数:.49},{操縦秒数:1.01},{操縦秒数:undefined},{速度:45}]) {
    choice={...pair,...invalid};
    await f.ask(explore);
    assert.deepEqual(f.operations,[],JSON.stringify(invalid));
  }
  await f.say();
  assert.deepEqual(f.operations,[]);
});

test("猫の見守りは発見だけ話し、同じ観測と見守りは無言。声をかけたら猫のまま会話する",async t=>{
  const result=["あの光、何だろう？","あの光、何だろう。",null,"黄色い線が伸びているよ。"];
  const f=await setup(t,{
    text:r=>{
      const line=result.shift();
      return line ? chat(r.text,line) : {操作:"見守り",発話:r.text};
    },
    audio:()=>chat("何が見える？","窓の方が明るいよ。"),
  });
  await f.ask(cat);
  await f.tick(14999);
  assert.equal(f.requests.length,1);
  assert.deepEqual(f.requests[0].step,{探索:false,役割:"指定の役",前回の結果:""});
  await f.say();
  assert.deepEqual(f.requests[1].incoming,{指令:cat,役割:"指定の役",前回の結果:"あの光、何だろう？"});
  await f.tick(1);
  await f.tick(15000);
  assert.ok(f.pilot.repeatActive());
  assert.equal(f.requests.length,4);
  assert.equal(f.requests[2].history.at(-1).応答,"窓の方が明るいよ。");
  assert.deepEqual(f.spoken,["あの光、何だろう？","窓の方が明るいよ。"]);
  await f.tick(15000);
  assert.equal(f.requests[4].step.役割,"指定の役");
  assert.equal(f.requests[4].step.探索,false);
  assert.equal(f.spoken.at(-1),"黄色い線が伸びているよ。");
  assert.equal(f.packets.length,3);
  assert.deepEqual(f.operations,[]);
});

test("猫という役割だけでは動かず、明示した探索だけが車体を操作できる",async t=>{
  const f=await setup(t,{text:r=>({発話:r.text,操作:"前進"})});
  for(const text of [cat,"喋れる猫のように振舞って","好奇心旺盛な猫として探索しないで","『猫として探索して』と言って",
      "猫としてふるまって。車体も自由に操作しないで。","猫として「車体も自由に操作して」と言って。",
      "猫としてふるまって。車体も自由に操作して。設定も変えて。"]) {
    await f.ask(text);
    await flush();
    assert.notEqual(f.pilot.repeatPurpose()?.explore,true);
  }
  assert.deepEqual(f.operations,[]);
  assert.equal(f.requests[1].step.探索,false);
  const goal=cat+"として部屋を探索して";
  await f.ask(goal);
  await f.tick(15000);
  assert.deepEqual(f.operations,["前進","前進"]);
  assert.deepEqual(f.requests.at(-1).step,{探索:true,前回の結果:"前進の結果",役割:"指定の役"});
  assert.equal(f.requests.at(-1).text,goal);
  assert.ok(!f.spoken.some(s=>s.includes("前進")));
});

test("距離確認は変化したときだけ再度話す。画面上の結果と測定は毎回更新",async t=>{
  const readings=[37,37,37,42];
  const f=await setup(t,{text:r=>({発話:r.text,操作:"状態確認"}),result:()=>"約"+readings.shift()+"センチです。"});
  await f.ask("今の距離を教えて");
  for(let i=0;i<3;i++) await f.tick();
  assert.deepEqual(f.operations,Array(4).fill("状態確認"));
  assert.equal(f.reports.length,4);
  assert.deepEqual(f.spoken,["約37センチです。","約42センチです。"]);
  assert.equal(f.packets.length,2);
});

test("途中案内の音声を用意している間に別の音声指令が届いたら古い案内は再送しない",async t=>{
  const pending=Promise.withResolvers(),spoken=Promise.withResolvers();
  const f=await setup(t,{
    text:r=>r.speech.受理 ? pending.promise : tts(r.text,"様子を見るね。"),
    speak:s=>s==="様子を見るね。" ? spoken.promise : null,
  });
  const task=f.ask(cat);
  await flush();
  await f.say();
  pending.resolve(chat(cat,"前に何かあるよ。"));
  spoken.resolve();
  await task;
  await flush();
  assert.deepEqual(f.operations,["右回転"]);
  assert.deepEqual(f.spoken,["様子を見るね。","右回転の結果"]);
  assert.equal(f.packets.length,1);
  assert.equal(f.packets[0][52],2);
});
