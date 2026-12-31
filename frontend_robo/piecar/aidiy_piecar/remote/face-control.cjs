"use strict";

const {readFile}=require("node:fs/promises");
const {createHash}=require("node:crypto");
const path=require("node:path");

// ESP32DSP 収録の pico facefinder (MIT)。PC から送るのはオンにする時だけ。
const FORMAT="pico-v1";
const MODEL=path.resolve(__dirname,"../../../esp32dsp/aidiy_esp32dsp/firmware/assets/facefinder.bin");
const SHA="d8014993e7298c7b1865d1f8b855d6dbf4ec5c808bf879e2091ab6837abf90cd";
const STALE=650, TURN_CLEARANCE=25;
const TOO_CLOSE="正面の距離が25 cm未満";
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

function obstacle(data,positioning=false,byVoice=false) {
  if(!data || data.試用中 || data.強制停止中 || !byVoice && !data.映像確認 || data.停止理由) return "車体・映像を確認";
  if(data.ライン?.length!==5 || data.ライン.some(n=>n!==0 && (!byVoice || n!==1))) return "ライン検出または未取得";
  if(positioning) return "";
  if(data.角度!==0 || data.角度変更中) return "距離計を正面へ";
  // 距離計の欠測は標準の微速対象。古い測定値と矛盾したデータは利用しない。
  if(byVoice && data.距離===null && data.経過時間===null) return "";
  if(!Number.isFinite(data.距離) || !Number.isFinite(data.経過時間) || data.経過時間>500) return "距離未取得";
  // 音声の単発操縦は標準の近接判定。追従・巡回のための余裕は車載操縦にだけ適用する。
  if(byVoice) return "";
  if(data.近接 || data.距離<TURN_CLEARANCE) return TOO_CLOSE;
  return "";
}

const signs=new Map([[-2,"上"],[-1,"左"],[0,"なし"],[1,"右"],[2,"下"]]);

