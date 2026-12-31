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
    observation:{jpeg:Buffer.from("image"+ ++frame),sensors:{距離cm:100-frame}},
    execute:async(op,confirmed)=>{
      operations.push(op);
      if(options.execute) return options.execute(op,confirmed);
      confirmed();
      return op+"の結果";
    },
  });
  const pilot=voicePilot({
    run:async mode=>mode==="check" ? Buffer.from("READY") : response({操作:"左回転",発話:"左向いて"}),
    typed:async(mode,input,signal,observation,previous,history,step)=>{
      const text=input.toString();
      requests.push({mode,text,signal,observation,previous,history,step});
      const next=await options.choose?.(requests.length,text);
      return response(typeof next==="object" ? next : {操作:next || "右回転",発話:text});
    },
    clock:()=>now,job:options.job,
    feedback:async(mode,data)=>{notices.push(data);return Buffer.from("OK");},
    repeatContext:op=>options.context ? options.context(op,context) : context(),
    onRepeat:(on,active)=>states.push([on,active]),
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
  await tick(10000);
  assert.deepEqual(operations,["右回転","左回転","前進","停止"]);
  assert.equal(requests.length,4);
  assert.deepEqual(states.at(-1),[true,false]);
  assertWaiting(pilot);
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

test("未確認の車体応答、観測喪失、応答期限超過は打ち切り。停止待機中は同じ結果を重複送信しない",async t=>{
  const opts={execute:()=>"車体の操作を確認できません。"};
  const {pilot,ask,requests,operations,tick}=await fixture(t,opts);
  pilot.repeat(true);
  await ask(goal);
  await tick();
  assert.equal(requests.length,1);
  assertWaiting(pilot);
  delete opts.execute;
  opts.context=()=>({wait:true});
  pilot.repeat(true);
  await ask(goal);
  await tick(12000);
  assert.equal(requests.length,2);
  assertWaiting(pilot);
  pilot.repeat(true);
  await ask(goal);
  await tick();
  opts.context=()=>null;
  await tick(200);
  assertWaiting(pilot);
  assert.equal(operations.length,3);
  let done;
  opts.choose=()=>new Promise(resolve=>done=resolve);
  pilot.repeat(true);
  const late=ask(goal);
  await tick(12000);
  done("前進");
  await late;
  await tick();
  assertWaiting(pilot);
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

test("探索の判定失敗は理由を表示して終了し、同じ指令を送り直さない",async t=>{
  const {pilot,ask,tick,reports,operations,requests}=await fixture(t,{
    choose:n=>{if(n===1) return "前進";throw Error("offline");},
  });
  pilot.repeat(true);
  await ask(goal);
  await tick();
  await tick(60000);
  assertWaiting(pilot);
  assert.deepEqual(operations,["前進"]);
  assert.equal(requests.length,2);
  assert.match(reports.at(-1),/反復を終了/);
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
