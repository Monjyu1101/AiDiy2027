"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {voicePilot}=require("../aidiy_piecar/remote/voice-pilot.cjs");

const goal="部屋の中を自由に探索して";
const query={操作:"Codex",種類:"調査",対象:"速度設定",発話:"3つの速度の設定値調べて報告して",呼出ID:"job_01"};
const flush=()=>new Promise(setImmediate);
function assertWaiting(pilot) {
  assert.equal(pilot.repeating(),true,"反復のチェックは維持");
  assert.equal(pilot.repeatActive(),false,"次の指令まで実行しない");
}
const response=call=>Buffer.from(JSON.stringify(call));

// 実際の車輪・OAuth・Codexを使わず、各ターンで渡した観測、指令、結果の順序を照合する。
async function fixture(t,options={}) {
  t.mock.timers.enable({apis:["setTimeout"]});
  const cancel=new AbortController(),requests=[],operations=[],states=[],reports=[],notices=[];
  let frame=0,now=0;
  const context=()=>({
    signal:cancel.signal,
    announce:options.announce,
    observation:{jpeg:Buffer.from("image"+ ++frame),sensors:{距離cm:100-frame}},
    execute:async(op,confirmed,valid,details)=>{
      operations.push(op);
      if(options.execute) return options.execute(op,confirmed,valid,details);
      confirmed();
      return op+"の結果";
    },
  });
  const pilot=voicePilot({
    run:async mode=>mode==="check" ? Buffer.from(options.ready===false?"NG":"READY") :
      response(options.audio ?? {操作:"左回転",発話:"左向いて"}),
    typed:async(mode,input,signal,observation,previous,history,step,_incoming,_speech,scope)=>{
      const text=input.toString();
      requests.push({mode,text,signal,observation,previous,history,step,scope});
      const next=await options.choose?.(requests.length,text);
      return response(typeof next==="object" ? next : {操作:next || "右回転",発話:text});
    },
    clock:()=>now,job:options.job,
    speech:async()=>Buffer.from("test"),decode:()=>Buffer.alloc(1280),
    feedback:async(mode,data)=>{notices.push(data);return Buffer.from("OK");},
    repeatContext:op=>options.context ? options.context(op,context) : context(),
    onRepeat:(...state)=>states.push(state),
    report:data=>reports.push(data.本文),
  });
  t.after(()=>pilot.close());
  assert.equal(pilot.repeat(true),false);
  assert.ok(await pilot.probe());
  pilot.startConversation(cancel.signal);
  const tick=async (ms=750)=>{now+=ms;t.mock.timers.tick(ms);await flush();};
  return {pilot,cancel,requests,operations,states,reports,notices,context,tick,
    ask:text=>pilot.ask(text,cancel.signal,context())};
}

test("停車中の左右測距を過去の記録として一時保持し、走行後や時間経過後には渡さない",async t=>{
  const scan={操作:"測距",呼出ID:"s1",開始角度:-10,終了角度:10,刻み幅:5};
  const result={角度:0,距離:60,測定:[{角度:-10,距離:42},{角度:-5,距離:21},
    {角度:0,距離:60},{角度:5,距離:null},{角度:10,距離:7.3}]};
  const {pilot,ask,tick,requests}=await fixture(t,{
    choose:(n,発話)=>({発話,...[scan,{操作:"停止"},{操作:"左折"},scan,{操作:"状態確認"},{操作:"停止"}][n-1]}),
    execute:(op,confirm)=>{confirm(op==="測距"?result:undefined);return op+"済み";},
  });
  pilot.repeat(true);
  await ask("自由に探索して");
  await tick();
  assert.deepEqual(requests.at(-1).scope.sonar.結果,result);
  await tick(5000);
  assert.equal(requests.at(-1).scope.sonar,undefined);
  assert.match(requests.at(-1).step.前回の結果,/約6秒前.+左5度で21.0cm、右10度で7.3cm/);
  await tick();
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/最短点/);
  await tick();
  await tick(20000);
  assert.equal(requests.length,6);
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/最短点/);
});