// PC は確認済みの画像番号と指差しを通知する。進路も出力も車載モジュールが決める。
function faceControl({control,write,focused,prepare,remove,fail,onPilot,audioReady=()=>false,startHands,lowPower=.10,clock=()=>performance.now(),model=readModel}) {
  let serial=0, enabled=false, pending=false, closed=false, label="";
  let shown=0, used=0, waiting, noticeUntil=0, generation=0;
  let automatic=false, installing=null, removing=null, sending=false, firstDetection=null;
  // 保留中も選択と解析は維持し、操縦用の登録と観測は再度の明示操作まで開始しない。
  let holding="", voiceOnly=false;
  let following=true, gestures=true, hands=null;
  const frames=new Map();
  const valid=frame=>frame && frame.serial===serial && clock()-frame.at<STALE;
  let imageAt;
  const available=()=>enabled ? valid(frames.get(shown)) : imageAt!==undefined && clock()-imageAt<STALE;
  const busy=()=>!!(installing || removing);
  const engaged=()=>automatic || !!installing;
  // 顔の検出は車体側。PCのワーカーは自律操縦と解析オプションが両方オンの間だけ動かす。
  function updateHands(selected) {
    if(selected && gestures && !voiceOnly) {
      if(!hands && startHands) {
        try {hands=startHands();} catch {hands=null;}
      }
      return;
    }
    const previous=hands;
    hands=null;
    for(const frame of frames.values()) frame.point=null;
    previous?.close();
  }
  function setSelection(selected) {
    onPilot?.(selected);
    updateHands(selected);
  }
  function gesture(on) {
    if(closed || voiceOnly || typeof on!=="boolean") return false;
    gestures=on;
    updateHands(automatic || !!holding);
    return true;
  }
  function follow(on) {
    if(closed || voiceOnly || typeof on!=="boolean") return false;
    following=on;
    return true;
  }
  function detect(id,jpeg,publish) {
    const worker=hands;
    if(!worker) return publish(null);
    worker.detect(id,jpeg,point=>publish(hands===worker ? point : null));
  }
  function clearHold() {
    if(!holding) return;
    holding="";
    setSelection(false);
  }
  function disarm(reason="自律操縦を解除",stopCommand="停止",keepSelection=false) {
    firstDetection?.(false);
    if(!keepSelection) clearHold();
    const emergency=stopCommand==="強制停止";
    if(emergency) void control.command({命令:"強制停止"});
    if(removing) return removing;
    if(!engaged()) return Promise.resolve(true);
    ++generation;
    if(keepSelection && automatic && !control.status().locked) holding=reason || "保護停止";
    const voiceStop=voiceOnly;
    automatic=voiceOnly=false;
    if(!holding) setSelection(false);
    clearTimeout(waiting);
    const upload=installing;
    label=reason;
    noticeUntil=clock()+2000;
    // stop は検証中の候補や操縦も先に中断する。カタログの変更は停止応答の後だけ。
    removing=(async()=>{
      try {
        if(emergency) return true; // ロック中は変更禁止。切断時にこの接続の登録を破棄。
        if(voiceStop) return await control.command({命令:stopCommand});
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
  function stopTracking(keepVoice=false) {
    const stopped=keepVoice && voiceOnly ? Promise.resolve(true) : disarm();
    const notify=enabled;
    enabled=pending=false;
    frames.clear();
    used=noticeUntil=0;
    label=voiceOnly ? "音声指示待ち" : "";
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
    if(!on) return stopTracking(true);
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
      if(!voiceOnly) label="顔検出を準備中";
      return true;
    } catch {
      if(ticket===serial) label="顔検出データを確認できません";
      return false;
    } finally { if(ticket===serial) pending=false; }
  }
  function pilotBlock(state,byVoice=false) {
    if(!state.pilotAvailable) return "車載の自律操縦に未対応";
    if(frames.get(shown)?.state===2) return "複数の顔を検出";
    if(state.locked || state.updating || state.resetting || state.pointing || state.motion!=="停止")
      return "車体の停止を確認";
    return obstacle(state.telemetry,!byVoice && state.telemetry?.角度!==0,byVoice);
  }
  // 画像認識の有効化だけでは操縦しない。切り替え後の判定付き画像をPCが表示するまで待つ。
  function startTrackingForPilot() {
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>finish(false),5000);
      function finish(ready) {
        if(firstDetection!==finish) return;
        firstDetection=null;
        clearTimeout(timeout);
        resolve(ready);
      }
      firstDetection=finish;
      track(true).then(ok=>{if(!ok) finish(false);},()=>finish(false));
    });
  }
  function waitForVoice() {
    // 顔・指差しの表示は残し、車載の追従と巡回は起動しない。
    holding="";
    automatic=voiceOnly=true;
    setSelection(true);
    label="音声指示待ち";
    return true;
  }
  async function pilot(on,holdOnly=false,analyze=gestures,byVoice=false,followFaces=following) {
    if(on===false) return disarm();
    if(closed || on!==true || automatic || holding || busy() || firstDetection || pending || !focused()) return false;
    if(typeof analyze!=="boolean" || typeof followFaces!=="boolean" || (byVoice && !audioReady())) return false;
    gestures=!byVoice && analyze;
    following=!byVoice && followFaces;
    const near=TOO_CLOSE;
    if(!enabled && !byVoice) {
      const blocked=pilotBlock(control.status(),byVoice);
      if(blocked && (blocked!==near || !audioReady())) return false;
      holdOnly=holdOnly || blocked===near;
      if(!await startTrackingForPilot()) return false;
    }
    if(closed || !focused() || (byVoice ? imageAt===undefined : !available())) return false;
    const reason=pilotBlock(control.status(),byVoice);
    // 表示後に距離が変わっても、操縦保留を選んだ操作で車輪を動かさない。
    if(holdOnly || reason===near) {
      if(!audioReady() || (reason && reason!==near)) return false;
      holding=reason || "操縦保留を選択";
      setSelection(true);
      return true;
    }
    if(reason) { label=reason;return false; }
    if(byVoice) return audioReady() && waitForVoice();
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
      setSelection(true);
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
  const pause=reason=>disarm(reason,"停止",true);
  async function changeVoiceMode(on) {
    if(closed || busy() || firstDetection) return false;
    if(!automatic || voiceOnly===on) return true;
    // 操縦の切替で二つの発行元を重ねない。音声から追従へ戻すときも勝手に発進させない。
    if(!await pause("再開は自律操縦をオフ→オン")) return false;
    if(on && holding && !closed && focused() && available() && audioReady() &&
        !pilotBlock(control.status(),true)) return waitForVoice();
    return !closed;
  }
  async function voiceCommand(operation,onMotion,confirmed) {
    if(closed || (!voiceOnly && !holding)) return null;
    if(operation==="停止") {
      const ok=await control.command({命令:"停止"});
      if(ok) confirmed?.();
      return ok ? "停止しました。" : "停止を確認できません。";
    }
    const state=control.status(), data=state.telemetry;
    if(operation==="状態確認") {
      if(data?.角度!==0 || data.角度変更中 || !Number.isFinite(data.距離) ||
          !Number.isFinite(data.経過時間) || data.経過時間>500) return "前方の距離を確認できません。";
      confirmed?.();
      return "前方の距離は約"+Math.round(data.距離)+"センチです。";
    }
    if(!["左回転","右回転","前進"].includes(operation)) return null;
    if(!automatic || !voiceOnly || holding || busy() || !focused() || imageAt===undefined ||
        pilotBlock(state,true) || !audioReady())
      return "安全を確認できないので動きません。";
    // AI は一手だけを選ぶ。実行時の新しい観測で判定し、失効時は再試行しない。
    if(!Number.isFinite(lowPower) || lowPower<=0) return "低速の設定を確認してください。";
    const power=Math.min(.30,lowPower);
    const step={命令:"操縦",左輪推力:operation==="左回転"?-power:power,
      右輪推力:operation==="右回転"?-power:power,操縦秒数:operation==="前進" ? .10 : .16};
    onMotion?.(step.操縦秒数);
    const ok=await control.observe({指示:true}).実行(step);
    if(ok) confirmed?.();
    if(ok && (state.wheels===false || control.status().wheels===false))
      return "タイヤはオフです。"+operation+"の指令を確認しました。";
    return ok ? operation+"の指示を送りました。" : "車体の操作を確認できません。";
  }
  function watch() {
    clearTimeout(waiting);
    const remaining=STALE-(clock()-frames.get(shown).at);
    waiting=setTimeout(()=>void pause("映像の期限切れ・停止"),Math.max(0,remaining));
  }
  function receive(id,face,at) {
    if(!enabled) return null;
    if(face?.serial!==serial) return null;
    if(face.state===3) { void stopTracking(true);label="車体の顔検出エラー";return null; }
    const frame={...face,at:at-face.age};
    if(!gestures || !(automatic || holding)) frame.point=null;
    frames.set(id,frame);
    if(frames.size>24) frames.delete(frames.keys().next().value);
    return frame;
  }
  function displayed(id,at) {
    if(id<=shown) return;
    const frame=frames.get(id);
    if(!frame && !Number.isFinite(at) && !enabled) return;
    shown=id;
    imageAt=frame?.at ?? at;
    if(!enabled) return;
    if(firstDetection && valid(frame)) firstDetection(focused());
    if(voiceOnly) {
      if(!focused() || frame?.state===2) void pause("画面または顔を確認・停止");
      return;
    }
    // 判定なしの画像も表示済みにする。直前の顔を操縦に使わない。
    if(!frame) {
      if(engaged()) void pause("顔判定なし・停止");
      else if(clock()>=noticeUntil && label!=="顔検出を準備中") label="顔の判定待ち";
      return;
    }
    if(!engaged()) {
      if(clock()>=noticeUntil) label=frame.state===2?"複数の顔を検出":frame.box?"顔を検出":"顔を探索中";
      return;
    }
    if(!valid(frame) || !focused() || frame.state===2) return void pause("画面または顔を確認・停止");
    if(automatic) watch();
  }
  function observe() {
    if(!automatic) return;
    const state=control.status();
    // 車輪と連動した測距の間は角度変更を手動操作と取り違えない。
    const reason=obstacle(state.telemetry,!voiceOnly || state.telemetry?.操縦連動,voiceOnly);
    if(reason || !focused() || !voiceOnly && !available() || state.locked || state.updating || state.resetting)
      return void pause((reason || "表示を確認")+"・停止");
    if(voiceOnly) return;
    const id=state.sampledFrame;
    if(sending || state.pointing || id!==shown || id<=used) return;
    const ticket=generation;
    used=id;
    sending=true;
    const sign=signs.get(frames.get(id).point) ?? "未取得";
    void control.pilotObservation(id,sign,Math.min(.30,lowPower),following,gestures).then(result=>{
      if(ticket!==generation || !result) return;
      if(!result.稼働) void pause(result.表示);
      else label=result.表示;
    }).catch(()=>{
      if(ticket===generation) void pause("操縦の応答を確認できず停止");
    }).finally(()=>{sending=false;});
  }
  return {
    track,pilot,gesture,follow,detect,observe,receive,displayed,stopTracking,changeVoiceMode,voiceCommand,
    async pauseForMedia(camera) {
      if(closed || !await pause("入力切替・再開は自律操縦をオフ→オン")) return false;
      if(camera) {
        frames.clear();
        shown=used=0;
        imageAt=undefined;
      }
      return !closed;
    },
    command(cmd) {
      if(firstDetection) {
        if(!["停止","全体停止","強制停止"].includes(cmd?.命令)) return false;
        firstDetection(false);
      }
      if(holding) {
        if(!["停止","全体停止","強制停止"].includes(cmd?.命令)) return false;
        if(cmd.命令!=="停止" || focused()) clearHold();
        return control.command(cmd);
      }
      if(!engaged() && !removing) return control.command(cmd);
      if(cmd?.命令==="停止" && !focused()) return pause("画面を離れたため停止");
      if(automatic && !voiceOnly && cmd?.命令==="角度を指定" && !sending) return control.command(cmd);
      const stop=["停止","全体停止","強制停止"].includes(cmd?.命令);
      const stopped=disarm("手動操作・自律操縦解除",stop ? cmd.命令 : "停止");
      return stop ? stopped : false;
    },
    status() {
      const selected=automatic || !!holding;
      const state=!selected && control.status();
      const blocked=state ? pilotBlock(state) : "";
      const voiceBlocked=state ? pilotBlock(state,true) : "";
      return {enabled,pending:pending || !!firstDetection || busy(),ready:!!available(),automatic:selected,voiceOnly,
        following,gestures,hands:selected && gestures && !voiceOnly ? hands?.state ?? "unavailable" : undefined,
        voice:{blocked:voiceBlocked,canHold:false},
        holding,label:holding ? "操縦保留・"+holding : label,blocked,canHold:blocked===TOO_CLOSE && audioReady()};
    },
    close(){
      closed=true;
      firstDetection?.(false);
      generation++;
      clearTimeout(waiting);
      automatic=voiceOnly=enabled=pending=false;
      holding="";
      setSelection(false);
      frames.clear();
    },
  };
}

module.exports={FORMAT,readModel,readFaces,obstacle,faceControl};
