"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const os=require("node:os");
const {createConnectionLog,failureCode}=require("../aidiy_piecar/remote/connection-log.cjs");
const {discoveryMessages,windowsFailure,connectRegistered,endpoint}=require("../aidiy_piecar/remote/transport.cjs");

async function fixture(t,options={}) {
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),"piecar-connection-"));
  const log=createConnectionLog({directory,...options});
  t.after(async()=>{await log.flush();await fs.rm(directory,{recursive:true,force:true});});
  const read=async(name="piecar-connection.jsonl")=>{
    await log.flush();
    const raw=await fs.readFile(path.join(directory,name),"utf8");
    assert.doesNotMatch(raw,/private|192\.0\.2\.|A{64}|token|SSID|受信本文/i);
    return raw.trim().split("\n").map(line=>JSON.parse(line));
  };
  return {log,read,directory};
}

test("反復の停止理由を通信断と照合でき、本文や添付を残さず通信の状態も変えない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("制御接続");
  trace.step("映像表示");
  trace.pilot("反復継続",{有効:true,受信本文:"private"});
  trace.pilot("反復開始");
  trace.pilot("反復依頼",{操作:"前進",画像:"private"});
  trace.pilot("反復依頼",{操作:"停止",画像:"private"});
  trace.pilot("反復依頼",{操作:"private"});
  trace.pilot("反復待機",{理由:"private"});
  trace.pilot("反復待機",{理由:"切断"});
  trace.end("制御の応答なし・停止");
  trace.pilot("反復開始");
  const rows=await read();
  assert.deepEqual(rows.slice(3).map(r=>r.イベント),["反復継続","反復開始","反復依頼","反復依頼","反復待機","反復待機","通信切断"]);
  assert.equal(rows[6].操作,"停止");
  assert.equal(rows.at(-3).理由,"詳細不明");
  assert.equal(rows.at(-2).理由,"切断");
  assert.equal(rows.at(-1).直前確認,"映像表示");
  assert.equal(rows.at(-1).理由,"CONTROL_TIMEOUT");
});

test("音声解析・AI判定・動作応答は時系列と成否だけを残し、発話や回答や添付を保存しない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("制御接続");
  trace.pilot("音声解析開始",{番号:5,送信先:"OpenAI",音声ms:3200,本文:"private"});
  trace.pilot("音声解析終了",{番号:5,段階:"音声指示を確認中",理由:"処理失敗",詳細:"private"});
  trace.pilot("音声再生結果",{番号:6,種別:"AI自律",完了:true,音声ms:800,ファイル:"private"});
  trace.pilot("判定",{操作:"右回転",入力方法:"テキスト",推論レベル:"persistent",所要ms:920,画像添付:true,履歴あり:false,画像:"private"});
  trace.pilot("操作結果",{操作:"右回転",確認済み:true,結果:"private"});
  trace.pilot("車体応答",{方向:"右回転",車輪有効:false,左輪:5,右輪:-5,自由文:"private"});
  trace.pilot("音声解析開始",{番号:"private",送信先:"OpenAI"});
  trace.pilot("判定",{操作:"private",入力方法:"音声"});
  trace.pilot("音声再生結果",{番号:7,種別:"private",完了:true});
  trace.pilot("車体応答",{方向:"private"});
  trace.end("制御の応答なし・停止");
  const rows=(await read()).slice(-7);
  assert.deepEqual(rows.map(r=>r.イベント),["音声解析開始","音声解析終了","音声再生結果","AI判定","AI操作結果","AI操縦応答","通信切断"]);
  assert.equal(rows[1].処理,"音声指示を確認中");
  assert.equal(rows[2].完了,true);
  assert.equal(rows[3].画像添付,true);
  assert.equal(rows[3].推論レベル,"persistent");
  assert.equal(rows[4].確認済み,true);
  assert.equal(rows[5].方向,"右回転");
  assert.equal(rows[5].車輪有効,false);
  assert.deepEqual([rows[5].左輪出力率,rows[5].右輪出力率],[5,-5]);
  assert.equal(rows[6].直前確認,"制御接続");
});