test("測距直後の再観測待ちが長いときも、期限切れの測定値を次の一手の結果にしない",async t=>{
  const scan={操作:"測距",呼出ID:"s1",開始角度:0,終了角度:0,刻み幅:1};
  const {pilot,ask,tick,requests}=await fixture(t,{
    choose:(_n,発話)=>({発話,...scan}),
    execute:(_op,confirm)=>{confirm({角度:0,距離:61,測定:[{角度:0,距離:61}]});return "正面は61cmです。";},
  });
  pilot.repeat(true);
  await ask(goal);
  await tick(19999);
  assert.equal(requests.at(-1).scope.sonar.結果.距離,61);
  await tick(20000);
  assert.equal(requests.at(-1).scope.sonar,undefined);
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/61|最短点|回測距/);
  assert.match(requests.at(-1).step.前回の結果,/測距.*期限/);
});

test("停止が続いて測距が古くなれば回数も消し、次の判定に観察の回数を伝える",async t=>{
  const scan={操作:"測距",呼出ID:"s1",開始角度:-5,終了角度:-5,刻み幅:1};
  const {pilot,ask,tick,requests}=await fixture(t,{
    choose:(n,発話)=>({発話,...(n<=2 ? scan : {操作:"停止"})}),
    execute:(op,confirm)=>{confirm(op==="測距"?{角度:0,距離:60,測定:[{角度:-5,距離:50}]}:undefined);return op+"済み";},
  });
  pilot.repeat(true);
  await ask(goal);
  await tick();
  await tick();
  assert.match(requests.at(-1).step.前回の結果,/既に2回測距/);
  await tick(5000);
  await tick(20000);
  const result=requests.at(-1).step.前回の結果;
  assert.doesNotMatch(result,/回測距|最短点/);
  assert.match(result,/停止・観察が2回/);
});

test("距離の有効期間をまたぐ測距と停止の交互選択は手順だけを伝え、移動後には消す",async t=>{
  const scan={操作:"測距",呼出ID:"scan",開始角度:0,終了角度:0,刻み幅:1};
  const {pilot,ask,tick,requests,operations}=await fixture(t,{
    choose:(n,発話)=>({発話,...[scan,{操作:"停止"},scan,{操作:"停止"},{操作:"右回転"},{操作:"状態確認"}][n-1]}),
    execute:(op,confirm)=>{confirm(op==="測距"?{角度:0,距離:55,測定:[{角度:0,距離:55}]}:undefined);return op+"済み";},
  });
  pilot.repeat(true);
  await ask(goal);
  for(const ms of [750,21000,750,21000]) await tick(ms);
  const last=requests.at(-1);
  assert.match(last.step.前回の結果,/直近の4手は測距→停止→測距→停止/);
  assert.doesNotMatch(last.step.前回の結果,/55|最短点|回測距/);
  assert.equal(last.scope.sonar,undefined);
  assert.deepEqual(operations,["測距","停止","測距","停止","右回転"]);
  await tick();
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/直近の4手/);
});

test("停止を挟む測距も同じ位置で集計し、走行の後は古い回数を引き継がない",async t=>{
  const scan={操作:"測距",呼出ID:"s1",開始角度:0,終了角度:0,刻み幅:1};
  const {pilot,ask,tick,requests}=await fixture(t,{
    choose:(n,発話)=>({発話,...[scan,{操作:"停止"},scan,{操作:"前進"},{操作:"停止"}][n-1]}),
    execute:(op,confirm)=>{confirm(op==="測距"?{角度:0,距離:60,測定:[{角度:0,距離:60}]}:undefined);return op+"済み";},
  });
  pilot.repeat(true);
  await ask(goal);
  await tick();
  await tick(5000);
  await tick();
  assert.match(requests.at(-1).step.前回の結果,/停車位置で既に2回測距/);
  await tick();
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/回測距/);
});

