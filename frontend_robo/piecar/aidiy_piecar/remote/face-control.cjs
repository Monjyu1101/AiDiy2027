"use strict";

const {readFile}=require("node:fs/promises");
const {createHash}=require("node:crypto");
const path=require("node:path");

// ESP32DSP 収録の pico facefinder (MIT)。PC から送るのはオンにする時だけ。
const FORMAT="pico-v1";
const MODEL=path.resolve(__dirname,"../../../esp32dsp/aidiy_esp32dsp/firmware/assets/facefinder.bin");
const SHA="d8014993e7298c7b1865d1f8b855d6dbf4ec5c808bf879e2091ab6837abf90cd";
const STALE=650, TURN_CLEARANCE=25;
async function readModel() {
  const model=await readFile(MODEL);
  if(model.length!==239632 || createHash("sha256").update(model).digest("hex")!==SHA)
    throw Error("顔検出データを確認できません。");
  return model;
}

function readFaces(bytes) {
  const serial=bytes.readUInt32BE(0), state=bytes.readUInt16BE(4);
  const x=bytes.readUInt16BE(6), y=bytes.readUInt16BE(8);
  const w=bytes.readUInt16BE(10), h=bytes.readUInt16BE(12), age=bytes.readUInt16BE(14);
  const found=state===1 || state===2;
  if(!serial || state>3 || (found ? !w || !h || x+w>10000 || y+h>10000 : x || y || w || h))
    throw Error("顔の検出範囲が不正です。");
  return {serial,state,age,box:found?{x:x/10000,y:y/10000,w:w/10000,h:h/10000}:null};
}

function obstacle(data,positioning=false) {
  if(!data || data.試用中 || data.強制停止中 || !data.映像確認 || data.停止理由) return "車体・映像を確認";
  if(data.ライン?.length!==5 || data.ライン.some(n=>n!==0)) return "ライン検出または未取得";
  if(positioning) return "";
  if(data.角度!==0 || data.角度変更中) return "距離計を正面へ";
  if(!Number.isFinite(data.距離) || !Number.isFinite(data.経過時間) || data.経過時間>500) return "距離未取得";
  if(data.近接 || data.距離<TURN_CLEARANCE) return "正面の距離が25 cm未満";
  return "";
}

const signs=new Map([[-2,"上"],[-1,"左"],[0,"なし"],[1,"右"],[2,"下"]]);