test("マイク割込は番号と音声の長さ・送信後の経過だけを記録する",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("制御接続");
  trace.pilot("音声割込",{番号:2,音声番号:1,音声ms:3000,送信後ms:650,本文:"private",PCM:"private"});
  trace.pilot("音声割込",{番号:3,音声番号:2,音声ms:"private",送信後ms:-1});
  trace.pilot("音声割込",{番号:4,音声番号:0});
  trace.pilot("音声割込",{番号:0,音声番号:3});
  trace.end();
  const rows=(await read()).filter(r=>r.イベント==="音声割込");
  assert.deepEqual(rows.map(r=>[r.発話番号,r.音声番号,r.音声ms,r.送信後ms]),[[2,1,3000,650],[3,2,undefined,undefined]]);
  assert.doesNotMatch(JSON.stringify(rows),/private/);
});

test("途中の音声と合成は送信先・種別・成否だけを記録し、現在の指令も読み上げも残さない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("制御接続");
  trace.pilot("音声解析開始",{番号:1,送信先:"OpenAI",途中依頼:true,音声ms:800,指令:"private"});
  trace.pilot("音声合成",{受理:true,本文:"private",呼出ID:"private"});
  trace.pilot("音声再生結果",{番号:1,種別:"音声合成",完了:true,音声ms:800,本文:"private"});
  trace.pilot("判定",{操作:"会話",入力方法:"音声",途中依頼:true,発話:"private",応答:"private"});
  trace.pilot("判定",{操作:"見守り",入力方法:"反復",画像:"private"});
  trace.pilot("反復待機",{理由:"音声指令"});
  trace.end();
  const rows=(await read()).slice(-7,-1);
  assert.deepEqual(rows.map(r=>r.イベント),["音声解析開始","音声合成","音声再生結果","AI判定","AI判定","反復待機"]);
  assert.equal(rows[0].途中依頼,true);
  assert.equal(rows[1].受理,true);
  assert.equal(rows[2].種別,"音声合成");
  assert.equal(rows[3].途中依頼,true);
  assert.equal(rows[4].操作,"見守り");
  assert.equal(rows[5].理由,"音声指令");
});

test("短音除外は認識の開始と区別し、音声や本文を記録しない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("制御接続");
  trace.pilot("短音除外",{番号:3,送信先:"OpenAI",音声ms:800,本文:"private"});
  trace.pilot("短音除外",{番号:4,送信先:"OpenAI",音声ms:960,音声:"private"});
  trace.end();
  const rows=(await read()).filter(r=>r.イベント==="短音除外");
  assert.deepEqual(rows.map(r=>[r.発話番号,r.音声ms,r.送信先]),[[3,800,"OpenAI"],[4,960,"OpenAI"]]);
});

test("解析の中断理由は定型値に限り、発話の本文やエラー詳細は残さない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("制御接続");
  for(const 理由 of ["次の発話","処理失敗","private"])
    trace.pilot("音声解析終了",{番号:10,段階:"音声認識中",理由,本文:"private"});
  trace.end();
  const rows=(await read()).filter(r=>r.イベント==="音声解析終了");
  assert.deepEqual(rows.map(r=>r.理由),["次の発話","処理失敗"]);
  assert.doesNotMatch(JSON.stringify(rows),/private/);
});

