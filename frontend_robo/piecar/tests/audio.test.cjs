"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {audioReceiver}=require("../aidiy_piecar/remote/audio.cjs");

const header=(number,word)=>{
  const bytes=Buffer.alloc(8);
  bytes.writeUInt32BE(number);
  bytes.writeUInt32BE(word,4);
  return bytes;
};
const frame=(number,value=0,blocked=false)=>Buffer.concat([
  header(number,1280+(value?0x40000000:0)+(blocked?0x80000000:0)),Buffer.alloc(1280,value),
]);
const end=number=>header(number,0);
const flush=()=>new Promise(setImmediate);
function fixture(extra={}) {
  const heard=[],sent=[],requested=[];
  const input=audioReceiver({speaker:true,clock:()=>0,monitor:pcm=>heard.push(pcm[0]),write:packet=>sent.push(packet),
    request:async (number,transfer)=>{requested.push(number);return transfer();},...extra});
  input.receive(header(0,1));
  return {input,heard,sent,requested};
}

test("テキストとCodex通知を同じスピーカーで直列に再生し、次の音声番号と重複しない",async()=>{
  const spoken=[],operations=[];
  let acknowledge,report;
  const {input,requested,sent}=fixture({
    autonomy:{available:()=>true,say:async text=>{spoken.push(text);return Buffer.alloc(1280);},
      reply:async(wav,signal,progress,execute,obs,announce)=>{
        report=announce;
        return new Promise(resolve=>acknowledge=resolve);
      }},
    operate:async op=>{operations.push(op);return "操作";},
  });
  assert.equal(input.setMode("AI自律"),true);
  assert.deepEqual(input.prompt(),{});
  input.pilot(true);
  const first=input.prompt();
  assert.equal(await first.execute("右回転"),"操作");
  assert.equal(await first.execute("前進"),null);
  first.announce("テキストからの返答");
  await flush();
  input.receive(Buffer.concat([frame(1,20),end(1)]));
  report("別スレッドで完了");
  assert.deepEqual(requested,[1]);
  acknowledge(Buffer.alloc(1280));
  await flush();
  assert.deepEqual(requested,[1,2,3]);
  assert.deepEqual(requested,sent.map(body=>body.readUInt32BE()));
  assert.deepEqual(spoken,["テキストからの返答","別スレッドで完了"]);
  const old=input.prompt();
  input.pilot(false);
  input.pilot(true);
  old.announce("前回の完了");
  assert.equal(await old.execute("前進"),null);
  input.close();
  report("切断後の完了");
  await flush();
  assert.deepEqual(requested,[1,2,3]);
  assert.deepEqual(operations,["右回転"]);
});

test("受信中やスピーカー再生中は通知を保留し、モード変更時には破棄する",async()=>{
  const spoken=[];
  let finish;
  const {input}=fixture({autonomy:{available:()=>true,say:async text=>{spoken.push(text);return Buffer.alloc(1280);}},
    operate:assert.fail,request:(id,transfer)=>new Promise(r=>{transfer();finish=r;})});
  input.setMode("AI自律");
  input.pilot(true);
  const {announce}=input.prompt();
  input.receive(frame(1,40,true));
  announce("確認");
  assert.deepEqual(spoken,[]);
  input.receive(end(1));
  await flush();
  announce("続報");
  assert.deepEqual(spoken,["確認"]);
  input.setMode("オフ");
  finish(true);
  await flush();
  assert.deepEqual(spoken,["確認"]);
});


function chatFixture(extra={}) {
  // PCMの変換と転送を独立に試すため、合成結果を入力と同じPCMにする。
  const subject=fixture({voice:{available:()=>true,reply:wav=>wav.subarray(44)},...extra});
  subject.input.setMode("AIチャット");
  return subject;
}
test("ラジオ確定時の案内は自動操縦オフでも通常の再生命令で届く。未接続・取消では送らない",async()=>{
  const spoken=[];
  const opt={
    voice:{available:()=>true,say:async(text,signal,voice)=>{
      signal.throwIfAborted();spoken.push(["Tools",text,voice]);return Buffer.alloc(32000,2);
    }},
    autonomy:{available:()=>true,say:async(text,signal)=>{
      signal.throwIfAborted();spoken.push(["自前",text]);return Buffer.alloc(32000,3);
    }},
    operate:assert.fail,
  };
  const {input,sent,requested}=fixture(opt);
  for(const mode of ["AIチャット","AI自律","オフ"]) {
    assert.equal(input.setMode(mode),true);
    await input.announceMode(mode);
  }
  assert.deepEqual(requested,[1,2,3]);
  assert.equal(sent.length,3);
  assert.deepEqual(spoken,[["Tools","チャットへの応答が可能です。","female"],["自前","音声で車体の制御が可能です。"]]);
  assert.equal(sent[0][52],2);
  assert.equal(sent[1][52],3);
  for(const packet of sent) {
    assert.equal(packet.toString("ascii",8,12),"RIFF");
    assert.equal(packet.readUInt32LE(32),16000);
    assert.equal(packet.readUInt32LE(48),packet.length-52);
    assert.ok(packet.length>32000);
  }
  assert.notDeepEqual(sent[0].subarray(52),sent[1].subarray(52));
  assert.notDeepEqual(sent[0].subarray(52),sent[2].subarray(52));
  input.setMode("AIチャット");
  const superseded=input.announceMode("AIチャット");
  input.setMode("オフ");
  await superseded;
  assert.equal(sent.length,3);
  const silent=fixture({...opt,speaker:false});
  await silent.input.announceMode("オフ");
  silent.input.setMode("AIチャット");
  await silent.input.announceMode("AIチャット");
  assert.equal(silent.sent.length,0);
  assert.equal(spoken.length,2);
});

