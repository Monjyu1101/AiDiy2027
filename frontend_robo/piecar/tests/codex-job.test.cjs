"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {promptFor,speedChange,runJob,applyCandidate,allowRequest}=require("../aidiy_piecar/remote/codex-job.cjs");
const {voicePilot}=require("../aidiy_piecar/remote/voice-pilot.cjs");
const {readMotorPower}=require("../../desktop/piecar-speed.cjs");
const signal=()=>new AbortController().signal;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const observation={jpeg:Buffer.from([255,216,255,217]),sensors:{距離cm:42,ライン:[0,0,0,0,0]}};
const query={操作:"Codex",呼出ID:"call_a",種類:"調査",対象:"速度設定",発話:"3つの速度の設定値調べて報告して"};
const update={...query,種類:"変更",発話:"最高スピードを5%アップの調整して"};
const values={低速:30,中速:60,高速:90};

async function temp(t) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"piecar-codex-test-"));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  return dir;
}

test("機器の送信元、依頼、センサーと画像の有無を音声とテキストで共通に渡す",()=>{
  for(const 入力方法 of ["音声","テキスト"]) {
    const text=promptFor({...query,入力方法,observation},{設定値:values});
    assert.match(text,/aidiy_robo\/apdiy_piecar からの指令/);
    const body=JSON.parse(text.split("\n").at(-1));
    assert.equal(body.入力方法,入力方法);
    assert.equal(body.依頼本文,query.発話);
    assert.deepEqual(body.センサー,observation.sensors);
    assert.deepEqual(body.資料.設定値,values);
    assert.equal(body.車載画像,"同時点の1枚を添付");
    assert.doesNotMatch(text,/call_a|access_token|base64/);
  }
  assert.equal(allowRequest({...query,対象:"../../settings"}),false);
  assert.equal(allowRequest({...update,発話:"高速を5%上げないでください？"}),false);
});

test("速度の調査では新規作成も変更もせず、明示した設定だけを検算して次回接続で読む",async t=>{
  const dir=await temp(t);
  const file=path.join(dir,"piecar_speed.json");
  const inspect=async(_,context)=>{
    assert.deepEqual(context.設定値,values);
    return values;
  };
  const initial=await runJob(query,{dir,invoke:async(_,context)=>context.設定値});
  assert.equal(initial.報告,"低速10%、中速40%、高速80%です。");
  assert.deepEqual(await fs.readdir(dir),[]);
  const raw=JSON.stringify({...values,備考:"既存項目"});
  await fs.writeFile(file,raw);
  await runJob(query,{dir,invoke:inspect});
  assert.equal(await fs.readFile(file,"utf8"),raw);
  assert.equal((await runJob(update,{dir,invoke:async()=>({...values,低速:35,高速:95})})).状態,"見送り");
  assert.equal(await fs.readFile(file,"utf8"),raw);
  const result=await runJob(update,{dir,invoke:async()=>({...values,高速:95})});
  assert.equal(result.状態,"完了");
  assert.match(result.報告,/90%から95%/);
  assert.deepEqual(await readMotorPower(dir),["30","60","95"]);
  assert.deepEqual(JSON.parse(await fs.readFile(file,"utf8")),{...values,高速:95,備考:"既存項目"});
});

test("相対率とポイントを区別し、否定、範囲外、複数の変更、曖昧な変更を適用しない",()=>{
  const plan=s=>speedChange(s,[30,60,90])?.updated;
  assert.deepEqual(plan("中速を５％アップして"),[30,63,90]);
  assert.deepEqual(plan("低速を5ポイント下げて"),[25,60,90]);
  assert.deepEqual(plan("高速を85%に設定して"),[30,60,85]);
  assert.deepEqual(plan("高速を95%に上げて"),[30,60,95]);
  assert.deepEqual(plan("低速を25%に下げて"),[25,60,90]);
  for(const s of ["最高速度を50%アップ","低速を65%に変更して","中速を5%上げないで",
    "低速を-5%に設定して","低速を10%に上げて","高速を95%に下げて",
    "高速を5%アップしたら？","高速を5%アップと中速を5%ダウン","速くして","低速を0にして","高速を10%上げる場合"])
    assert.equal(plan(s),undefined,s);
});

