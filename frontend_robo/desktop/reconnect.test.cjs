"use strict";

const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const os=require("node:os");
const {EventEmitter}=require("node:events");
const {createRoboBluetoothReconnect,roboTransientBluetooth}=require("./reconnect.js");
const {createConnectionJournal,installBluetoothLog}=require("./connection-log.cjs");

test("再接続の予約は同じ機器の1件限り。機器IDの変更、非表示、選び直しで前の予約を無効にする",()=>{
  const device={id:"A"},other={id:"A"},fires=[];
  let hidden=false,stopped=0;
  const retry=createRoboBluetoothReconnect({
    hidden:()=>hidden,defer:(fn,ms)=>{fires.push(fn);return ms;},clear:()=>{},
  });
  const schedule=d=>retry.schedule(d,assert.fail,()=>stopped++);
  assert.equal(schedule(device),null);
  retry.select(device);
  assert.equal(schedule(other),null);
  assert.equal(schedule(device).seconds,4);
  assert.equal(schedule(device),null);
  retry.select(other);
  fires.shift()();
  assert.equal(stopped,0);
  assert.equal(schedule(other).seconds,4);
  other.id="B";
  fires.shift()();
  assert.equal(stopped,1);
  assert.equal(schedule(other),null);
  retry.select(other);
  assert.equal(schedule(other).seconds,4);
  hidden=true;
  fires.shift()();
  assert.equal(stopped,2);
  assert.equal(schedule(other),null);
});

test("認証・許可・照合の問題は通信断と区別。再接続で新しいペアリングを始めない",()=>{
  for(const message of ["pairing rejected","authorization required","not permitted","encryption needed",
    "権限が必要です","認証に失敗しました","アクセス拒否","ペアリングされていません"])
    assert.equal(roboTransientBluetooth(new DOMException(message,"NetworkError")),false,message);
  for(const name of ["NotAllowedError","NotFoundError","SecurityError","AbortError"])
    assert.equal(roboTransientBluetooth(new DOMException("disconnected",name)),false);
  assert.equal(roboTransientBluetooth(new Error("GATT disconnected")),true);
  assert.equal(roboTransientBluetooth(new DOMException("GATT is not connected","InvalidStateError")),true);
  assert.equal(roboTransientBluetooth(new DOMException("operation","InvalidStateError")),false);
});

test("リモコン3機種の接続記録は機種別。到達点、再試行の待ち時間、成功と切断を読み分ける",async t=>{
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),"aidiy-bt-log-"));
  t.after(async()=>{
    for(const file of await fs.readdir(directory)) await fs.unlink(path.join(directory,file));
    await fs.rmdir(directory);
  });
  assert.throws(()=>createConnectionJournal("unknown",{directory}));
  for(const [kind,handshake,last] of [
    ["piecar",[["connect","notifications_enabled"],["notify","PC1"]],"V4受信"],
    ["tinybit",[["connect","notifications_enabled"],["notify","TB9"],["connect","version_ok"],["connect","stopped"]],"XK受信"],
    ["esp32dsp",[["connect","display_check"],["connect","display_version"]],"表示版3確認"],
  ]){
    let now=0;
    const log=createConnectionJournal(kind,{directory,clock:()=>now});
    const ipcMain=new EventEmitter(),win=new EventEmitter();
    installBluetoothLog({kind,ipcMain,win,trusted:e=>e==="main"},log);
    const send=(...args)=>ipcMain.emit("BT記録","main",...args);
    ipcMain.emit("BT記録","foreign","connect","select");
    send("connect","device_selected");
    send("connect","gatt_connected");
    now+=87;
    send("error","gatt_connected NetworkError");
    send("retry","4");
    send("end");
    now+=4000;
    send("connect","device_selected");
    send("connect","gatt_connected");
    send("connect","service_found");
    send("connect","characteristics_found");
    for(const marker of handshake)send(...marker);
    send("connect","ready");
    ipcMain.emit("BT記録","foreign","end");
    send("retry","987");
    send("connect","private");
    send("notify","private");
    send("error","private");
    send("disconnect","gatt_disconnected");
    win.emit("closed");
    await log.flush();
    const text=await fs.readFile(path.join(directory,kind+"-connection.jsonl"),"utf8");
    assert.doesNotMatch(text,/private|機器選択"|987000/);
    const rows=text.trim().split("\n").map(JSON.parse);
    assert.equal(rows.filter(r=>r.イベント==="接続開始").length,2);
    assert.ok(rows.every(r=>r.通信==="BT" && r.機器名==="PC" && Number.isFinite(Date.parse(r.時刻))));
    const failed=rows.filter(r=>r.失敗箇所);
    assert.deepEqual(failed.map(r=>[r.失敗箇所,r.理由,r.段階ms,r.直前確認]),[
      ["GATT","gatt_connected NetworkError",87,"GATT接続"],
      ["READY","通信エラー",0,last],["READY","gatt_disconnected",0,last],
    ]);
    assert.deepEqual(rows.filter(r=>r.イベント==="再接続待ち").map(r=>r.再試行までms),[4000]);
    assert.equal(rows.at(-1).イベント,"切断");
  }
});