test("PowerShell の出力から実際の PC 接続ログまでを無線なしで検査する",{
  skip:process.platform!=="win32" && "Windows PowerShell が必要",
},async t=>{
  const {execFileSync}=require("node:child_process");
  const powershell=path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe");
  const source="& ([scriptblock]::Create([IO.File]::ReadAllText((Join-Path $PWD 'tests/connect_flow.ps1'),[Text.Encoding]::UTF8)))";
  const cases=JSON.parse(execFileSync(powershell,["-NoProfile","-NonInteractive","-Command",source],
    // Windows の初回準備と模擬22ケース全体の上限。各検索・参加の期限は下で個別に検証する。
    {cwd:path.resolve(__dirname,".."),windowsHide:true,encoding:"utf8",timeout:120000}));
  const expected={failed:"WFD_PAIRING_RESULT_Failed",unstable:"WFD_CHANNEL_UNSTABLE",
                  authTimeout:"WFD_AUTHENTICATION_TIMEOUT",authFailure:"WFD_AUTHENTICATION_FAILURE",
                  existingUnstable:"WFD_CHANNEL_UNSTABLE",savedUnstable:"WFD_CHANNEL_UNSTABLE",
                  twice:"WFD_CHANNEL_UNSTABLE",changedPeer:"WFD_PEER_CHANGED",lostRegistration:"WFD_PEER_CHANGED",
                  missing:"WFD_NOT_FOUND"};
  assert.equal(cases.length,22);
  for(const item of cases) {
    const {log,read}=await fixture(t);
    const trace=log.start("Wi-Fi"), error=expected[item.name];
    if(item.name.startsWith("retry")) {
      const parts=item.wire.split(/\r?\n/);
      const boundary=parts.findIndex(line=>JSON.parse(line).stage==="linkFailed");
      assert.equal(item.calls,0,item.name);
      assert.equal(item.links,item.name==="retryJoin"?2:1,item.name);
      assert.equal(item.scans,["retryJoin","retryChanged"].includes(item.name)?2:1,item.name);
      if(item.name==="retryPending") {
        assert.equal(boundary,-1);
        assert.equal(item.reason,"WFD_LINK_TIMEOUT");
        continue;
      }
      assert.ok(boundary>=0);
      const head=parts.slice(0,boundary+1).join("\n")+"\n";
      assert.equal(discoveryMessages(()=>{})(head).code,"WFD_LINK_TIMEOUT");
      if(item.name==="retryJoin") {
        const second=discoveryMessages(()=>{})(parts.slice(boundary+1).join("\n")+"\n");
        assert.equal(endpoint(second,"192.0.2.1").local,"192.0.2.2");
      } else assert.equal(item.reason,"WFD_PEER_CHANGED");
      continue;
    }
    const feed=discoveryMessages(()=>{},undefined,undefined,trace.step);
    const pairs=feed(item.wire+"\n");
    const paired=["fresh","offline","roaming","failed","authTimeout","authFailure","midScan"].includes(item.name);
    assert.equal(item.calls,paired?1:0,item.name);
    if(item.name==="missing") {
      assert.equal(item.scans,5);
      assert.ok(item.wait>75000 && item.wait<=76000);
    } else if(["roaming","existingRoam","savedRoam","changedPeer","lostRegistration","midScan","twice"].includes(item.name)) {
      assert.equal(item.scans,2,item.name);
      assert.ok(item.wait<19000,"検出後のチャンネル再照合を未検出時の周期まで遅らせない");
    } else assert.equal(item.scans,1,item.name);
    assert.equal(item.links,error?0:1);
    if(error) {
      assert.equal(pairs,undefined);
      trace.failure(windowsFailure(item.reason));
    } else {
      assert.equal(endpoint(pairs,"192.0.2.1").local,"192.0.2.2");
      trace.step("IP取得");
      trace.end();
    }
    const rows=await read();
    assert.doesNotMatch(JSON.stringify(rows),/MockCar|[0-9A-F]{64}/);
    if(item.name==="offline"){
      assert.deepEqual(rows.filter(r=>r.通常WiFi==="未接続").map(r=>r.イベント),
        ["通常Wi-Fi確認","Windows登録開始","登録照合済み","グループ参加開始","アドレス取得開始","IP取得","接続終了"]);
      assert.ok(rows.every(r=>r.通常WiFiチャンネル===undefined));
    }
    assert.equal(rows.at(-1).理由,error);
    if(!error) assert.equal(rows.find(r=>r.イベント==="グループ参加開始").通常WiFiチャンネル,item.name==="offline"?undefined:11);
    const failureStage=error==="WFD_CHANNEL_UNSTABLE" ? "RADIO" :
      ["WFD_PEER_CHANGED","WFD_NOT_FOUND"].includes(error) ? "SCAN":"PAIR";
    assert.equal(rows.at(-1).段階,error ? failureStage : "TCP",item.name);
  }
});