test("設定の同時編集と中断を尊重し、新しい設定を上書きしない",async t=>{
  const dir=await temp(t), file=path.join(dir,"piecar_speed.json");
  await fs.writeFile(file,JSON.stringify(values));
  const changed=JSON.stringify({...values,中速:58});
  const result=await runJob(update,{dir,invoke:async()=>{
    await fs.writeFile(file,changed);
    return {...values,高速:95};
  }});
  assert.equal(result.状態,"見送り");
  const cancel=new AbortController();
  await assert.rejects(runJob(update,{dir,signal:cancel.signal,invoke:async()=>{
    cancel.abort();
    return {...values,中速:58,高速:95};
  }}));
  assert.equal(await fs.readFile(file,"utf8"),changed);
});

test("音声から次のテキストへ接続中の会話と照合した値を渡し、過去の録音や推測値は渡さない",async t=>{
  const base=await temp(t),file=path.join(base,"機器","マイク.py");
  await fs.mkdir(path.dirname(file));
  const source='def マイク():\n    return {"送信継続時間": 2000, "音量しきい値": 2500}\n';
  await fs.writeFile(file,source);
  const result=await runJob({...query,対象:"マイク",発話:"マイクの送信継続時間は？"},{
    base,invoke:async()=>({報告:"推測では999秒です。",設定項目:"送信継続時間"})});
  assert.equal(result.報告,"マイクの送信継続時間は2000ミリ秒です。");
  const calls=[],messages=[],facts=[];
  const run=async(mode,input,_,obs,memory)=>{
    if(mode==="check") return Buffer.from("READY");
    if(mode==="speak") return Buffer.from("speech");
    facts.push(memory);
    return Buffer.from(JSON.stringify(mode==="listen" ? {...query,対象:"マイク",発話:"マイクの送信継続時間は？"} :
      {...update,対象:"マイク",発話:input.toString(),previous:{設定値:999}}));
  };
  const api=voicePilot({run,speech:run,typed:run,decode:()=>Buffer.alloc(1280),feedback:async()=>Buffer.from("OK"),
    job:async call=>{calls.push(call);return calls.length===1?result:{状態:"確認待ち",報告:"変更案を確認してください。"};}});
  t.after(()=>api.close());
  assert.ok(await api.probe());
  api.startConversation(signal());
  await api.reply(Buffer.from("音声"),signal(),()=>{},null,observation,s=>messages.push(s));
  await tick();
  assert.equal(messages.at(-1),result.報告);
  assert.ok(await api.ask("それを1秒にして",signal()));
  await tick();
  const expected={対象:"マイク",種類:"調査",設定項目:"送信継続時間",設定値:2000};
  assert.deepEqual(facts,[undefined,expected]);
  assert.deepEqual(calls[1].previous,expected);
  const body=JSON.parse(promptFor(calls[1],{}).split("\n").at(-1));
  assert.deepEqual(body.直近の結果,expected);
  assert.equal(body.依頼本文,"それを1秒にして");
  assert.equal(body.センサー,null);
  assert.equal(body.会話履歴[0].発話,"マイクの送信継続時間は？");
  assert.equal(body.会話履歴[1].報告,result.報告);
  assert.doesNotMatch(JSON.stringify(body),/999|jpeg/);
  await fs.writeFile(file,source.replace("2000","1500"));
  let invoked=false;
  const stale=await runJob(calls[1],{base,invoke:async()=>{invoked=true;}});
  assert.equal(stale.状態,"見送り");
  assert.equal(invoked,false);
  const refresh=await runJob({...calls[1],種類:"調査"},{base,invoke:async()=>({設定項目:"送信継続時間"})});
  assert.equal(refresh.設定値,1500);
});

test("機器の改造は指定ファイルの差分だけを構文検査し、保存時に元の内容と照合する",async t=>{
  const base=await temp(t);
  await fs.mkdir(path.join(base,"機器"));
  const file=path.join(base,"機器","マイク.py");
  const before='def マイク(命令, 引数, 観測):\r\n    return {"送信継続時間": 2000}\r\n';
  await fs.writeFile(file,before);
  const patch={...update,対象:"マイク",発話:"マイクの送信継続時間を1秒にして"};
  const edit=async to=>runJob(patch,{base,invoke:async()=>({変更前:"2000",変更後:to})});
  await assert.rejects(edit(":invalid"));
  const result=await edit("1000");
  assert.equal(result.状態,"確認待ち");
  assert.equal(await fs.readFile(file,"utf8"),before);
  await fs.writeFile(file,before+"# 既存変更\n");
  await assert.rejects(applyCandidate(result.候補,base));
  assert.match(await fs.readFile(file,"utf8"),/既存変更/);
  const newer=await edit("1000");
  await applyCandidate(newer.候補,base);
  assert.equal(await fs.readFile(file,"utf8"),before.replace("2000","1000")+"# 既存変更\n");
  await assert.rejects(applyCandidate({...newer.候補,対象:"../マイク"},base));
});