test("反復はオフで開始し、待機中は履歴を再実行せず次の指令の結果から一手ずつ続ける",async t=>{
  const {pilot,ask,requests,operations,states,tick}=await fixture(t,{choose:n=>["右回転","左回転","前進","停止"][n-1]});
  assert.ok(!pilot.repeating());
  await ask("右向いて");
  assert.ok(pilot.repeat(true));
  await tick(5000);
  assert.deepEqual(operations,["右回転"]);
  assert.deepEqual(states,[[true,false]]);
  await ask(goal);
  assert.deepEqual(states.at(-1),[true,true]);
  assert.deepEqual(requests[1].step,{探索:true,前回の結果:""});
  await tick(749);
  assert.equal(requests.length,2);
  await tick(1);
  assert.deepEqual(requests[2].step,{探索:true,前回の結果:"左回転の結果"});
  assert.equal(requests[2].history.at(-1).応答,"左回転の結果");
  assert.equal(requests[2].text,goal);
  assert.notDeepEqual(requests[1].observation.jpeg,requests[2].observation.jpeg);
  assert.notEqual(requests[1].observation.sensors.距離cm,requests[2].observation.sensors.距離cm);
  await tick();
  await tick(4999);
  assert.deepEqual(operations,["右回転","左回転","前進","停止"]);
  assert.equal(requests.length,4);
  assert.ok(pilot.repeatActive());
  await tick(1);
  assert.equal(requests.length,5);
  assert.match(requests[4].step.前回の結果,/停止の結果/);
  pilot.pauseRepeat("画面操作");
  assert.deepEqual(states.at(-1).slice(0,2),[true,false]);
  assertWaiting(pilot);
});

test("猫の例文を車輪オフで試す。PCに出力設定を表示し、探索には受理結果と実測だけを渡す",async t=>{
  const goal="好奇心旺盛な活発な猫のように振る舞って。車体も自由に操作して。";
  const result="車輪はオフです。左回転の指令を確認しました。";
  const {pilot,cancel,context,operations,requests,reports,tick}=await fixture(t,{
    choose:()=>"左回転",execute:(_,ok)=>{ok();return result;}
  });
  const initial=context();
  initial.observation.sensors.タイヤ=false;
  pilot.repeat(true);
  assert.ok(await pilot.ask(goal,cancel.signal,initial));
  assert.equal(initial.observation.sensors.タイヤ,false);
  assert.equal(requests[0].observation.sensors.タイヤ,undefined);
  assert.equal(requests[0].observation.sensors.距離cm,99);
  assert.equal(reports.at(-1),result);
  await tick();
  assert.equal(requests[1].step.前回の結果,"左回転の指令を確認しました。");
  assert.equal(requests[1].history.at(-1).応答,requests[1].step.前回の結果);
  assert.deepEqual(operations,["左回転","左回転"]);
  pilot.repeat(false);
  await tick(15000);
  assert.equal(requests.length,2);
});

test("探索で自分から停止した後にも一言話せる。人の停止後は次の判断も発声もない",async t=>{
  const spoken=[],note="こっち側は思ったより近いね。";
  const {pilot,ask,operations,tick,requests}=await fixture(t,{
    choose:(_n,text)=>({操作:"停止",発話:text,ひとこと:note}),
    announce:text=>{assert.equal(operations.at(-1),"停止");spoken.push(text);},
  });
  pilot.repeat(true);
  await ask("あなたはうさぎ。車体も自由に操作して。");
  await tick(5000);
  assert.deepEqual(spoken,[note]);
  assert.deepEqual(operations,["停止","停止"]);
  assert.ok(pilot.repeatActive());
  pilot.pauseRepeat("画面操作");
  await tick(30000);
  assert.equal(requests.length,2);
  assert.deepEqual(spoken,[note]);
});

test("おしゃべりな猫のひとことは操縦が受理された後にだけ話す。同じ感想を連呼せず履歴と指令を分ける",async t=>{
  const prompt="好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。";
  const said=[],note="左の青いの、なんだろう？";
  const {pilot,ask,requests,reports,operations,tick}=await fixture(t,{
    choose:n=>({操作:["左回転","前進","右回転","停止"][n-1],発話:prompt,
      ひとこと:n===2 ? note.replace("？","。") : n===3 ? "https://example.org" : note}),
    execute:(op,ok)=>{ok();return "車輪はオフです。"+op+"の指令を確認しました。";},
    announce:(line,kind,signal)=>{said.push([line,kind,signal?.aborted]);return true;},
  });
  pilot.repeat(true);
  await ask(prompt);
  assert.equal(requests[0].step.探索,true);
  assert.ok(reports[0].includes(note));
  assert.deepEqual(said,[[note,"通知",false]]);
  await tick();
  assert.equal(requests[1].text,prompt);
  assert.equal(requests[1].step.前回の結果,"左回転の指令を確認しました。");
  assert.equal(requests[1].history[0].応答,"左回転の指令を確認しました。　"+note);
  await tick();
  assert.equal(said.length,1);
  await tick();
  assert.deepEqual(operations,["左回転","前進","右回転","停止"]);
  assert.equal(said.filter(([s])=>s===note).length,1);
  assert.ok(pilot.repeatActive());
});