test("IP 応答後は最新のチャンネル変化と切断を照合し、段階や最初の確認を上書きしない",async t=>{
  let now=0;
  const {log,read}=await fixture(t,{clock:()=>now});
  const trace=log.start("Wi-Fi");
  trace.step("search",{attempt:1,watch:true});
  trace.step("radio",{channel:1});
  trace.step("sessionRadio",{channel:2});
  trace.step("link");
  trace.step("ip");
  trace.step("IP取得");
  trace.step("制御接続");
  now=200;
  trace.step("映像表示");
  for(const channel of [-2,0,6,36,234,"private"]) trace.step("sessionRadio",{channel,ssid:"private"});
  now=1030;
  trace.end("制御の応答なし・停止");
  trace.step("sessionRadio",{channel:11});
  const rows=await read();
  assert.equal(rows.find(r=>r.イベント==="車体検索").検索方法,"DeviceWatcher");
  const observed=rows.filter(r=>r.イベント==="IP応答後の通常Wi-Fi変化");
  assert.deepEqual(observed.map(r=>r.観測状態??r.観測チャンネル),["変化中","未接続",6,36]);
  assert.ok(observed.every(r=>r.段階==="READY"&&r.通常WiFiチャンネル===1));
  assert.equal(rows.at(-1).直前確認,"映像表示");
  assert.equal(rows.at(-1).段階ms,1030);
  assert.equal(failureCode(windowsFailure("WFD_WATCH_FAILED")),"WFD_WATCH_FAILED");
});
test("参加中にチャンネルが変化しても参加前の値・時間・段階を保持する",async t=>{
  let now=0;
  const {log,read}=await fixture(t,{clock:()=>now});
  const trace=log.start("Wi-Fi");
  trace.connectionDeadline(180000);
  trace.step("radio",{channel:11});
  trace.step("linkRadio",{channel:6});
  trace.step("peer");
  now=500;
  trace.step("link",{saved:true});
  now=1500;
  for(const channel of [-2,0,6,"x",250]) trace.step("linkRadio",{channel,ssid:"private"});
  now=5000;
  trace.failure({code:"WFD_LINK_TIMEOUT"});
  const rows=await read();
  const samples=rows.filter(x=>x.イベント==="参加中の通常Wi-Fi変化");
  assert.deepEqual(samples.map(x=>x.観測状態??x.観測チャンネル),["変化中","未接続",6]);
  assert.equal(rows.at(-1).通常WiFiチャンネル,11);
  assert.equal(rows.at(-1).失敗箇所,"GO");
  assert.equal(rows.at(-1).段階ms,4500);
  assert.equal(rows.at(-1).接続残りms,175000);
  assert.doesNotMatch(JSON.stringify(rows),/private/);
});
test("無線準備が終わらなければ検索以前のPCのエラーに記録する",async t=>{
 let now=0;
 const {log,read}=await fixture(t,{clock:()=>now});
 const trace=log.start("Wi-Fi");
 trace.step("prepared");
 now=250;
 trace.step("prepareRadio");
 now=90250;
 trace.failure({diagnosis:"WFD_PREPARE_TIMEOUT"});
 const rows=await read();
 assert.equal(rows.at(-2).イベント,"Windows無線準備開始");
 const last=rows.at(-1);
 assert.deepEqual([last.段階,last.理由,last.段階ms],["PC","WFD_PREPARE_TIMEOUT",90000]);
});

test("検索と接続の時間切れを分け、再検索時にも同じ接続枠の残り時間を記録する",async t=>{
 let now=0;
 const {log,read}=await fixture(t,{clock:()=>now});
 let trace=log.start("Wi-Fi");
 trace.step("search",{attempt:1});
 now=90000;
 trace.failure({diagnosis:"WFD_DISCOVERY_TIMEOUT"});
 trace=log.start("Wi-Fi");
 now=100000;
 trace.connectionDeadline(280000);
 trace.step("settle");
 now=120000;
 trace.failure({code:"WFD_LINK_TIMEOUT"},17000);
 now=137000;
 trace.reset();
 trace.connectionDeadline(317000);
 trace.step("search",{attempt:1});
 now=280000;
 trace.failure({diagnosis:"WFD_CONNECT_TIMEOUT"});
 const rows=await read();
 const warnings=rows.filter(r=>r.レベル==="WARNING");
 assert.deepEqual(warnings.map(r=>[r.理由,r.接続残りms]),[
   ["WFD_DISCOVERY_TIMEOUT",undefined],["WFD_LINK_TIMEOUT",160000],["WFD_CONNECT_TIMEOUT",0]]);
 assert.equal(rows.at(-2).接続残りms,143000);
 assert.equal(warnings[0].失敗箇所,"SCAN");
});