test("Codexを呼ぶかはOAuthの関数で選ぶ。両入力とも受付後は操作を解放し、同じIDで一度だけ完了通知",async()=>{
  for(const method of ["テキスト","音声"]) {
    const reports=[],calls=[],spoken=[],messages=[],operated=[],notifications=[],histories=[];
    let complete,choice=query,now=1,lastMemory;
    const run=async(mode,data,s,obs,memory,history)=>{
      if(mode==="check") return Buffer.from("READY");
      if(mode==="speak"){spoken.push(data.toString());return Buffer.from("speech");}
      assert.ok(["listen","text"].includes(mode));
      lastMemory=memory;
      histories.push(history);
      return Buffer.from(JSON.stringify(choice));
    };
    const api=voicePilot({run,speech:run,typed:run,clock:()=>now,decode:()=>Buffer.alloc(1280),report:r=>reports.push(r),
      job:call=>{calls.push(call);return new Promise(r=>complete=r);},
      feedback:async(mode,body)=>{assert.equal(mode,"notify");notifications.push(body);return Buffer.from("OK");}});
    const execute=async op=>{operated.push(op);return "停止しました。";};
    const announce=s=>messages.push(s);
    await api.probe();
    const connected=new AbortController();
    api.startConversation(connected.signal);
    if(method==="テキスト") assert.ok(await api.ask(query.発話,signal(),{execute,observation,announce}));
    else await api.reply(Buffer.from("wav"),signal(),()=>{},execute,observation,announce);
    assert.equal(calls.length,1);
    assert.equal(calls[0].入力方法,method);
    assert.equal(calls[0].observation,observation);
    assert.deepEqual(calls[0].history,[]);
    assert.match(reports.at(-1).本文,/処理開始/);
    assert.equal(reports.at(-1).処理中,true);
    choice={操作:"停止",発話:"止まって"};
    assert.ok(await api.ask(choice.発話,signal(),{execute,observation,announce}));
    assert.deepEqual(operated,["停止"]);
    assert.deepEqual(histories[1],[{番号:1,発話:query.発話,応答:reports[0].本文}]);
    assert.equal(notifications.length,0);
    complete({状態:"完了",報告:"低速30%、中速60%、高速90%です。"});
    await tick();
    assert.equal(notifications.length,1);
    assert.equal(notifications[0].呼出ID,query.呼出ID);
    assert.equal("observation" in notifications[0],false);
    assert.deepEqual(notifications[0].会話履歴.map(e=>e.番号),[1,2,1]);
    assert.equal(notifications[0].会話履歴.at(-1).状態,"完了");
    assert.match(messages.at(-1),/高速90%/);
    assert.equal(reports.at(-1).処理中,false);
    await api.ask(choice.発話,signal(),{execute,observation});
    assert.equal(lastMemory.対象,"速度設定");
    assert.deepEqual(histories.at(-1),notifications[0].会話履歴);
    now+=301000;
    await api.ask(choice.発話,signal(),{execute,observation});
    assert.equal(lastMemory.対象,"速度設定");
    assert.equal(histories.at(-1).length,4);
    connected.abort();
    await api.ask(choice.発話,signal(),{execute,observation});
    assert.equal(lastMemory,undefined);
    assert.equal(histories.at(-1),undefined);
    assert.equal(calls.length,1);
    api.close();
  }
});