test("役を指定した探索でひとことが長く空いたことを伝え、話す時期と内容はAIに任せる",async t=>{
  const spoken=[];
  const {pilot,ask,tick,requests}=await fixture(t,{
    choose:(n,発話)=>({操作:"停止",発話,ひとこと:n===8 ? "この先の景色も気になるな。" : ""}),
    announce:line=>{spoken.push(line);return true;},
  });
  pilot.repeat(true);
  await ask("あなたはずんだもん。自由に探索して");
  for(let i=0;i<6;i++) await tick(5000);
  assert.equal(spoken.length,0);
  assert.doesNotMatch(requests[5].step.前回の結果,/ひとこと/);
  assert.match(requests[6].step.前回の結果,/ひとことを添えずに6手/);
  await tick(5000);
  assert.deepEqual(spoken,["この先の景色も気になるな。"]);
  await tick(5000);
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/ひとこと/);
  await ask(goal);
  const accepted=spoken.length;  // 役を指定しないと、初回は操作結果の案内もある。
  for(let i=0;i<7;i++) await tick(5000);
  assert.doesNotMatch(requests.at(-1).step.前回の結果,/ひとこと/);
  assert.equal(spoken.length,accepted);
  assert.equal(spoken.filter(line=>line==="この先の景色も気になるな。").length,1);
});

test("おしゃべりな猫でも車体未確認なら感想を発声しない",async t=>{
  const said=[];
  const {pilot,ask,tick}=await fixture(t,{
    choose:(_,text)=>({操作:"左回転",発話:text,ひとこと:"窓が明るいね。"}),
    execute:()=>"保護停止しました。",announce:line=>said.push(line),
  });
  pilot.repeat(true);
  await ask("好奇心旺盛な活発な猫のように振る舞って。車体も自由に操作して。");
  await tick();
  assert.deepEqual(said,["保護停止しました。"]);
  assert.ok(pilot.repeatActive());
  assert.equal(pilot.repeatPurpose(),null);
});

test("役の種類と探索の許可を分ける。左右の測距を次の一手だけに渡し、速度を毎回選び直す",async t=>{
  const seen=[];
  const result={角度:0,距離:72,測定:[{角度:-5,距離:49},{角度:0,距離:70},{角度:5,距離:null}]};
  const {pilot,ask,tick,operations,requests}=await fixture(t,{
    choose:(_n,text)=>({発話:text,...[
      {操作:"測距",呼出ID:"s1",開始角度:-5,終了角度:5,刻み幅:5},
      {操作:"前進",速度:45},{操作:"右回転",速度:7},{操作:"停止"},
    ][operations.length%4]}),
    execute:(op,confirmed,valid,options)=>{
      assert.ok(valid());
      seen.push(options);
      confirmed(op==="測距"?result:undefined);
      return op+"を確認しました。";
    },
  });
  pilot.repeat(true);
  for(const role of ["元気でおしゃべりな犬","おとなしい馬","慎重なウサギ"]) {
    await ask(role+"のように振る舞って。車体も自由に操作して。");
    assert.deepEqual(requests.at(-1).step,{探索:true,役割:"指定の役",前回の結果:""});
    assert.equal(requests.at(-1).scope.sonar,undefined);
    assert.equal(seen.at(-1).刻み幅,5);
    await tick();
    assert.equal(requests.at(-1).scope.sonar.呼出ID,"s1");
    assert.deepEqual(requests.at(-1).scope.sonar.結果,result);
    assert.equal(seen.at(-1).速度,45);
    await tick();
    assert.equal(requests.at(-1).scope.sonar,undefined);
    assert.match(requests.at(-1).step.前回の結果,/指定速度45/);
    assert.equal(seen.at(-1).速度,7);
    await tick();
    assert.ok(pilot.repeatActive());
  }
  const before=operations.length;
  for(const text of ["馬になって","犬として話して","鳥のように振る舞って。車体を操作しないで。",
      "動かないで犬のように振る舞って。車体も自由に操作して。","「自由に走って」と言って"]) {
    await ask(text);
    await tick();
    assert.equal(operations.length,before);
  }
});