test("未接続と照会不可をエラーまで区別し、通常Wi-Fiの状態は再検索へ持ち越さない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("radio",{channel:0});
  trace.step("pairing");
  trace.failure(windowsFailure("WFD_LINK_TIMEOUT"),17000);
  trace.reset();
  trace.step("search",{attempt:1});
  trace.step("radio",{channel:-1});
  trace.failure(windowsFailure("WFD_PAIRING_TIMEOUT"));
  const rows=await read();
  assert.deepEqual(rows.filter(r=>r.失敗箇所).map(r=>r.通常WiFi),["未接続","取得不可"]);
  assert.equal(rows.find(r=>r.イベント==="車体検索").通常WiFi,undefined);
  assert.ok(rows.every(r=>r.通常WiFiチャンネル===undefined));
});

test("初回登録の無線認証時間切れに直前の事実と2種類の経過時間を残す",async t=>{
  let now=100;
  const {log,read}=await fixture(t,{clock:()=>now});
  const trace=log.start("Wi-Fi");
  const feed=discoveryMessages(()=>{},undefined,undefined,trace.step);
  for (const item of [{stage:"search",attempt:1,limit:8},{stage:"settle"},{stage:"roaming",channel:6},
                      {stage:"search",attempt:2,limit:8},{stage:"settle"},{stage:"radio",channel:11},{stage:"pairing"}]) {
    now+=1000;
    feed(JSON.stringify({...item,SSID:"private",token:"private",peer:"A".repeat(64)})+"\n");
  }
  now+=5300;
  trace.failure(windowsFailure("WFD_AUTHENTICATION_TIMEOUT\r\n<Objs>private</Objs>"));
  trace.end();
  const rows=await read();
  assert.equal(rows.length,9);
  assert.equal(rows[4].通常WiFiチャンネル,undefined);
  assert.equal(rows[3].通常WiFiチャンネル,6);
  const e=rows.at(-1);
  assert.equal(e.レベル,"WARNING");
  assert.match(e.時刻,/\.\d{3}[+-]\d\d:\d\d$/);
  assert.equal(e.理由,"WFD_AUTHENTICATION_TIMEOUT");
  assert.equal(e.失敗箇所,"PAIR");
  assert.equal(e.直前確認,"車体検出");
  assert.equal(e.経過ms,12300);
  assert.equal(e.段階ms,5300);
  assert.equal(e.通常WiFiチャンネル,11);
  assert.equal(e.再検索までms,undefined);
  assert.ok(!rows.some(r=>r.段階==="IP"));
});

test("登録済み再検索は失敗、待機条件、IP、TLSの順。前回のチャンネルや登録情報を流用しない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  const config={name:"private",address:"192.0.2.1",trace,connectionLog:trace.step};
  const job={abort:new AbortController()};
  const peer="A".repeat(64);
  let n=0;
  const opts={
    link:async(_name,_address,_signal,_progress,{identify,trace,saved})=>{
      const feed=discoveryMessages(()=>{},identify,undefined,trace.step);
      const rows=[{stage:"search",limit:1,attempt:1}];
      rows.push({stage:"settle"},{stage:"radio",channel:n ? 36 : 11});
      if(!n) rows.push({stage:"pairing"});
      rows.push({stage:"peer",peer,registered:true},{stage:"link"});
      for(const row of rows) feed(JSON.stringify(row)+"\n");
      if(!n++) throw windowsFailure("WFD_LINK_FAILED_8007001F");
      assert.ok(saved);
      feed('{"stage":"ip"}\n');
      return {child:{exitCode:null,signalCode:null,once(){}},pair:{local:"192.0.2.2"}};
    },
    open:async(_pair,cfg)=>{
      cfg.connectionLog("TCP接続");
      throw Object.assign(Error("private"),{code:"ERR_TLS_CERT_ALTNAME_INVALID"});
    },
    pause:async ms=>assert.equal(ms,17000),
  };
  await assert.rejects(connectRegistered(job,config,()=>{},()=>{},opts),e=>{trace.failure(e);return true;});
  const rows=await read();
  const warnings=rows.filter(r=>r.失敗箇所);
  assert.deepEqual(warnings.map(r=>r.失敗箇所),["GO","TLS"]);
  assert.equal(warnings[0].理由,"WFD_LINK_FAILED_8007001F");
  assert.equal(warnings[0].再検索までms,17000);
  assert.equal(warnings[1].理由,"証明書照合失敗");
  assert.equal(warnings[1].直前確認,"TCP接続");
  assert.equal(warnings[1].通常WiFiチャンネル,36);
  assert.equal(n,2);
});

