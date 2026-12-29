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

test("PowerShell の出力から実際の PC 接続ログまでを無線なしで検査する",{
  skip:process.platform!=="win32" && "Windows PowerShell が必要",
},async t=>{
  const {execFileSync}=require("node:child_process");
  const powershell=path.join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe");
  const source="& ([scriptblock]::Create([IO.File]::ReadAllText((Join-Path $PWD 'tests/connect_flow.ps1'),[Text.Encoding]::UTF8)))";
  const cases=JSON.parse(execFileSync(powershell,["-NoProfile","-NonInteractive","-Command",source],
    {cwd:path.resolve(__dirname,".."),windowsHide:true,encoding:"utf8",timeout:30000}));
  const expected={failed:"WFD_PAIRING_RESULT_Failed",unstable:"WFD_CHANNEL_UNSTABLE",
                  authTimeout:"WFD_AUTHENTICATION_TIMEOUT",authFailure:"WFD_AUTHENTICATION_FAILURE",
                  existingUnstable:"WFD_CHANNEL_UNSTABLE",savedUnstable:"WFD_CHANNEL_UNSTABLE",
                  twice:"WFD_CHANNEL_UNSTABLE",changedPeer:"WFD_PEER_CHANGED",lostRegistration:"WFD_PEER_CHANGED",
                  missing:"WFD_NOT_FOUND"};
  assert.equal(cases.length,18);
  for(const item of cases) {
    const {log,read}=await fixture(t);
    const trace=log.start("Wi-Fi"), error=expected[item.name];
    const feed=discoveryMessages(()=>{},undefined,undefined,trace.step);
    const pairs=feed(item.wire+"\n");
    const paired=["fresh","offline","roaming","failed","authTimeout","authFailure","midScan"].includes(item.name);
    assert.equal(item.calls,paired?1:0,item.name);
    if(item.name==="missing") {
      assert.equal(item.scans,10);
      assert.ok(item.wait>80000 && item.wait<=88000);
    } else if(["roaming","existingRoam","savedRoam","changedPeer","lostRegistration","midScan","twice"].includes(item.name)) {
      assert.equal(item.scans,2,item.name);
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