test("自由探索の時間切れが続いても未送信の操作を捨て、間隔を延ばして再観測する",async t=>{
  const slow=Promise.withResolvers(),slow2=Promise.withResolvers(),slow3=Promise.withResolvers();
  const {pilot,ask,tick,operations,requests}=await fixture(t,{
    choose:n=>[slow.promise,"前進",slow2.promise,slow3.promise][n-1],
  });
  pilot.repeat(true);
  const initial=ask(goal);
  await tick(12001);
  slow.resolve("右回転");
  await initial;
  assert.ok(pilot.repeatActive());
  assert.deepEqual(operations,[]);
  await tick();
  assert.deepEqual(operations,["前進"]);
  assert.match(requests[1].step.前回の結果,/未送信/);
  assert.notDeepEqual(requests[1].observation.jpeg,requests[0].observation.jpeg);
  await tick();
  await tick(12000);
  slow2.resolve("右回転");
  await tick(0);
  await tick();
  await tick(12000);
  slow3.resolve("左回転");
  await tick(0);
  await tick(2999);
  assert.ok(pilot.repeatActive());
  assert.deepEqual(operations,["前進"]);
  assert.equal(requests.length,4);
  await tick(1);
  assert.equal(requests.length,5);
  assert.deepEqual(operations,["前進","右回転"]);
});

test("再観測を待つ間に停止したら次の判定も走行も行わない",async t=>{
  const slow=Promise.withResolvers();
  const {pilot,ask,tick,operations,requests}=await fixture(t,{choose:()=>slow.promise});
  pilot.repeat(true);
  const initial=ask(goal);
  await tick(12500);
  slow.resolve("前進");
  await initial;
  assert.ok(pilot.repeatActive());
  pilot.pauseRepeat("停止操作");
  await tick(10000);
  assertWaiting(pilot);
  assert.deepEqual(operations,[]);
  assert.equal(requests.length,1);
});

test("距離確認の反復は毎回元の質問と最新の観測を使い、合図が混ざった判定を実行しない",async t=>{
  const question="前方の距離を教えて";
  const results=[37,37,42].map(cm=>"前方の距離は約"+cm+"センチです。");
  let readings=0;
  const {pilot,ask,operations,requests,reports,tick}=await fixture(t,{
    choose:n=>({操作:"状態確認",発話:n===4 ? question+"続けて" : question}),
    execute:(_op,confirmed)=>{confirmed();return results[readings++];},
  });
  pilot.repeat(true);
  await ask(question);
  for(let i=1;i<=3;i++) {
    await tick();
    assert.equal(requests[i].text,question);
    assert.equal(requests[i].history.length,i);
    assert.equal(requests[i].observation.sensors.距離cm,99-i);
    assert.equal(requests[i].history.at(-1).応答,results[i-1]);
    assert.deepEqual(requests[i].step,{探索:false,前回の結果:results[i-1]});
  }
  assertWaiting(pilot);
  await tick(5000);
  assert.equal(requests.length,4);
  assert.deepEqual(operations,["状態確認","状態確認","状態確認"]);
  assert.deepEqual(reports.slice(0,3),results);
  assert.match(reports.at(-1),/元の指令と一致しない/);
});

test("途中でオンにすると実行中の指令に結び付き、結果が届くまで次を出さず、解除後に遅着した応答も使わない",async t=>{
  const pending=[];
  const {pilot,ask,requests,operations,tick}=await fixture(t,{choose:()=>new Promise(resolve=>pending.push(resolve))});
  const first=ask("右向いて");
  pilot.repeat(true);
  await tick(8000);
  assert.equal(requests.length,1);
  pending.shift()("右回転");
  assert.equal(await first,true);
  await tick();
  await tick(3000);
  assert.equal(requests.length,2);
  assert.deepEqual(requests[1].step,{探索:false,前回の結果:"右回転の結果"});
  pilot.repeat(false);
  assert.ok(requests[1].signal.aborted);
  pilot.repeat(true);
  pending.shift()("右回転");
  await flush();
  await tick();
  assert.deepEqual(operations,["右回転"]);
  assert.equal(requests.length,2);
  assert.equal(pilot.repeating(),true);
});