test("TCP 接続中断と TLS 応答待ちだけ同じ登録先を再検索し、中止・受信エラー・証明書エラー・認証後は再送しない",async t=>{
  for(const mode of ["connect","tls","cancel","read","authenticated","certificate","tlsEstablished"]) {
    const {log,read}=await fixture(t);
    const trace=log.start("Wi-Fi"), job={abort:new AbortController()}, peer="B".repeat(64);
    let scans=0, releases=0, calls=0;
    const order=[];
    const config={trace,connectionLog:trace.step};
    const opts={
      link:async(_name,_address,_signal,_progress,options)=>{
        if(scans++) assert.equal(options.peer,peer);
        options.identify(peer,true);
        order.push("search");
        return {child:{exitCode:null,signalCode:null,once(){}},close(){releases++;order.push("released");}};
      },
      open:async()=>{
        if(calls++) return "connected";
        if(mode==="cancel") job.abort.abort();
        if(["tls","tlsEstablished","certificate"].includes(mode)) {
          trace.step("TCP接続");
          if(mode==="certificate") throw Object.assign(Error("private address"),{code:"ERR_TLS_CERT_ALTNAME_INVALID"});
          throw Object.assign(Error("private address"),{diagnosis:"TLS_TIMEOUT",afterHandshake:mode==="tlsEstablished"});
        }
        throw Object.assign(Error("private address"),{code:"ECONNABORTED",
          syscall:mode==="read"?"read":"connect",afterHandshake:mode==="authenticated"});
      },
      pause:async ms=>order.push(ms)
    };
    const result=connectRegistered(job,config,()=>{},()=>{},opts);
    if(mode==="connect" || mode==="tls") {
      assert.equal(await result,"connected");
      assert.deepEqual(order,["search","released",6000,"search"]);
      assert.equal(releases,1);
      const rows=await read();
      const failure=rows.find(r=>r.失敗箇所);
      assert.equal(failure.理由,mode==="tls"?"TLS_TIMEOUT":"ECONNABORTED");
      assert.equal(failure.失敗箇所,mode==="tls"?"TLS":"TCP");
      assert.equal(failure.再検索までms,6000);
      assert.doesNotMatch(JSON.stringify(rows),/private address/);
    } else {
      await assert.rejects(result,mode==="cancel"?{name:"AbortError"}:mode==="certificate"?{code:"ERR_TLS_CERT_ALTNAME_INVALID"}:
        mode==="tlsEstablished"?{diagnosis:"TLS_TIMEOUT"}:{code:"ECONNABORTED"});
      assert.deepEqual(order,["search"]);
    }
  }
});

test("PC準備と無線検索を区別し、Windowsの参加条件は決められた表示名だけを記録",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("Wi-Fi");
  trace.step("prepared");
  trace.step("link",{saved:false});
  trace.step("link",{saved:true});
  trace.step("link",{saved:"private"});
  const rows=await read();
  assert.ok(rows.some(row=>row.段階==="PC" && row.イベント==="接続準備完了"));
  assert.deepEqual(rows.filter(row=>row.段階==="GO").map(row=>row.参加条件),["クライアント指定","Windows保存済み",undefined]);
});

test("実機の更新確認では制御接続、表示、確定を分け、応答途絶を通常切断と区別する",async t=>{
  const {log,read}=await fixture(t);
  for(const [reason,confirmed] of [["制御の応答なし・停止",false],["",true],["private",false]]) {
    const trace=log.start("Wi-Fi");
    trace.step("制御接続",{版:"testing",制御:"98c2cf6a",アプリ:"private",SSID:"private"});
    trace.step("映像表示");
    if(confirmed) trace.step("更新確定確認",{版:"updated",アプリ:"02be972c",制御:"private"});
    trace.end(reason);
  }
  const rows=await read();
  const ready=rows.filter(r=>r.段階==="READY");
  assert.deepEqual(ready.slice(0,3).map(r=>r.イベント),["制御接続","映像表示","通信切断"]);
  assert.equal(ready[0].制御,"98c2cf6a");
  assert.equal(ready[0].版,"testing");
  assert.equal(ready[2].理由,"CONTROL_TIMEOUT");
  assert.equal(ready[2].直前確認,"映像表示");
  assert.equal(ready[5].イベント,"更新確定確認");
  assert.equal(ready[5].版,"updated");
  assert.equal(ready[6].イベント,"切断");
  assert.equal(ready.at(-1).理由,"LINK_LOST");
});

