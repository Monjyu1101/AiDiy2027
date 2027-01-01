"use strict";

const {readFile}=require("node:fs/promises");
const {createHash}=require("node:crypto");
const {setTimeout:delay}=require("node:timers/promises");
const {scanAngles,scanSonar,centerSonar,reading}=require("./sonar-scan.cjs");
const {directions,singleStep,defaultSpeeds}=require("./wheels.js");
const path=require("node:path");

// ESP32DSP 収録の pico facefinder (MIT)。PC から送るのはオンにする時だけ。
const FORMAT="pico-v2";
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
  if(!serial || state>4 || (found ? !w || !h || x+w>10000 || y+h>10000 : x || y || w || h))
    throw Error("顔の検出範囲が不正です。");
  return {serial,state,age,box:found?{x:x/10000,y:y/10000,w:w/10000,h:h/10000}:null};
}

function obstacle(data,positioning=false,byVoice=false) {
  if(!data || data.試用中 || data.強制停止中 || !byVoice && !data.映像確認 || data.停止理由) return "車体・映像を確認";
  // 黒線や欠測は通常の微速対象。配列の破損だけは保護停止する。
  if(!Array.isArray(data.ライン) || data.ライン.length!==5 ||
     data.ライン.some(n=>n!==0 && n!==1 && n!==null)) return "床面センサーの形式が不正です";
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
function faceControl({control,write,focused,prepare,remove,fail,onPilot,audioReady=()=>false,startHands,lowPower=defaultSpeeds.低速/100,clock=()=>performance.now(),model=readModel,preferences={}}) {
  let serial=0, visual=false, pending=false, closed=false, label="";
  let shown=0, used=0, waiting, noticeUntil=0, generation=0;
  let automatic=false, installing=null, removing=null, sending=false, firstDetection=null;
  // 保留中も選択と解析は維持し、操縦用の登録と観測は再度の明示操作まで開始しない。
  let holding="", voiceOnly=false, canSwitchToVoice=false;
  let following=preferences.follow!==false, gestures=preferences.gestures!==false, hands=null;
  let voiceSelected=preferences.mode==="AI自律", repeat=preferences.repeat===true;
  let speed=preferences.speed??1, speaker=preferences.speaker===true;
  let scanning=null,order=0,operating=false,rangeWait;
  let submitted=Promise.resolve(), changingOption=false;
  // 変更ごとに全項目を一組で送り、車体が確認した切替番号と映像を照合する。
  // 設定の応答待ちがあっても停止はこの列を通さない。
  function syncSettings(active=automatic) {
    const params={前進速度:["微速","低速","中速","高速"][speed],PC再生:speaker,自律操縦:active,
      顔追従:!voiceSelected && following,ジェスチャー操作:!voiceSelected && gestures,
      音声解析:voiceSelected ? "AI自律" : "オフ",反復継続:voiceSelected && repeat};
    const ticket=generation;
    submitted=submitted.then(async()=>{
      if(closed || control.status().locked || active && ticket!==generation) return null;
      const result=await control.setRemote(params);
      if(!result && !closed && !control.status().locked && (!active || ticket===generation)) throw Error();
      return result;
    }).catch(()=>{
      if(!closed && !control.status().locked && (!active || ticket===generation))
        fail("車体のリモコン設定を確認できないため切断しました");
      return null;
    });
    return submitted;
  }
  async function preference(key,value) {
    if(closed) return false;
    if(key==="接続前設定") {
      if(automatic || holding || busy() || ![0,1,2,3].includes(value?.speed) ||
         !["オフ","AI自律"].includes(value.mode) ||
         ![value.speaker,value.repeat,value.follow,value.gestures].every(v=>typeof v==="boolean")) return false;
      ({speed,speaker,repeat,follow:following,gestures}=value);
      voiceSelected=value.mode==="AI自律";
    } else if(key==="前進速度" && Number.isInteger(value) && value>=0 && value<=3) speed=value;
    else if(key==="PC再生" && typeof value==="boolean") speaker=value;
    else if(key==="反復継続" && typeof value==="boolean") repeat=value;
    else return false;
    return !!await syncSettings(automatic || pending || !!installing);
  }
  const frames=new Map();
  const valid=frame=>frame && frame.serial===serial && clock()-frame.at<STALE;
  let imageAt;
  const available=()=>visual ? valid(frames.get(shown)) : imageAt!==undefined && clock()-imageAt<STALE;
  const busy=()=>!!(installing || removing || pending || changingOption);
  const engaged=()=>automatic || !!installing;
  // 顔の検出は車体側。PCのワーカーは自律操縦と解析オプションが両方オンの間だけ動かす。
  function updateHands(selected) {
    if(selected && automatic && gestures && !voiceOnly) {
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
  async function gesture(on) {
    if(closed || voiceSelected || busy() || typeof on!=="boolean") return false;
    changingOption=true;
    gestures=on;
    if(!on) updateHands(false);
    try {
      if(!await syncSettings()) return false;
      // 車体は切替時に旧判定を破棄する。応答待ちに受け取った画像も操縦へ回さない。
      used=Math.max(used,shown,...frames.keys());
      updateHands(automatic);
      return true;
    } finally { changingOption=false; }
  }
  async function follow(on) {
    if(closed || voiceSelected || busy() || typeof on!=="boolean") return false;
    if(automatic && following!==on) {
      // 観測方式を変える前に旧操縦を停止。明示的な変更中でも停止・画面移動を優先する。
      const ticket=generation+1;
      if(!await disarm("顔追従の切替") || generation!==ticket || closed || !focused()) return false;
      following=on;
      return pilot(true,false,gestures,false,on);
    }
    following=on;
    return !!await syncSettings();
  }
  function detect(id,jpeg,publish) {
    const worker=hands;
    if(!worker) return publish(null);
    worker.detect(id,jpeg,point=>publish(hands===worker ? point : null));
  }
  function clearHold() {
    if(!holding) return;
    holding="";
    canSwitchToVoice=false;
    setSelection(false);
  }
  function disarm(reason="自律操縦を解除",stopCommand="停止",keepSelection=false,permitVoice=false) {
    rangeWait=undefined;
    if(scanning && stopCommand==="停止") stopCommand="全体停止";
    firstDetection?.(false);
    if(!keepSelection) clearHold();
    canSwitchToVoice=permitVoice;
    const emergency=stopCommand==="強制停止";
    if(emergency) void control.command({命令:"強制停止"});
    ++generation;
    if(removing) return removing;
    if(!engaged() && !pending && !visual) return Promise.resolve(true);
    if(keepSelection && automatic && !control.status().locked) holding=reason || "保護停止";
    const removeModule=!!installing || automatic && !voiceOnly;
    automatic=voiceOnly=visual=pending=false;
    frames.clear();
    if(!holding) setSelection(false);
    else updateHands(false);
    clearTimeout(waiting);
    const upload=installing;
    label=reason;
    noticeUntil=clock()+2000;
    // stop は検証中の候補や操縦も先に中断する。カタログの変更は停止応答の後だけ。
    removing=(async()=>{
      try {
        if(emergency) return true;
        const ok=removeModule ? await control.pausePilot() : await control.command({命令:stopCommand});
        if(!ok) throw Error("stop");
        if(upload) await upload.catch(()=>{});
        if(closed || control.status().locked) return false;
        if(removeModule && !await control.removePilot(remove)) throw Error("remove");
        return !!await syncSettings(false);
      } catch {
        if(!closed && !control.status().locked) fail("操縦の解除を確認できないため切断しました");
        return false;
      }
    })().finally(()=>{removing=null;});
    return removing;
  }
  function pilotBlock(state,byVoice=false) {
    if(!state.pilotAvailable) return "車載の自律操縦に未対応";
    if(frames.get(shown)?.state===2) return "複数の顔を検出";
    if(state.locked || state.updating || state.resetting || state.pointing || state.motion!=="停止")
      return "車体の停止を確認";
    return obstacle(state.telemetry,!byVoice && state.telemetry?.角度!==0,byVoice);
  }
  async function startVisual(ticket) {
    const current=()=>ticket===generation && !closed && focused();
    const bytes=following ? await model() : null;
    if(!current()) return false;
    const result=await syncSettings(true);
    if(!result || !current()) return false;
    serial=result.切替番号;
    visual=true;
    label=following ? "顔検出を準備中" : "映像を確認中";
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>finish(false),5000);
      function finish(ready) {
        if(firstDetection!==finish) return;
        firstDetection=null;
        clearTimeout(timeout);
        resolve(ready);
      }
      firstDetection=finish;
      if(bytes) {
        const header=Buffer.alloc(4);
        header.writeUInt32BE(serial);
        write(Buffer.concat([header,bytes]));
      }
    });
  }
  function canArmVoice() {
    return !closed && focused() && imageAt!==undefined && audioReady() && !pilotBlock(control.status(),true);
  }
  async function waitForVoice(ticket) {
    if(!canArmVoice() || !await syncSettings(true) || ticket!==generation || !canArmVoice()) return false;
    holding="";
    canSwitchToVoice=false;
    automatic=voiceOnly=true;
    setSelection(true);
    label="音声指示待ち";
    return true;
  }
  async function pilot(on,holdOnly=false,analyze=gestures,byVoice=false,followFaces=following) {
    if(on===false) return disarm();
    if(closed || on!==true || automatic || holding || busy() || !focused()) return false;
    if(typeof analyze!=="boolean" || typeof followFaces!=="boolean" || (byVoice && !audioReady())) return false;
    const reason=pilotBlock(control.status(),byVoice);
    if(reason && reason!==TOO_CLOSE) { label=reason;return false; }
    if(!byVoice && imageAt===undefined || byVoice && !canArmVoice()) return false;
    gestures=analyze;
    following=followFaces;
    voiceSelected=byVoice;
    const ticket=++generation;
    pending=true;
    try {
      // 保留だけなら検出モデルを読まず、指差しワーカーも操縦も起動しない。
      if(holdOnly || reason===TOO_CLOSE) {
        if(!audioReady() || !await syncSettings(false) || ticket!==generation || !focused()) return false;
        holding=reason || "操縦保留を選択";
        canSwitchToVoice=!byVoice;
        setSelection(true);
        return true;
      }
      if(byVoice) {
        if(await waitForVoice(ticket)) return true;
        if(ticket===generation) await syncSettings(false);
        return false;
      }
      if(!await startVisual(ticket) || ticket!==generation || !focused() || !available() ||
          pilotBlock(control.status())) throw Error("unconfirmed");
      const validStart=()=>ticket===generation && !closed && focused() && available() &&
        frames.get(shown).state!==2;
      label="操縦モジュールを転送・試験中";
      const upload=installing=control.installPilot(prepare,validStart);
      const result=await upload;
      if(!validStart() || !result?.version || result.state!=="updated") throw Error("unconfirmed");
      used=shown;
      automatic=true;
      setSelection(true);
      label="車載モジュール起動・観測待ち";
      watch();
      return true;
    } catch {
      if(ticket===generation && !closed) await disarm("自律操縦を開始できません");
      return false;
    } finally {
      if(ticket===generation) pending=false;
      installing=null;
    }
  }
  const pause=reason=>disarm(reason,"停止",true);
  async function changeVoiceMode(on) {
    if(closed || busy() || typeof on!=="boolean") return false;
    if(automatic && voiceOnly===on) return true;
    if(automatic && !await disarm("再開は自律操縦をオフ→オン","停止",true,true)) return false;
    voiceSelected=on;
    // 近距離による開始前の保留と、明示したモード切替だけが指示待ちへ進める。
    // 画面を離れた時やセンサー異常後の保護停止を、設定変更で解除しない。
    if(on && holding && canSwitchToVoice && canArmVoice()) {
      const ticket=generation;
      pending=true;
      try {
        if(await waitForVoice(ticket)) return true;
        if(ticket!==generation) return false;
      } finally { if(ticket===generation) pending=false; }
    }
    return !!await syncSettings();
  }
  async function voiceCommand(operation,onMotion,confirmed,options={}) {
    if(closed || (!voiceOnly && !holding)) return null;
    if(operation==="停止") {
      ++order;
      if(scanning) scanning.cancelled=true;
      const ok=await control.command({命令:scanning ? "全体停止" : "停止"},{keepPlayback:true});
      if(ok) confirmed?.();
      return ok ? "停止しました。" : "停止を確認できません。";
    }
    if(operation==="状態確認") {
      const data=control.status().telemetry;
      if(data?.角度!==0 || data.角度変更中 || !Number.isFinite(data.距離) ||
          !Number.isFinite(data.経過時間) || data.経過時間>500) return "前方の距離を確認できません。";
      confirmed?.(reading(data));
      return "前方の距離は約"+Math.round(data.距離)+"センチです。";
    }
    if(!directions.includes(operation) && operation!=="測距") return null;
    if(holding) return "操縦保留中のため動きません。周囲を確認し、有効にするをオフ、オンの順で切り替えてください。";
    if(!automatic || rangeWait!==undefined || busy() || !focused() || imageAt===undefined || options.signal?.aborted ||
        options.valid && !options.valid()) return "安全を確認できないので動きません。";
    // 実行中は一件、待てるのは最新の一件のみ。停止は待たずに上で処理する。
    const id=++order,epoch=generation;
    const current=()=>id===order && epoch===generation && !closed && !holding && rangeWait===undefined && automatic && voiceOnly &&
      focused() && !options.signal?.aborted && (!options.valid || options.valid());
    if(scanning) scanning.replaced=true;
    const start=clock();
    for(let i=0;current();i++) {
      const state=control.status(),t=state.telemetry;
      if(state.locked || state.updating || state.resetting || state.blocked || state.rejection || busy())
        return "安全を確認できないので動きません。";
      if(!operating && !control.pendingMotion?.() && !state.pointing && !t?.操縦連動 &&
          !t?.角度変更中 && state.motion==="停止" && t?.方向==="停止" &&
          t.左輪出力率===0 && t.右輪出力率===0 && (i===0 || audioReady()) &&
          (operation!=="測距" || t.映像確認 && t.角度===0)) break;
      if(i>=90 || clock()-start>=3600) return "車体の停止と距離計の正面復帰を確認できないため、操作を見送りました。";
      await delay(40);
    }
    if(!current()) return null;
    operating=true;
    try { return await performVoice(operation,onMotion,confirmed,options); }
    finally { operating=false; }
  }
  async function performVoice(operation,onMotion,confirmed,options) {
    const state=control.status();
    if(scanning || !automatic || !voiceOnly || busy() || !focused() || imageAt===undefined ||
        pilotBlock(state,true) || !audioReady())
      return "安全を確認できないので動きません。";
    if(operation==="測距") {
      if(!scanAngles(options)) return null;
      const job=scanning={generation,cancelled:false};
      const here=()=>!closed && !job.cancelled && job.generation===generation &&
        automatic && voiceOnly && !holding && focused();
      const active=()=>here() && !job.replaced && !options.signal?.aborted;
      try {
        const result=await scanSonar({control,plan:options,active,clock});
        if(result && active()) {
          confirmed?.(result);
          const first=result.測定[0],last=result.測定.at(-1);
          const cm=r=>r.距離===null ? "未取得" : "約"+r.距離+"センチ";
          const pos=a=>a===0 ? "正面0度" : (a<0?"左":"右")+Math.abs(a)+"度";
          const summary=result.測定.length===1 ? pos(first.角度)+"は"+cm(first)+"です。" :
            pos(first.角度)+"から"+pos(last.角度)+"まで"+result.測定.length+"方向を測りました。";
          return first===last && first.角度===0 ? summary : summary+"現在は正面0度で"+cm(result)+"です。";
        }
        const replacing=job.replaced || ["音声指令","指令変更"].includes(options.signal?.reason);
        if(replacing && here() && await centerSonar({control,active:here,clock})) return null;
        if(job.generation===generation && !closed) await pause("測距を中断・正面を確認");
        return "測距を中断しました。距離計の向きを確認してください。";
      } finally { if(scanning===job) scanning=null; }
    }
    // AI は一手だけを選ぶ。実行時の新しい観測で判定し、失効時は再試行しない。
    if(options.速度!==undefined && (!Number.isInteger(options.速度) || options.速度<1 || options.速度>100)) return null;
    if(!Number.isFinite(lowPower) || lowPower<=0) return "低速の設定を確認してください。";
    // 指定速度は今回の左右輪推力だけに反映。近接や映像遅延の制限は共通の操縦部が適用する。
    const power=options.速度===undefined ? Math.min(.30,lowPower) : options.速度/100;
    const seconds=options.操縦秒数===undefined ? .5 : options.操縦秒数;
    const step=singleStep(operation,power,seconds,options.推力);
    if(!step) return null;
    onMotion?.(step.操縦秒数);
    const ok=await control.observe({指示:true,signal:options.signal}).実行(step);
    if(ok) confirmed?.();
    if(ok && (state.wheels===false || control.status().wheels===false))
      return "車輪はオフです。"+operation+"の指令を確認しました。";
    return ok ? operation+"の指示を送りました。" : "車体の操作を確認できません。";
  }
  function watch() {
    clearTimeout(waiting);
    const remaining=STALE-(clock()-frames.get(shown).at);
    waiting=setTimeout(()=>void pause("映像の期限切れ・停止"),Math.max(0,remaining));
  }
  function receive(id,face,at) {
    if(!visual) return null;
    if(face?.serial!==serial) return null;
    if(face.state===3 || (face.state===4)===following) {
      void disarm("車体の画像解析を確認できません");
      return null;
    }
    const frame={...face,at:at-face.age};
    if(!gestures || !automatic) frame.point=null;
    frames.set(id,frame);
    if(frames.size>24) frames.delete(frames.keys().next().value);
    return frame;
  }
  function displayed(id,at) {
    if(id<=shown) return;
    const frame=frames.get(id);
    if(!frame && !Number.isFinite(at) && !visual) return;
    shown=id;
    imageAt=frame?.at ?? at;
    if(!visual) return;
    if(firstDetection && valid(frame)) firstDetection(focused());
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
    const t=state.telemetry;
    let reason=obstacle(t,!voiceOnly || !!scanning || t?.操縦連動,voiceOnly);
    // 停止が確認済みの反復だけ、一時的な測距の遅れを待つ。この間は判定や操縦を開始できない。
    // 駆動・送信中の測距遅延、計測値の矛盾や映像断では通常どおり保護停止する。
    const stationary=voiceOnly && repeat && !operating && !scanning && !control.pendingMotion?.() &&
      state.motion==="停止" && t?.方向==="停止" && t.左輪出力率===0 && t.右輪出力率===0 &&
      !state.pointing && !t.操縦連動 && !t.角度変更中 && t.角度===0 && t.映像確認 && available() &&
      focused() && !state.locked && !state.updating && !state.resetting && !state.blocked && !state.rejection;
    if(stationary && reason==="距離未取得" && Number.isFinite(t.距離) && t.距離>0 &&
        Number.isFinite(t.経過時間) && t.経過時間>500) {
      rangeWait??=clock();
      if(clock()-rangeWait<STALE) return;
    }
    if(rangeWait!==undefined && !reason && (!stationary || !Number.isFinite(t.距離) || !Number.isFinite(t.経過時間)))
      reason="距離未取得";
    rangeWait=undefined;
    if(reason || !focused() || !voiceOnly && !available() || state.locked || state.updating || state.resetting)
      return void pause((reason || "表示を確認")+"・停止");
    if(voiceOnly) return;
    const id=state.sampledFrame;
    if(changingOption || sending || state.pointing || id!==shown || id<=used) return;
    const ticket=generation;
    used=id;
    sending=true;
    const sign=signs.get(frames.get(id).point) ?? "未取得";
    void control.pilotObservation(id,gestures ? sign : "未取得",Math.min(.30,lowPower)).then(result=>{
      if(ticket!==generation || !result) return;
      if(!result.稼働) void pause(result.表示);
      else label=result.表示;
    }).catch(()=>{
      if(ticket===generation) void pause("操縦の応答を確認できず停止");
    }).finally(()=>{sending=false;});
  }
  return {
    syncSettings,preference,pilot,gesture,follow,detect,observe,receive,displayed,changeVoiceMode,voiceCommand,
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
      if(pending) {
        if(!["停止","全体停止","強制停止"].includes(cmd?.命令)) return false;
        return disarm("開始取消・停止",cmd.命令);
      }
      if(holding) {
        if(!["停止","全体停止","強制停止"].includes(cmd?.命令)) return false;
        canSwitchToVoice=false;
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
      return {enabled:visual && following,pending:busy(),ready:rangeWait===undefined && !!available(),automatic:selected,voiceOnly,
        following:!voiceSelected && following,gestures:!voiceSelected && gestures,hands:automatic && gestures && !voiceOnly ? hands?.state ?? "unavailable" : undefined,
        voice:{blocked:voiceBlocked,canHold:false,scanning:!!scanning},
        holding,label:holding ? "操縦保留・"+holding : rangeWait!==undefined ? "停止中・新しい距離を確認中" : label,
        blocked,canHold:blocked===TOO_CLOSE && audioReady()};
    },
    close(){
      closed=true;
      firstDetection?.(false);
      generation++;
      clearTimeout(waiting);
      automatic=voiceOnly=visual=pending=false;
      holding="";
      setSelection(false);
      frames.clear();
    },
  };
}

module.exports={FORMAT,readModel,readFaces,obstacle,faceControl};