test("案内合成中の再選択、切断、合成失敗では古い音声を送らない",async()=>{
  let signal,finish;
  const {input,sent}=fixture({
    voice:{available:()=>true,say:(text,s)=>new Promise(resolve=>{signal=s;finish=resolve;})},
    autonomy:{available:()=>true,say:async()=>Buffer.alloc(1280,11)},operate:assert.fail,
  });
  input.setMode("AIチャット");
  const first=input.announceMode("AIチャット");
  await flush();
  input.receive(Buffer.concat([frame(1,12),end(1)]));
  assert.equal(signal.aborted,false);
  input.setMode("AI自律");
  const next=input.announceMode("AI自律");
  assert.equal(signal.aborted,true);
  finish(Buffer.alloc(1280,22));
  await Promise.all([first,next]);
  assert.deepEqual(sent.map(s=>s[52]),[11]);
  input.setMode("AIチャット");
  const last=input.announceMode("AIチャット");
  await flush();
  input.close();
  assert.equal(signal.aborted,true);
  finish(Buffer.alloc(1280,33));
  await last;
  assert.equal(sent.length,1);
  const x=fixture({voice:{available:()=>true,say:async()=>{throw Error("合成不可");}}});
  x.input.setMode("AIチャット");
  await x.input.announceMode("AIチャット");
  assert.equal(x.input.status().failed,true);
  assert.equal(x.input.status().mode,"AIチャット");
  assert.equal(x.sent.length,0);
  x.input.setMode("オフ");
  await x.input.announceMode("オフ");
  assert.equal(x.sent.length,1);
});

test("細切れのPCMを常時モニターし、自動操縦時だけ無音を含む一発話を一度WAVで返す",async()=>{
  const {input,heard,sent,requested}=chatFixture();
  input.receive(Buffer.concat([frame(1,40),frame(1),end(1)]));
  input.pilot(true);
  const speech=Buffer.concat([frame(2,42),frame(2),frame(2,43),...Array(50).fill(frame(2))]);
  for(let start=0;start<speech.length;start+=81) input.receive(speech.subarray(start,start+81));
  assert.deepEqual(requested,[]);
  assert.equal(input.status().buffering,true);
  input.receive(end(2));
  await Promise.resolve();
  assert.equal(input.status().playing,true);
  await flush();
  assert.equal(input.status().playing,false);
  assert.equal(input.status().failed,false);
  assert.deepEqual(heard,[40,0,42,0,43,...Array(50).fill(0)]);
  assert.deepEqual(requested,[2]);
  assert.equal(sent.length,1);
  const packet=sent[0],wav=packet.subarray(8);
  assert.equal(packet.readUInt32BE(),2);
  assert.equal(packet.readUInt32BE(4),wav.length);
  assert.equal(wav.toString("ascii",0,4),"RIFF");
  assert.equal(wav.readUInt32LE(4),wav.length-8);
  assert.equal(wav.toString("ascii",8,16),"WAVEfmt ");
  assert.equal(wav.readUInt16LE(20),1);
  assert.equal(wav.readUInt16LE(22),1);
  assert.equal(wav.readUInt32LE(24),16000);
  assert.equal(wav.readUInt16LE(34),16);
  assert.equal(wav.toString("ascii",36,40),"data");
  assert.equal(wav.readUInt32LE(40),6*1280);
  assert.deepEqual(wav.subarray(44),Buffer.concat([42,0,43,0,0,0].map(v=>Buffer.alloc(1280,v))));
  assert.throws(()=>input.receive(end(2)),/音声番号/);
});