// PC は確認済みの画像番号と指差しを通知する。進路も出力も車載モジュールが決める。
function faceControl({control,write,focused,prepare,remove,fail,lowPower=.30,clock=()=>performance.now(),model=readModel}) {
  let serial=0, enabled=false, pending=false, closed=false, label="";
  let shown=0, used=0, waiting, noticeUntil=0, generation=0;
  let automatic=false, installing=null, removing=null, sending=false;
  const frames=new Map();
  const valid=frame=>frame && frame.serial===serial && clock()-frame.at<STALE;
  const available=()=>enabled && valid(frames.get(shown));
  const busy=()=>!!(installing || removing);
  const engaged=()=>automatic || !!installing;
  function disarm(reason="自動操縦を解除",emergency=false) {
    if(emergency) void control.command({命令:"強制停止"});
    if(removing) return removing;
    if(!engaged()) return Promise.resolve(true);
    ++generation;
    automatic=false;
    clearTimeout(waiting);
    const upload=installing;
    label=reason;
    noticeUntil=clock()+2000;
    // stop は検証中の候補や走行も先に中断する。カタログの変更は停止応答の後だけ。
    removing=(async()=>{
      try {
        if(emergency) return true; // ロック中は変更禁止。切断時にこの接続の登録を破棄。
        if(!await control.pausePilot()) throw Error("stop");
        if(upload) await upload.catch(()=>{});
        if(closed || control.status().locked) return false;
        if(!await control.removePilot(remove)) throw Error("remove");
        return true;
      } catch {
        if(!closed && !control.status().locked) fail("操縦の解除を確認できないため切断しました");
        return false;
      }
    })().finally(()=>{removing=null;});
    return removing;
  }
  function stopTracking() {
    const stopped=disarm();
    const notify=enabled;
    enabled=pending=false;
    frames.clear();
    shown=used=noticeUntil=0;
    label="";
    serial++;
    if(notify && !closed) {
      const bytes=Buffer.alloc(5);
      bytes.writeUInt32BE(serial);
      write(bytes);
    }
    return stopped;
  }
  async function track(on) {
    if(closed || typeof on!=="boolean") return false;
    if(!on) return stopTracking();
    if(!focused() || enabled || pending || busy()) return false;
    const ticket=++serial;
    pending=true;
    try {
      const bytes=await model();
      if(ticket!==serial || closed || !focused()) return false;
      const header=Buffer.alloc(5);
      header.writeUInt32BE(serial);
      header[4]=1;
      write(Buffer.concat([header,bytes]));
      enabled=true;
      label="顔検出を準備中";
      return true;
    } catch {
      if(ticket===serial) label="顔検出データを確認できません";
      return false;
    } finally { if(ticket===serial) pending=false; }
  }
  function pilotBlock(state) {
    if(!state.pilotAvailable) return "車載の自動操縦に未対応";
    if(frames.get(shown)?.state===2) return "複数の顔を検出";
    if(state.locked || state.updating || state.resetting || state.pointing || state.motion!=="停止")
      return "車体の停止を確認";
    return obstacle(state.telemetry,state.telemetry?.角度!==0);
  }
  async function pilot(on) {
    if(on===false) return disarm();
    if(closed || on!==true || automatic || busy() || !available() || !focused()) return false;
    const reason=pilotBlock(control.status());
    if(reason) { label=reason;return false; }
    const ticket=++generation;
    const validStart=()=>ticket===generation && !closed && focused() && available() &&
      frames.get(shown).state!==2;
    label="操縦モジュールを転送・試験中";
    const upload=installing=control.installPilot(prepare,validStart);
    try {
      const result=await upload;
      if(!validStart() || !result?.version || result.state!=="updated") throw Error("unconfirmed");
      used=shown;
      automatic=true;
      label="車載モジュール起動・観測待ち";
      watch();
      return true;
    } catch {
      if(ticket===generation && !closed) await disarm("操縦モジュールを起動できません");
      return false;
    } finally {
      if(installing===upload) installing=null;
    }
  }
  function watch() {
    clearTimeout(waiting);
    const remaining=STALE-(clock()-frames.get(shown).at);
    waiting=setTimeout(()=>void disarm("映像の期限切れ・停止"),Math.max(0,remaining));
  }
  function receive(id,face,at) {
    if(!enabled || face?.serial!==serial) return null;
    if(face.state===3) { void stopTracking();label="車体の顔検出エラー";return null; }
    frames.set(id,{...face,at:at-face.age});
    if(frames.size>24) frames.delete(frames.keys().next().value);
    return face;
  }
  function displayed(id) {
    if(!enabled || id<=shown) return;
    shown=id;
    const frame=frames.get(id);
    // 判定なしの画像も表示済みにする。直前の顔を操縦に使わない。
    if(!frame) {
      if(engaged()) void disarm("顔判定なし・停止");
      else if(clock()>=noticeUntil && label!=="顔検出を準備中") label="顔の判定待ち";
      return;
    }
    if(!engaged()) {
      if(clock()>=noticeUntil) label=frame.state===2?"複数の顔を検出":frame.box?"顔を検出":"顔を探索中";
      return;
    }
    if(!valid(frame) || !focused() || frame.state===2) return void disarm("画面または顔を確認・停止");
    if(automatic) watch();
  }
  function observe() {
    if(!automatic) return;
    const state=control.status();
    const reason=obstacle(state.telemetry,true);
    if(reason || !focused() || !available() || state.locked || state.updating || state.resetting)
      return void disarm((reason || "表示を確認")+"・停止");
    const id=state.sampledFrame;
    if(sending || state.pointing || id!==shown || id<=used) return;
    const ticket=generation;
    used=id;
    sending=true;
    const sign=signs.get(frames.get(id).point) ?? "未取得";
    void control.pilotObservation(id,sign,Math.min(.30,lowPower)).then(result=>{
      if(ticket!==generation || !result) return;
      if(!result.稼働) void disarm(result.表示);
      else label=result.表示;
    }).catch(()=>{
      if(ticket===generation) void disarm("操縦の応答を確認できず停止");
    }).finally(()=>{sending=false;});
  }
  return {
    track,pilot,observe,receive,displayed,stopTracking,
    command(cmd) {
      if(!engaged() && !removing) return control.command(cmd);
      if(automatic && cmd?.命令==="角度を指定" && !sending) return control.command(cmd);
      const emergency=cmd?.命令==="強制停止";
      const stopped=disarm("手動操作・自動操縦解除",emergency);
      return ["停止","全体停止","強制停止"].includes(cmd?.命令) ? stopped : false;
    },
    status:()=>({enabled,pending:pending || busy(),ready:!!available(),automatic,label,
      blocked:enabled && !automatic ? pilotBlock(control.status()) : ""}),
    close(){
      closed=true;
      generation++;
      clearTimeout(waiting);
      automatic=enabled=pending=false;
      frames.clear();
    },
  };
}

module.exports={FORMAT,readModel,readFaces,obstacle,faceControl};