test("Wi-Fi制御接続後の切断だけに同期の時間とログ取得中の真偽を残す",async t=>{
  const {log,read}=await fixture(t);
  const times={同期経過ms:803,最大同期間隔ms:803,応答経過ms:783,最大応答間隔ms:784,ログ取得中:true};
  const wifi=log.start("Wi-Fi");
  wifi.step("制御接続");
  wifi.end("PCの定期送信が遅延・停止",{...times,delayed:true,SSID:"private"});
  wifi.end("",times);
  const manual=log.start("Wi-Fi");
  manual.step("制御接続");
  manual.end("",{同期経過ms:0,最大同期間隔ms:150,応答経過ms:1,最大応答間隔ms:170,ログ取得中:false});
  const bad=log.start("Wi-Fi");
  bad.step("制御接続");
  bad.end("",{同期経過ms:-1,最大同期間隔ms:"private",応答経過ms:0.5,最大応答間隔ms:Infinity,ログ取得中:1});
  const bt=log.start("BT");
  bt.step("ready");
  bt.end("",times);
  log.start("Wi-Fi").end("",times);
  const rows=(await read()).filter(r=>["通信切断","切断","接続終了"].includes(r.イベント));
  assert.equal(rows.length,5);
  assert.equal(rows[0].理由,"PC_SYNC_DELAYED");
  assert.equal("delayed" in rows[0],false);
  for(const [key,value] of Object.entries(times)) {
    assert.equal(rows[0][key],value);
    for(const row of rows.slice(2)) assert.ok(!(key in row));
  }
  assert.equal(rows[1].同期経過ms,0);
  assert.equal(rows[1].ログ取得中,false);
});

test("BTの音声設定は定型の要求・応答・失敗箇所だけを残す",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("BT");
  trace.bluetooth("connect","ready");
  for(const state of ["mic_on","mic_confirmed","echo_on","echo_timeout","echo_private","受信本文"])
    trace.bluetooth("audio",state);
  const rows=(await read()).filter(r=>r.イベント.startsWith("BT音声設定"));
  assert.deepEqual(rows.map(r=>r.結果),["mic_on","mic_confirmed","echo_on","echo_timeout"]);
  assert.equal(rows.at(-1).失敗箇所,"READY");
  assert.equal(rows.at(-1).レベル,"WARNING");
});

test("BTタイヤ設定の失敗箇所と直前の確認を保存し、未定義の情報を除外する",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("BT");
  trace.bluetooth("connect","version_ok");
  trace.bluetooth("write","wheel_off");
  trace.bluetooth("error","wheel_timeout");
  trace.bluetooth("write","wheel_confirmed");
  trace.bluetooth("connect","ready");
  trace.bluetooth("write","wheel_private");
  trace.bluetooth("write","wheel_rejected");
  const rows=await read();
  const timeout=rows.find(r=>r.理由==="wheel_timeout");
  assert.equal(timeout.失敗箇所,"V4");
  assert.equal(timeout.直前確認,"V4受信");
  const wheel=rows.filter(r=>r.イベント.startsWith("BTタイヤ設定"));
  assert.deepEqual(wheel.map(r=>r.結果),["wheel_off","wheel_confirmed","wheel_rejected"]);
  assert.equal(wheel.at(-1).失敗箇所,"READY");
  assert.equal(wheel.at(-1).直前確認,"タイヤ設定応答");
});

test("BTログ取得の中断箇所と確認間隔は制御開始後だけ記録し、自由文を除外する",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("BT");
  trace.bluetooth("btlogs","interrupted/read/7/420");
  trace.bluetooth("connect","ready");
  for(const value of ["complete/read/1/122","cancelled/select/2/90","interrupted/ping/64/820",
                       "interrupted/ping/65/820","interrupted/read/3/-50","complete/read/1/10/private","情報"])
    trace.bluetooth("btlogs",value);
  const rows=(await read()).filter(r=>r.イベント.startsWith("BTログ取得"));
  assert.deepEqual(rows.map(r=>[r.イベント,r.処理,r.ページ,r.最大確認間隔ms,r.レベル]),[
    ["BTログ取得完了","読み出し",1,122,"INFO"],["BTログ取得取消","ページ指定",2,90,"INFO"],
    ["BTログ取得中断","通信確認",64,820,"WARNING"]]);
  assert.equal(rows.at(-1).失敗箇所,"READY");
});