test("単発の判定中に反復を入れてすぐ外したときも、進行中の判定をその場で中止する",async t=>{
  const initial=Promise.withResolvers();
  const {pilot,ask,requests,operations}=await fixture(t,{choose:()=>initial.promise});
  const first=ask("左向いて");
  await flush();
  pilot.repeat(true);
  assert.equal(requests[0].signal.aborted,false);
  pilot.repeat(false);
  assert.equal(requests[0].signal.aborted,true);
  initial.resolve("左回転");
  assert.equal(await first,false);
  assert.deepEqual(operations,[]);
});

test("実行中に共有ログインを確認できなくなったときは、認証が戻っても画面の操作を待つ",async t=>{
  const options={};
  const {pilot,ask,tick,operations,states}=await fixture(t,options);
  pilot.repeat(true);
  await ask(goal);
  await tick(61000);
  options.ready=false;
  assert.equal(await pilot.probe(),false);
  assert.deepEqual(states.at(-1),[true,true,"操縦保留"]);
  const count=operations.length;
  await tick(11000);
  options.ready=true;
  assert.ok(await pilot.probe());
  await tick(60000);
  assert.equal(operations.length,count);
  assert.equal(pilot.repeatPurpose(),null);
  assert.ok(await ask(goal));
  assert.equal(operations.length,count+1);
});

test("探索中に設定変更の音声が来たら元の目的を保留し、依頼の完了だけで動き出さない",async t=>{
  const calls=[];
  const {pilot,ask,tick,operations,states,cancel,context}=await fixture(t,{
    audio:{...query,種類:"変更",発話:"低速を15に変更して"},
    job:async call=>{calls.push(call.種類);return {状態:"完了",報告:"確認用の応答です。"};},
  });
  pilot.repeat(true);
  await ask(goal);
  await pilot.reply(Buffer.from("wav"),cancel.signal,()=>{},context().execute,context().observation);
  await tick(60000);
  assert.deepEqual(calls,["変更"]);
  assert.deepEqual(operations,["右回転"]);
  assert.deepEqual(states.at(-1),[true,true,"操縦保留"]);
  assert.equal(pilot.repeatPurpose(),null);
});

test("探索への書換え・否定・引用や別の操作への変更を拒否",async t=>{
  const opts={};
  const {pilot,ask,operations,tick}=await fixture(t,opts);
  for(const text of ["探索しないで","『部屋を探索して』と言って","部屋を探索して。設定も変更して"]) {
    pilot.repeat(true);
    await ask(text);
    assertWaiting(pilot);
  }
  opts.choose=()=>({操作:"前進",発話:"前進して"});
  pilot.repeat(true);
  await ask(goal);
  opts.choose=()=>({...query,発話:goal});
  pilot.repeat(true);
  await ask(goal);
  assert.deepEqual(operations,[]);
  opts.choose=()=>"右回転";
  pilot.repeat(false);
  await ask(goal);
  assert.deepEqual(operations,[]);
  pilot.repeat(true);
  await ask("右向いて");
  opts.choose=()=>"前進";
  await tick();
  assert.deepEqual(operations,["右回転"]);
  assertWaiting(pilot);
});