test("未接続の入力、前回の会話、切断後の完了を次の接続に混ぜず、OAuthとCodexには同じ履歴を渡す",async t=>{
  let complete,choice,notified;
  const sent=[],calls=[];
  const run=async(mode,input,_,obs,previous,history)=>{
    if(mode==="check") return Buffer.from("READY");
    if(mode==="speak") return Buffer.from("mp3");
    sent.push({previous,history});
    return Buffer.from(JSON.stringify(choice));
  };
  const api=voicePilot({run,speech:run,typed:run,decode:()=>Buffer.alloc(1280),
    job:call=>{calls.push(call);return new Promise(r=>complete=r);},
    feedback:async(_,data)=>{notified=data;return Buffer.from("OK");}});
  t.after(()=>api.close());
  await api.probe();
  choice={操作:"対象外",発話:"接続前のテキスト"};
  await api.ask(choice.発話,signal());
  assert.equal(sent.at(-1).history,undefined);
  const first=new AbortController();
  api.startConversation(first.signal);
  choice={操作:"対象外",発話:"マイクが反応しすぎるね"};
  await api.reply(Buffer.from("wav"),signal(),()=>{},null,observation);
  assert.deepEqual(sent.at(-1).history,[]);
  choice={操作:"無音"};
  await api.reply(Buffer.from("wav"),signal(),()=>{},null,observation);
  choice=query;
  await api.ask(query.発話,signal(),{observation});
  assert.deepEqual(calls[0].history,sent.at(-1).history);
  assert.equal(calls[0].history.length,1);
  assert.equal(calls[0].history[0].発話,"マイクが反応しすぎるね");
  assert.doesNotMatch(JSON.stringify(calls[0].history),/jpeg|距離cm|接続前|無音|wav/);
  first.abort();
  api.startConversation(signal());
  choice={操作:"対象外",発話:"今の接続での会話"};
  await api.ask(choice.発話,signal());
  assert.deepEqual(sent.at(-1).history,[]);
  complete({状態:"完了",報告:"前の接続での結果"});
  await tick();
  assert.equal(notified.会話履歴,undefined);
  await api.ask(choice.発話,signal());
  assert.equal(sent.at(-1).previous,undefined);
  assert.deepEqual(sent.at(-1).history.map(row=>row.発話),["今の接続での会話"]);
});

test("長い会話はUTF-8の上限で古い項目から外し、最新の日本語の発話は途中で切らない",async t=>{
  let rows;
  const run=async(mode,_,s,obs,previous,history)=>{
    if(mode==="check") return Buffer.from("READY");
    rows=history;
    return Buffer.from('{"操作":"対象外"}');
  };
  const api=voicePilot({run,typed:run});
  t.after(()=>api.close());
  await api.probe();
  api.startConversation(signal());
  const text=i=>"発話"+i+"あ".repeat(190);
  for(let i=0;i<160;i++) await api.ask(text(i),signal());
  assert.ok(rows[0].番号>1);
  assert.equal(rows.at(-1).発話,text(158));
  assert.ok(Buffer.byteLength(JSON.stringify(rows))<=65536);
});

test("OAuthの受領を待たずに完了を表示して次の依頼を受け付け、古い通知で新しい報告を上書きしない",async()=>{
  const reports=[],spoken=[],notifications=[],events=[];
  let id=0,release;
  const run=async mode=>Buffer.from(mode==="check" ? "READY" :
    JSON.stringify({...query,呼出ID:"call_"+(++id)}));
  const api=voicePilot({run,typed:run,report:r=>reports.push(r),log:(name,d)=>events.push([name,d]),
    job:async call=>({状態:"完了",報告:call.呼出ID+" の結果"}),
    feedback:async(mode,data)=>{
      notifications.push(data.呼出ID);
      if(data.呼出ID==="call_1") return new Promise(resolve=>{release=resolve;});
      return Buffer.from("OK");
    }});
  assert.ok(await api.probe());
  for(const i of [1,2]) {
    assert.ok(await api.ask(query.発話,signal(),{announce:m=>spoken.push(m)}));
    await tick();
    assert.match(spoken.at(-2),/処理開始/);
    assert.equal(spoken.at(-1),"call_"+i+" の結果");
    assert.equal(reports.at(-1).本文,spoken.at(-1));
    assert.equal(reports.at(-1).処理中,false);
  }
  assert.deepEqual(notifications,["call_1"]);
  release(Buffer.from("NG"));
  await tick();
  assert.deepEqual(notifications,["call_1","call_2"]);
  assert.deepEqual(events.filter(([e])=>e==="Codex完了通知").map(([,d])=>d.受領),[false,true]);
  assert.equal(reports.at(-1).本文,"call_2 の結果");
  assert.equal(reports.length,4);
  api.close();
});

test("入力と異なる関数引数、解除後の結果、失敗時の再実行を防ぐ",async()=>{
  let jobs=0,notify=0;
  const reports=[];
  const run=async mode=>Buffer.from(mode==="check"?"READY":JSON.stringify(query));
  const api=voicePilot({run,typed:run,job:async()=>{jobs++;throw Error("private");},
    feedback:async()=>{notify++;throw Error("private");},report:data=>reports.push(data)});
  await api.probe();
  await api.ask("右向いて",signal());
  assert.equal(jobs,0);
  await api.ask(query.発話,signal());
  await tick();
  assert.equal(jobs,1);
  assert.equal(notify,1);
  assert.match(reports.at(-1).本文,/失敗.*OAuth通知未確認/);
  assert.doesNotMatch(JSON.stringify(reports),/private/);
  api.close();
  assert.equal(await api.ask(query.発話,signal()),false);
});