test("入力は受信PCM、出力は転送したWAVの再生区間に合わせ、無音・切断でゼロに戻す",async()=>{
  let time=0,done,transfer;
  const {input}=chatFixture({clock:()=>time,request:(number,send)=>{
    transfer=send;
    return new Promise(resolve=>{done=resolve;});
  }});
  const levels=()=>{
    const {inputBars,outputBars}=input.status();
    return [inputBars?.[0]??0,outputBars?.[0]??0];
  };
  const dc=value=>Math.trunc((20*Math.log10(value*257*.42/32768)+100)*255/70);
  assert.deepEqual(levels(),[0,0]);
  input.pilot(true);
  input.receive(frame(1,2));
  assert.deepEqual(levels(),[dc(2),0]);
  time=40;
  input.receive(frame(1));
  assert.deepEqual([...input.status().inputBars],Array(64).fill(0));
  time=160;
  assert.deepEqual(levels(),[0,0]);
  input.receive(Buffer.concat([frame(1),frame(1),frame(1),frame(1,1),end(1)]));
  await Promise.resolve();
  time=360;
  assert.deepEqual(levels(),[0,0]);
  assert.equal(transfer(),true);
  assert.deepEqual(levels(),[0,dc(2)]);
  time+=120;
  assert.deepEqual(levels(),[0,0]);
  time+=80;
  assert.deepEqual(levels(),[0,dc(1)]);
  done(true);
  await flush();
  assert.deepEqual(levels(),[0,0]);
  input.receive(frame(2,127));
  assert.deepEqual(levels(),[255,0]);
  input.close();
  assert.deepEqual(levels(),[0,0]);
});

test("車体の液晶と同じ64帯域。1 kHz は入力128点の8番、再生256点の16番に出る",async()=>{
  let done;
  const {input}=chatFixture({request:(number,send)=>{
    send();
    return new Promise(resolve=>{done=resolve;});
  }});
  const wave=frame(1,1);
  for(let i=0;i<640;i++) wave.writeInt16LE(Math.round(500*Math.sin(i*Math.PI/8)),8+i*2);
  input.pilot(true);
  input.receive(Buffer.concat([wave,end(1)]));
  await Promise.resolve();
  const {inputBars,outputBars}=input.status();
  assert.equal(inputBars.length,64);
  assert.equal(outputBars.length,64);
  assert.equal(inputBars.indexOf(Math.max(...inputBars)),8);
  assert.equal(outputBars.indexOf(Math.max(...outputBars)),16);
  input.pilot(false);
  assert.equal(input.status().outputBars,null);
  done(true);
  await flush();
});

test("再生中の音はモニターのみ。録音中断、通信遅れ、手動復帰、USBスピーカーなしでは再送しない",async()=>{
  let time=0;
  const {input,requested,heard}=chatFixture({clock:()=>time});
  input.pilot(true);
  input.receive(Buffer.concat([frame(1,23,true),frame(1),end(1),frame(2,10),header(0,0)]));
  assert.equal(input.status().mic,false);
  input.receive(Buffer.concat([header(0,1),frame(3,15)]));
  time=1000;
  input.receive(Buffer.concat([end(3),frame(4,20)]));
  input.pilot(false);
  input.pilot(true);
  input.receive(end(4));
  assert.deepEqual(heard,[23,0,10,15,20]);
  assert.deepEqual(requested,[]);
  const single=chatFixture({speaker:false});
  single.input.pilot(true);
  single.input.receive(Buffer.concat([frame(1,55),end(1)]));
  await flush();
  assert.deepEqual(single.heard,[55]);
  assert.deepEqual(single.requested,[]);
});

test("遅着した再生受理、拒否、切断をまたいだ応答ではWAVを書き込まない",async()=>{
  for(const action of ["stop","close","reject","offline"]) {
    let complete;
    const {input,sent}=chatFixture({request:async(number,transfer)=>{
      const accepted=await new Promise(resolve=>{complete=resolve;});
      return accepted && transfer();
    }});
    input.pilot(true);
    input.receive(Buffer.concat([frame(1,51),end(1)]));
    await Promise.resolve();
    if(action==="stop") {input.pilot(false); input.pilot(true);}
    if(action==="close") input.close();
    if(action==="offline") input.receive(header(0,0));
    complete(action!=="reject");
    await flush();
    assert.deepEqual(sent,[]);
  }
});