test("未確認の車体応答は保留し、観測待ちや応答期限超過では走行せず目的を保つ",async t=>{
  const opts={execute:()=>"車体の操作を確認できません。"};
  const {pilot,ask,requests,operations,tick}=await fixture(t,opts);
  pilot.repeat(true);
  await ask(goal);
  await tick();
  assert.equal(requests.length,1);
  assert.ok(pilot.repeatActive());
  assert.equal(pilot.repeatPurpose(),null);
  delete opts.execute;
  opts.context=()=>({wait:true});
  pilot.repeat(true);
  await ask(goal);
  await tick(750); // 最初に停止・観測を確認した時点から12秒を計る。
  await tick(11800);
  assert.equal(pilot.repeatActive(),true);
  await tick(200);
  assert.equal(requests.length,2);
  assert.ok(pilot.repeatActive());
  pilot.repeat(true);
  await ask(goal);
  await tick();
  opts.context=()=>null;
  await tick(200);
  assert.ok(pilot.repeatActive());
  assert.equal(operations.length,3);
  let done;
  opts.choose=()=>new Promise(resolve=>done=resolve);
  pilot.repeat(true);
  const late=ask(goal);
  await tick(12000);
  done("前進");
  await late;
  await tick();
  assert.ok(pilot.repeatActive());
  assert.equal(operations.length,3);
});

test("Codexの受付は完了ではない。最後の実行中の依頼が完了した後だけ続け、確認待ち・失敗では止める",async t=>{
  const end=[];
  const opts={choose:()=>query,job:()=>new Promise(resolve=>end.push(resolve))};
  const {pilot,ask,requests,notices,tick}=await fixture(t,opts);
  await ask(query.発話);
  pilot.repeat(true);
  await tick(5000);
  assert.equal(requests.length,1);
  end.shift()({状態:"完了",報告:"10%、40%、80%です。"});
  await flush();
  assert.equal(notices[0].状態,"完了");
  await tick();
  assert.equal(requests[1].text,query.発話);
  assert.deepEqual(requests[1].step,{探索:false,前回の結果:"10%、40%、80%です。"});
  assert.equal(requests[1].history.at(-1).状態,"完了");
  end.shift()({状態:"確認待ち",報告:"確認してください。"});
  await flush();
  await tick(5000);
  assert.equal(requests.length,2);
  assertWaiting(pilot);
  pilot.repeat(true);
  await ask(query.発話);
  end.shift()({状態:"失敗",報告:"失敗しました。"});
  await flush();
  await tick(5000);
  assert.equal(requests.length,3);
  assertWaiting(pilot);
});

test("Codexと直接指示が並行している場合は、オンにした時点で最後に開始した一件だけを続ける",async t=>{
  let finishJob,resolveStep;
  const {pilot,ask,tick,requests,operations,notices}=await fixture(t,{
    choose:n=>n===1 ? query : n===2 ? new Promise(resolve=>resolveStep=resolve) : "前進",
    job:()=>new Promise(resolve=>finishJob=resolve),
  });
  await ask(query.発話);
  const latest=ask(goal);
  pilot.repeat(true);
  finishJob({状態:"完了",報告:"10%、40%、80%です。"});
  await flush();
  await tick();
  assert.equal(notices.length,1);
  assert.equal(requests.length,2);
  resolveStep("左回転");
  await latest;
  await tick();
  assert.equal(requests.length,3);
  assert.equal(requests[2].text,goal);
  assert.deepEqual(requests[2].step,{探索:true,前回の結果:"左回転の結果"});
  assert.deepEqual(operations,["左回転","前進"]);
});

test("探索の判定失敗時は理由を表示し、前の操作を再送せずに観測を取り直す",async t=>{
  const {pilot,ask,tick,reports,operations,requests}=await fixture(t,{
    choose:n=>{if(n===1) return "前進";throw Error("offline");},
  });
  pilot.repeat(true);
  await ask(goal);
  await tick();
  await tick(60000);
  assert.ok(pilot.repeatActive());
  assert.deepEqual(operations,["前進"]);
  assert.equal(requests.length,3);
  assert.match(reports.at(-1),/次の観測/);
});

test("新しいテキストに反復を切り替え、再接続ではチェックだけを残す",async t=>{
  const {pilot,ask,requests,cancel,tick}=await fixture(t);
  pilot.repeat(true);
  await ask(goal);
  await ask("右向いて");
  await tick();
  assert.equal(pilot.repeating(),true);
  assert.equal(pilot.repeatActive(),true);
  assert.deepEqual(requests.map(r=>r.text),[goal,"右向いて","右向いて"]);
  cancel.abort();
  pilot.startConversation(new AbortController().signal);
  await tick(2000);
  assertWaiting(pilot);
  assert.equal(requests.length,3);
});