test("BT 登録の照合は段階だけ記録し、応答データやエラーの本文を残さない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("BT");
  trace.bluetooth("notify","challenge");
  trace.bluetooth("notify","challenge private");
  trace.bluetooth("write","proof_sent");
  trace.bluetooth("write","proof_sent private");
  for(const code of ["registration_or_prepare_failed","write_proof NotSupportedError","early_gatt_disconnect","write_proof private"])
    trace.bluetooth("error",code);
  trace.end();
  const rows=await read();
  assert.deepEqual(rows.filter(r=>r.イベント.includes("照合")).map(r=>r.イベント),["登録照合要求受信","登録照合応答送信"]);
  const errors=rows.filter(r=>r.失敗箇所);
  assert.deepEqual(errors.map(r=>r.理由),["registration_or_prepare_failed","write_proof NotSupportedError","early_gatt_disconnect","通信エラー"]);
  assert.equal(errors[0].直前確認,"照合応答送信");
  assert.doesNotMatch(JSON.stringify(rows),/private/);
});

test("BTは開始応答と書込だけを許可。時刻以外に生の応答や不正な識別子を含めない",async t=>{
  const {log,read}=await fixture(t);
  const trace=log.start("BT");
  trace.bluetooth("connect","notifications_enabled");
  trace.bluetooth("notify","PC1");
  trace.bluetooth("pi","private");
  trace.bluetooth("error","V4_timeout");
  trace.end();
  const other=log.start("Wi-Fi");
  other.step("private",{SSID:"private"});
  other.step("radio",{channel:"private"});
  other.failure(windowsFailure("WFD_PAIRING_RESULT_private"));
  const rows=await read();
  const e=rows.find(r=>r.失敗箇所==="V4");
  assert.equal(e.直前確認,"PC1受信");
  assert.equal(e.理由,"V4_timeout");
  assert.equal(rows.at(-1).理由,"詳細不明");
  assert.equal(failureCode(windowsFailure("Windows のペアリングに失敗しました（0x80070005）。")),"WFD_HRESULT_80070005");
  assert.throws(()=>log.start("private"));
});

test("BTは選択中止と通常切断を警告にせず、照合失敗と意図しない切断を区別する",async t=>{
  const {log,read}=await fixture(t);
  for(const result of ["cancelled","mismatch","paired","registered"]) {
    const c=log.start("BT");
    c.bluetooth("connect","device_selected");
    c.bluetooth("pairing",result);
    if(result==="paired") c.bluetooth("disconnect","gatt_disconnected");
    c.bluetooth("disconnect","established");
    c.end();
  }
  const rows=await read();
  assert.deepEqual(rows.filter(r=>r.失敗箇所).map(r=>[r.失敗箇所,r.理由]),
                   [["BT","mismatch"],["GATT","gatt_disconnected"]]);
});
test("並行通知もファイルを直列更新し保存は2世代まで",async t=>{
  const limit=1024;
  const {log,read,directory}=await fixture(t,{limit});
  for(let n=0;n<22;n++){
    const c=log.start("Wi-Fi");
    c.step("IP取得");
    c.failure({code:"ECONNREFUSED"});
  }
  const rows=await read();
  assert.equal(rows.at(-1).直前確認,"IP取得");
  assert.equal(rows.at(-1).失敗箇所,"TCP");
  assert.ok((await read("piecar-connection.prev.jsonl")).length);
  const files=await fs.readdir(directory);
  assert.equal(files.length,2);
  for(const name of files) assert.ok((await fs.stat(path.join(directory,name))).size<=limit);
});

test("保存不能が続いても制御処理を止めず、例外の本文を出さない",async t=>{
  const {directory}=await fixture(t);
  const denied=path.join(directory,"private");
  await fs.writeFile(denied,"private");
  const log=createConnectionLog({directory:denied});
  const warn=t.mock.method(console,"warn",()=>{});
  const c=log.start("Wi-Fi");
  c.step("TCP接続");
  c.end();
  await log.flush();
  assert.equal(warn.mock.callCount(),1);
  assert.doesNotMatch(warn.mock.calls[0].arguments.join(""),/private/);
  assert.equal(await fs.readFile(denied,"utf8"),"private");
});