test("連続音の保持は12秒まで。未知サイズや途中で変わる番号は拒否",async()=>{
  const {input,sent}=chatFixture();
  input.pilot(true);
  for(let i=0;i<1500;i++) input.receive(frame(1,75));
  assert.equal(sent.length,0);
  input.receive(end(1));
  await flush();
  assert.equal(sent[0].length,8+44+12*32000);
  for(const word of [1,1279,1281,0xffffffff,0x40000000]) {
    assert.throws(()=>chatFixture().input.receive(header(1,word)),/音声ヘッダー/);
  }
  input.receive(frame(2,20));
  assert.throws(()=>input.receive(frame(3,30)),/音声番号/);
  assert.throws(()=>chatFixture().input.receive(header(0,2)),/音声ヘッダー/);
});

test("音声解析はAIオフが初期値。オフでもPC再生を続け、AIチャットは認識にWAVを渡す",async()=>{
  let active=false;
  const questions=[];
  const {input,heard,requested,sent}=fixture({voice:{
    available:()=>active,
    async reply(wav,signal,progress) {
      questions.push(wav);
      progress("音声合成中");
      return Buffer.alloc(1300,17);
    },
  }});
  const say=n=>input.receive(Buffer.concat([frame(n,n),end(n)]));
  assert.equal(input.status().mode,"オフ");
  assert.equal(input.setMode("AIチャット"),false);
  assert.equal(input.setMode("未知"),false);
  active=true;
  assert.equal(input.setMode("AIチャット"),true);
  say(1);
  input.pilot(true);
  assert.equal(input.setMode("オフ"),true);
  say(2);
  assert.deepEqual(heard,[1,2]);
  assert.deepEqual(requested,[]);
  assert.deepEqual(questions,[]);
  input.setMode("AIチャット");
  input.receive(Buffer.concat([frame(3,3,true),end(3)]));
  say(4);
  assert.equal(input.status().phase,"音声合成中");
  assert.deepEqual(requested,[]);
  await flush();
  assert.equal(questions.length,1);
  assert.equal(questions[0].toString("ascii",0,4),"RIFF");
  assert.deepEqual(questions[0].subarray(44),Buffer.alloc(1280,4));
  assert.deepEqual(requested,[4]);
  assert.equal(sent[0].readUInt32BE(),4);
  assert.equal(sent[0].readUInt32BE(4),44+2560);
  assert.deepEqual(sent[0].subarray(52),Buffer.concat([Buffer.alloc(1300,17),Buffer.alloc(1260)]));
  assert.equal(input.status().phase,"");
  assert.equal(input.setMode("オウム返し"),false);
  input.setMode("オフ");
  say(5);
  await flush();
  assert.equal(questions.length,1);
  assert.equal(sent.length,1); // オウム返しは車体側。PCからの重複返送はない。
});

test("AI自律は一発話につき一度。取り消し後、区間欠落、途中有効化、再生音、長すぎる音声では操作しない",async()=>{
  let now=0;
  const jobs=[],actions=[];
  const autonomy={available:()=>true,reply(wav,signal,progress,command) {
    return new Promise(resolve=>jobs.push({wav,signal,command,resolve}));
  }};
  const options={autonomy,operate:a=>actions.push(a),clock:()=>now};
  assert.equal(fixture({...options,speaker:false}).input.setMode("AI自律"),false);
  const {input,requested,sent}=fixture(options);
  input.receive(frame(1,10));
  input.pilot(true);
  assert.equal(input.setMode("AI自律"),true);
  input.receive(Buffer.concat([frame(1,10),end(1),frame(2,10,true),frame(2,10),end(2),frame(3,10)]));
  now=560;
  input.receive(Buffer.concat([frame(3,10),end(3),...Array(301).fill(frame(4,4)),end(4)]));
  assert.equal(jobs.length,0);
  for(const n of [5,6]) input.receive(Buffer.concat([frame(n,n),end(n)]));
  assert.equal(jobs.length,2);
  assert.ok(jobs[0].signal.aborted);
  assert.equal(await jobs[0].command("左回転"),null);
  jobs[0].resolve(Buffer.alloc(1280));
  assert.equal(jobs[1].wav.toString("ascii",0,4),"RIFF");
  assert.equal(jobs[1].wav.length,44+15*1280);
  assert.ok(jobs[1].wav.subarray(44,44+5*1280).every(v=>v===0));
  assert.equal(jobs[1].wav[44+5*1280],6);
  assert.ok(jobs[1].wav.subarray(44+6*1280).every(v=>v===0));
  await jobs[1].command("右回転");
  assert.equal(await jobs[1].command("左回転"),null);
  jobs[1].resolve(Buffer.alloc(1280,15));
  await flush();
  assert.deepEqual(actions,["右回転"]);
  assert.deepEqual(requested,[6]);
  assert.equal(sent[0][52],15);
  for(const [i,cancel] of [()=>input.setMode("オフ"),()=>input.pilot(false),()=>input.receive(header(0,0)),()=>input.close()].entries()) {
    input.receive(header(0,1));input.pilot(true);input.setMode("AI自律");
    input.receive(Buffer.concat([frame(7+i,10),end(7+i)]));
    const job=jobs.at(-1);
    cancel();
    assert.ok(job.signal.aborted);
    assert.equal(await job.command("前進"),null);
    job.resolve(Buffer.alloc(1280));
    await flush();
  }
  assert.deepEqual(actions,["右回転"]);
  assert.deepEqual(requested,[6]);
});

test("音声の単発走行直後のマイク音はモニターだけに残し、同じ番号の後半で返答を取り消さない",async()=>{
  let now=0;
  const jobs=[],events=[];
  const autonomy={available:()=>true,log:(name,info)=>events.push([name,info.番号]),
    reply:(_,signal,progress,execute)=>new Promise(resolve=>jobs.push({signal,execute,resolve}))};
  const {input,requested,heard}=fixture({clock:()=>now,autonomy,
    operate:async (op,onMotion)=>{if(op==="右回転") onMotion(.16);return "受理";}});
  input.pilot(true);
  assert.equal(input.setMode("AI自律"),true);
  input.receive(Buffer.concat([frame(1,11),end(1)]));
  await jobs[0].execute("右回転");
  now=220;
  input.receive(frame(2,22));
  now=480;
  input.receive(frame(2));
  now=680;
  input.receive(Buffer.concat([frame(2,33),end(2)]));
  assert.deepEqual(heard,[11,22,0,33]);
  assert.equal(jobs.length,1);
  assert.equal(jobs[0].signal.aborted,false);
  assert.deepEqual(events.filter(([name])=>name==="走行音除外"),[["走行音除外",2]]);
  jobs[0].resolve(Buffer.alloc(1280,7));
  await flush();
  assert.deepEqual(requested,[1]);
  // 次の別の指示には反応する。距離照会の返答中の割り込みも通常通り受け付ける。
  input.receive(Buffer.concat([frame(3,44),end(3)]));
  await jobs[1].execute("状態確認");
  now+=40;
  input.receive(Buffer.concat([frame(4,55),end(4)]));
  assert.equal(jobs.length,3);
  assert.ok(jobs[1].signal.aborted);
  jobs[1].resolve(Buffer.alloc(1280,8));
  jobs[2].resolve(Buffer.alloc(1280,9));
  await flush();
  assert.deepEqual(requested,[1,4]);
});

test("解析モード変更、操縦解除、入力中断、新しい発話、切断で前のAIチャットを中止し、遅着しても再生しない",async()=>{
  for(const cancel of [a=>a.setMode("オフ"),a=>a.pilot(false),
    a=>a.receive(header(0,0)),a=>a.receive(frame(2,10)),a=>a.close()]) {
    let signal,finish;
    const {input,sent,requested}=fixture({voice:{available:()=>true,reply:(wav,s)=>{
      signal=s;
      return new Promise(resolve=>{finish=resolve;});
    }}});
    input.pilot(true);
    input.setMode("AIチャット");
    input.receive(Buffer.concat([frame(1,32),end(1)]));
    assert.equal(signal.aborted,false);
    cancel(input);
    assert.equal(signal.aborted,true);
    finish(Buffer.alloc(1280,99));
    await flush();
    assert.equal(input.status().phase,"");
    assert.equal(input.status().failed,false);
    assert.deepEqual(requested,[]);
    assert.deepEqual(sent,[]);
  }
});

test("無言・API障害・合成音声の異常時はオウム返しに切り替えず、次の発話を受け付ける",async()=>{
  for(const result of [null,Error("offline"),Buffer.alloc(0),Buffer.alloc(3),Buffer.alloc(384002)]) {
    let calls=0;
    const {input,requested}=fixture({voice:{available:()=>true,reply:async()=>{
      if(calls++) return Buffer.alloc(640,11);
      if(result instanceof Error) throw result;
      return result;
    }}});
    input.pilot(true);
    input.setMode("AIチャット");
    input.receive(Buffer.concat([frame(1,10),end(1)]));
    await flush();
    assert.deepEqual(requested,[]);
    assert.equal(input.status().failed,result!==null);
    assert.equal(input.status().mode,"AIチャット");
    input.receive(Buffer.concat([frame(2,10),end(2)]));
    await flush();
    assert.deepEqual(requested,[2]);
    assert.equal(input.status().failed,false);
  }
});
