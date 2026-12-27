"use strict";
const api=window.piecar;
const desktop=window.リモコン;
const get=id=>document.getElementById(id);
const buttons=[...document.querySelectorAll(".pad [data-dir]:not([data-dir=\"停止\"])")];
const speeds=[...document.querySelectorAll("[data-speed]")];
const photo=get("product-photo"), illustration=get("product-illustration");
function productPreview() {
  const loaded=photo.complete && photo.naturalWidth>0;
  photo.hidden=!loaded; illustration.hidden=loaded;
}
photo.addEventListener("load",productPreview);
photo.addEventListener("error",productPreview);
productPreview();
let connected=false, busy=false, frame=0, accepted=0, url, timer, generation=0, speed=1, stale=false;
const videoTimeout = 950;
const wifiRecovery=createRoboReconnect();
let recovering=false;
let external = false;
let btMode=false, bt, readingLog=false;
function connectionState(ready, waiting, resetReady, logReady) {
  get("connect-bt").disabled=get("connect-wifi").disabled=ready||waiting;
  get("session-state").hidden=!ready;
  get("status").hidden=ready;
  get("initialize").hidden=!ready;
  get("initialize").disabled=!ready || !resetReady || readingLog;
  get("log-open").disabled=!ready || !logReady || readingLog;
  get("log-open").title=!ready ? "接続後、車体の停止中に取得できます" :
    btMode ? "Bluetooth で起動と接続の履歴を取得" : "Wi-Fi Direct で測定の詳細を含む履歴を取得";
  get("transfer").hidden=ready;
}
function selectTransport() {
  if (connected || busy || btMode) return;
  const bluetooth=get("connect-bt").checked;
  get("onboard-source").textContent=bluetooth ? "Bluetooth LE" : "Wi-Fi Direct";
  get("status").textContent=bluetooth ? "接続を押して AiDiy PieCar BT を選んでください" :
    "接続を押すと登録済みの車体を検索します";
}
get("connect-bt").onchange=get("connect-wifi").onchange=selectTransport;
function sessionMessage(text) {
  get("session-state").textContent=text;
  get("session-state").title=text;
}
function releaseBluetooth() {
  desktop.PieCarBT終了?.();
  btMode=false;
  cancelLogRead();
  get("stop-label").textContent="全体停止";
  get("lock-label").hidden=false;
  get("onboard-source").textContent=get("connect-bt").checked ? "Bluetooth LE" : "Wi-Fi Direct";
  get("program").textContent="PieCar Control";
  get("motion").textContent="未接続";
  for (const id of ["lines","range"]) get(id).classList.toggle("warn",false);
  render();
}
function connectBluetooth() {
  if (connected || busy || btMode) return;
  if (!navigator.bluetooth) {
    get("status").textContent="Bluetooth を利用できません";
    return;
  }
  selectCamera(false);
  btMode=true;
  get("stop-label").textContent="停止";
  get("lock-label").hidden=true;
  get("onboard-source").textContent="Bluetooth LE";
  get("photo-status").textContent="BT 接続中";
  try {
    // requestDevice はクリックの中で呼ぶ。選択中から切断まで Wi-Fi 操作を受け付けない。
    if (!bt) {
      const pick=setupRoboPicker(document,desktop);
      bt=PieCarBluetooth.setupPage(document,navigator.bluetooth,{
        dual:{active:()=>btMode,released:releaseBluetooth,lost:cancelLogRead,proof:api.btProof,report:sessionMessage,
          state:({ready,available,busy,failed})=>{
            connectionState(ready,true,available&&!busy&&!failed,available&&!busy);
            if (ready) sessionMessage(get("status").textContent);
          }},
        readMotorPower:desktop.PieCar速度,pairSelected:desktop.PieCar認証,
        cancelPairing:desktop.PieCar認証中止,
        requestDevice:options=>pick(navigator.bluetooth,options),
      });
    }
    return bt.connect();
  } catch {
    get("status").textContent="Bluetooth を開始できません";
    releaseBluetooth();
  }
};
const pcCamera = createExternalCamera({
  video:get("pc-image"), device:get("pc-device"), status:get("pc-status"),
  hint:get("pc-hint"), placeholder:get("pc-placeholder"), timeout:videoTimeout,
  changed() {
    if (drive.active && !videoReady()) stop();
    else render();
  },
});
const onboardReady = () => !!url && !stale && performance.now()-accepted < videoTimeout;
const videoReady = () => onboardReady() && (!external || pcCamera.fresh());
const motionKeys={ArrowUp:"前進",ArrowDown:"後退",ArrowLeft:"左折",ArrowRight:"右折",
  KeyW:"前進",KeyS:"後退",KeyA:"左折",KeyD:"右折",KeyQ:"左回転",KeyE:"右回転"};
const programs={testing:"車体アプリ確認中・停止",updated:"車体アプリ更新済み",same:"車体アプリ一致",
  current:"車体アプリ",rollback:"更新失敗・確定済みの内容に復旧",skipped:"更新保留"};
let testing=false, driveMode=false, sensorWait=false, warning="", warningUntil=0, appNote="";
let initAvailable=false, initializing=false, initReport="";
let moduleDevices=[], moduleOpen=false, moduleBusy=false, moduleReady=false, moduleSeq=0;
let moduleTimer, catalogEntry, removal;
let sonarState, pointing=false, reduced=false;
let tracking=null, changing=false, point=0, featureEpoch=0, featureMessage="";
const automatic=()=>tracking?.automatic===true;
function removeBox() {
  get("tracking-box").setAttribute("hidden","");
  point=0;
}
function overlay(data) {
  removeBox();
  if(!tracking?.enabled || external) return;
  point=data.point;
  if(!data.box) return;
  const {x,y,w,h}=data.box;
  const box=get("tracking-box");
  // viewBox と object-fit:contain の余白・倍率を一致させる。
  for(const [key,value] of Object.entries({x:x*640,y:y*400,width:w*640,height:h*400})) box.setAttribute(key,String(value));
  box.removeAttribute("hidden");
}
function trackingUi() {
  const on=!!tracking?.enabled && connected && !external && !btMode;
  const auto=on && automatic();
  const canUse=connected && !external && !btMode && tracking && !busy && !changing && !initializing && !testing &&
    !drive.active && !readingLog && !get("log-panel").open && !locked && !moduleOpen && onboardReady();
  get("tracking-tools").hidden=external;
  get("track").disabled=changing || (!on && !canUse);
  get("pilot").disabled=changing || (!auto && (!canUse || !on || !tracking.ready || !!tracking.blocked ||
    pointing || sensorWait || sonarState?.方向!=="停止" || sonarState.角度変更中));
  get("track").setAttribute("aria-pressed",String(on));
  get("pilot").setAttribute("aria-pressed",String(auto));
  get("tracking-overlay").hidden=!on || !onboardReady();
  if(!on || stale) removeBox();
  const state=get("tracking-state");
  state.classList.toggle("auto",auto);
  const hand=point===-2 ? "↑ 後退の合図" : point===2 ? "↓ 前進の合図" :
    point===1 ? "右を指差し →" : point===-1 ? "← 左を指差し" :
    tracking?.hands==="loading" ? "指差し準備中" : tracking?.hands==="unavailable" ? "指差し利用不可" : "";
  state.textContent=[auto?"自動操縦":"",tracking?.label,hand].filter(Boolean).join(" · ");
}
async function toggleFeature(event,name) {
  if(!event.isTrusted || !connected || btMode || external || changing || get(name).disabled || !document.hasFocus() || document.hidden) return;
  const enable=!(name==="track" ? tracking.enabled : automatic());
  const seq=++featureEpoch;
  changing=true;
  featureMessage=name==="pilot" ? (enable ? "自動操縦の転送・試験中" : "自動操縦の停止・登録解除中") : "";
  if(!enable && name==="track") removeBox();
  render();
  try {
    const ok=await api[name](enable);
    if(seq!==featureEpoch) return;
    featureMessage=ok ? "" : name==="pilot" ? (enable ? "自動操縦を開始できません。機器と映像を確認してください" :
      "自動操縦の停止を確認できません") : "トラッキングを切り替えられません";
    const status=await api.status();
    if(seq===featureEpoch) tracking=status.faces;
  } catch {
    if(seq===featureEpoch) {
      featureMessage="画像機能の切り替えを確認できません";
      stop("全体停止");
    }
  } finally {
    if(seq===featureEpoch) { changing=false;render(); }
  }
}
get("track").onclick=e=>toggleFeature(e,"track");
get("pilot").onclick=e=>toggleFeature(e,"pilot");
function clearTracking() {
  featureEpoch++;
  tracking=null;
  changing=false;
  featureMessage="";
  removeBox();
  get("tracking-overlay").hidden=true;
}
const needsSlow=()=>!!sonarState && (sonarState.距離===null || sonarState.ライン.includes(1));
const centered=()=>!pointing && (!sonarState || (sonarState.角度===0 && !sonarState.角度変更中));
const canPoint=()=>!btMode && connected && !busy && !changing && !get("log-panel").open && !readingLog && !drive.active && !pointing &&
  !initializing && !moduleOpen && !locked && !testing && onboardReady() &&
  sonarState?.方向==="停止" && !sonarState.角度変更中;
PieCarSonar.bind(document,()=>canPoint() ? sonarState : null,async input=>{
  const seq=generation;
  pointing=true;
  get("range").textContent="未取得";
  render();
  try {
    if(!await api.command(input)) throw Error("angle");
  } catch {
    if(seq===generation) {
      warning="センサー角度を変更できませんでした";
      warningUntil=performance.now()+2200;
    }
  } finally {
    if(seq===generation) {
      pointing=false;
      sonarState=undefined;
      sensorWait=true;
      render();
    }
  }
});
const canDrive=()=>connected && !changing && !get("log-panel").open && !readingLog && centered() && !sensorWait && !initializing && !moduleOpen && !locked && !testing && !document.hidden && document.hasFocus() && !document.querySelector("main").inert &&
  videoReady();
let seenReply=0, power, renewMs, mock=false, locked=false;
const drive=createRoboMotionTimer({
  directions:new Set(Object.values(motionKeys)),
  period:()=>renewMs,
  send:(dir,first)=>{
    return canDrive() && api.command(first ?
      PieCarWheels.preset(dir,PieCarWheels.buttonPower(dir,power,speed,needsSlow())) : {method:"renewAction"});
  },
  onFailure:()=>stop(),
});
const held=createRoboHold({events:window, start:dir=>{
  if(automatic()) { stop(); return false; }
  return canDrive() && drive.start(dir);
}, stop});
function stop(scope) {
  removal=null;
  if (btMode) return bt?.stop();
  held.clear();
  drive.cancel();
  reduced=false;
  if(connected) {
    const 命令=scope==="全体停止" || scope==="強制停止" ? scope :
      (pointing || sonarState?.角度変更中 ? "全体停止" : "停止");
    if(命令==="強制停止") locked=true;
    void api.command({命令}).catch(()=>{});
  }
  render();
}
function clear() {
  removeBox();
  if(url) URL.revokeObjectURL(url);
  url=null;get("photo-image").removeAttribute("src");get("photo-image").hidden=true;get("photo-placeholder").hidden=false;
}
function selectCamera(useExternal) {
  if (btMode) return;
  if (external !== useExternal) {
    if (drive.active || automatic()) stop();
    if (connected && useExternal && (tracking?.enabled || changing)) {
      clearTracking();
      void api.track(false).catch(()=>{});
    }
    external = useExternal;
    get("camera-tab").setAttribute("aria-pressed", String(!external));
    get("pc-tab").setAttribute("aria-pressed", String(external));
    for (const id of ["onboard-label","onboard-source","photo-status"]) get(id).hidden = external;
    for (const id of ["pc-panel","pc-label","pc-device","pc-status","inset-label"]) get(id).hidden = !external;
    get("camera-panel").classList.toggle("onboard-inset", external);
    if (!external) pcCamera.close();
    render();
  }
  if (external) void pcCamera.open();
}
get("camera-tab").onclick=()=>selectCamera(false);
get("pc-tab").onclick=()=>selectCamera(true);
get("pc-device").onchange=()=>{
  if (!external) return;
  pcCamera.close();
  void pcCamera.open();
};
function render() {
  if (btMode) return;
  trackingUi();
  const moving=pointing || sonarState?.角度変更中;
  PieCarSonar.render(document,sonarState?.角度,moving,canPoint());
  const ready = connected && !changing && centered() && !sensorWait && !initializing && !moduleOpen && !locked && !testing && videoReady();
  get("camera-panel").hidden = external && !onboardReady();
  get("connect").disabled=connected||busy;
  get("disconnect").disabled=!connected&&!busy;
  get("disconnect").textContent=busy&&!connected ? "中止" : "切断";
  const idle=!moving && !initializing && !moduleOpen && !testing && !drive.active && !changing && !automatic() && !tracking?.pending;
  connectionState(connected,busy,idle && initAvailable && !locked,idle);
  get("modules").hidden=!connected || !moduleDevices.length;
  get("modules").disabled=moving || initializing || moduleBusy || locked || testing || changing || automatic() || tracking?.pending===true;
  get("modules").setAttribute("aria-expanded",String(moduleOpen));
  get("module-panel").hidden=!moduleOpen;
  get("module-device").disabled=get("module-close").disabled=moduleBusy;
  const cannotChange=!moduleOpen || !moduleReady || moduleBusy || locked || testing || !onboardReady();
  if(cannotChange || (removal && performance.now()-removal.time>10000)) removal=null;
  get("module-send").disabled=cannotChange;
  get("module-remove").disabled=cannotChange || !catalogEntry || !!(removal && performance.now()-removal.time<500);
  get("module-send").textContent=removal ? "キャンセル" : "機器を更新";
  get("module-remove").textContent=removal ? "除去を確定" : "カタログから除去";
  get("module-note").classList.toggle("warn",!!removal);
  get("module-note").textContent=removal ? "登録版と復旧用の旧版を除去し、車体アプリの処理に戻します。" :
    "送信した機器版は試験後に自動登録し、起動します。";
  get("module-stop").textContent=moduleBusy ? "更新を中止して全体停止" : "全体停止";
  document.querySelector('[data-dir="停止"]').disabled=!connected;
  get("transfer").disabled=connected||busy;
  buttons.forEach(b=>{
    b.disabled=!ready;
    b.classList.toggle("pressed",b.dataset.dir===drive.active);
  });
  speeds.forEach(b=>{b.disabled=!connected; b.setAttribute("aria-pressed",String(Number(b.dataset.speed)===speed));});
  get("photo-status").textContent=!connected ? "未接続" : url&&!stale ? "映像受信中" : "映像待ち";
  get("activity").textContent=connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中";
  get("drive-hint").classList.toggle("warn",connected && (locked || sensorWait || needsSlow() || reduced || !!warning || !!appNote));
  const message=warning || featureMessage || (initializing ? "車体を初期化中・停止" : initReport) || appNote;
  get("drive-hint").title=get("drive-hint").textContent=!connected ? "接続後、映像とセンサーを確認してください" :
    locked ? (initReport ? initReport+"。走行停止中。周囲を確認し、再開時は切断して再接続してください" :
      "強制停止中。周囲を確認し、再開時は切断して再接続してください") :
    testing ? "車体アプリの動作と映像を確認中・走行停止" :
    changing && featureMessage ? featureMessage :
    moduleOpen ? (warning || (moduleBusy ? "機器を更新中・走行停止" : "機器の確認中・走行停止")) :
    moving ? "センサーの向きを変更中・走行停止" :
    !centered() ? automatic() ? "センサー測距中・自動で正面に戻ります" : "走行するにはセンサーを 0° に戻してください" :
    warning ? warning :
    sensorWait ? "ラインの測定待ち・走行停止" :
    sonarState?.近接 ? "前方 2 cm 以内・後退以外を停止" :
    reduced || needsSlow() ? "ごく低速・推力 0.2" :
    automatic() ? "自動操縦・"+tracking.label+"　停止で解除" :
    message ? message :
    tracking?.enabled && !external && !drive.active && tracking.blocked ? "自動操縦を開始できません　"+tracking.blocked :
    tracking?.enabled && !external && !drive.active ? "自動操縦をオンにすると顔に近づき、見失うと探索・巡回します" :
    mock ? "模擬モード・走行なし・実センサー未使用" :
    !onboardReady() ? "車載映像待ち・走行停止" :
    !ready ? "外部カメラの映像待ち・走行停止" :
    external ? "外部カメラと車載映像を確認してください" : "映像とセンサーを確認してください";
}
function showStatus(status) {
  if(!changing) tracking=status.faces;
  if(tracking && !tracking.enabled && tracking.label) featureMessage=tracking.label;
  if(status.locked) locked=true;
  moduleDevices=status.moduleDevices ?? [];
  if(moduleOpen) {
    const samples=status.distances ?? [], valid=samples.filter(Number.isFinite);
    const range=valid.length ? Math.min(...valid).toFixed(2)+" ～ "+Math.max(...valid).toFixed(2)+" cm" : "未取得";
    get("module-stats").textContent="前方距離　"+range+"（"+samples.length+" 回）\n2 cm 以内 "+
      valid.filter(n=>n<=2).length+" 回　欠測 "+(samples.length-valid.length)+" 回";
  }
  initAvailable=status.initAvailable===true;
  testing=status.program==="testing";
  if(!pointing) sonarState=status.telemetry;
  const distance=pointing || status.telemetry?.角度変更中 ? null : status.telemetry?.距離;
  const lines=status.telemetry?.ライン.map(v=>v??"-").join("") ?? "-----";
  sensorWait=driveMode && (!status.telemetry || lines.includes("-"));
  reduced=!!drive.active && (reduced || needsSlow());
  const near=Number.isFinite(distance) && (status.telemetry.近接 || distance<=2);
  const black=lines.includes("1");
  get("range").textContent=Number.isFinite(distance) ? distance.toFixed(2)+" cm" : "未取得";
  get("lines").textContent=lines;
  get("range").classList.toggle("warn",near || !Number.isFinite(distance));
  get("lines").classList.toggle("warn",black);
  get("motion").textContent=status.motion || "応答待ち";
  get("onboard-source").textContent=status.video ?
    "Wi-Fi Direct　"+status.video.mbps+" Mbps · "+status.video.fps+" fps" : "Wi-Fi Direct";
  const caption=status.runtimeHash && status.program==="same" ? "最新プログラム一致" :
    status.runtimeHash && status.program==="updated" ? "最新プログラム適用済み" : programs[status.program];
  const digest=status.programHash ? "  "+status.programHash : "";
  const limit=status.limit && status.limit<100 ? "　出力上限 "+status.limit+"%" : "";
  get("program").textContent=caption ? caption+digest+limit : "PieCar Control";
  get("program").title="AiDiy Robo "+status.version+(status.runtimeHash ?
    "　制御 "+status.runtimeHash+"　アプリ "+status.programHash : "");
  get("program").classList.toggle("warn",["rollback","skipped"].includes(status.program));
  sessionMessage(mock ? "模擬・走行なし" : driveMode ? "実車・接続中" : "Wi-Fi Direct 接続中");
  const rejected=status.replySeq!==seenReply && status.rejection;
  seenReply=status.replySeq;
  const danger=near && drive.active!=="後退";
  const reason=status.blocked || rejected || (drive.active && danger && "前方2cm以内") ||
    (drive.active && sensorWait && "測定値の欠落");
  if(reason) {
    warning="停止・"+reason;
    warningUntil=performance.now()+2200;
    if(drive.active) stop();
  } else if(performance.now()>=warningUntil || status.motion && status.motion!=="停止") {
    warning="";
  }
  appNote=status.note || "";
}
async function loop(seq) {
  if(seq!==generation) return;
  try {
    const status=await api.status();
    if(seq!==generation) return;
    if(!status.connected) { await reset(status.stopped || "切断・停止",status.recoverable===true); return; }
    showStatus(status);
    const v=await api.frame(frame);
    if(seq!==generation) return;
    if(v) {
      frame=v.id;
      const next=URL.createObjectURL(new Blob([v.jpeg],{type:"image/jpeg"}));
      const decoded=new Image();decoded.src=next;
      try {
        await decoded.decode();
        if(seq!==generation) {URL.revokeObjectURL(next);return;}
        if (drive.active && !videoReady()) stop();
        if(url) URL.revokeObjectURL(url);
        get("photo-image").src=url=next;get("photo-image").hidden=false;get("photo-placeholder").hidden=true;
        get("camera-panel").hidden=false;
        overlay(v);
        accepted=performance.now();stale=false;
      } catch {URL.revokeObjectURL(next);}
      // 外部カメラ選択中も、Piには実際に小窓へ表示した車載画像の番号だけを返す。
      if (url===next && !document.hidden && !document.querySelector("main").inert) {
        // ループ先頭の状態は前の画像に対応する。枠と同じ番号の判定を表示する。
        const epoch=featureEpoch;
        const faces=await api.shown(v.id);
        if(seq===generation && epoch===featureEpoch && !changing && faces?.enabled) tracking=faces;
      }
    }
    if(seq!==generation) return;
    const age=performance.now()-accepted;
    if(url && age>=videoTimeout && !stale) {stale=true;stop();}
    if(url && age>=3500) clear();
    render();
  } catch {
    if(seq!==generation) return;
    await reset("通信エラー・停止");
    return;
  }
  if(seq===generation) timer=setTimeout(()=>loop(seq),45);
}
async function reset(message,retry=false) {
  const seq=++generation;
  const mayRetry=retry && (connected || busy) && !locked && !testing && !moduleBusy && !initializing && !document.hidden;
  const plan=mayRetry && wifiRecovery.schedule(()=>{
      if(seq!==generation) return;
      if(document.hidden) return void reset("再接続を中止しました");
      void connectWifi(true);
    });
  recovering=!!plan;
  clearTracking();
  if (!plan) wifiRecovery.cancel();
  cancelLogRead();
  clearTimeout(timer);held.clear();drive.cancel();connected=false;busy=true;clear();
  reduced=false; pointing=false; sonarState=undefined;
  warning=appNote=initReport=""; testing=sensorWait=initAvailable=initializing=false;
  moduleSeq++;
  clearTimeout(moduleTimer);
  moduleDevices=[];
  moduleOpen=moduleBusy=moduleReady=false;
  if (external) pcCamera.close();
  render();
  get("range").textContent="未取得";
  get("lines").textContent="-----";
  get("motion").textContent="未接続";
  get("onboard-source").textContent=get("connect-bt").checked ? "Bluetooth LE" : "Wi-Fi Direct";
  get("program").textContent="PieCar Control";
  get("program").title="";
  for(const id of ["range","lines","program"]) get(id).classList.toggle("warn",false);
  if (plan) {
    get("status").textContent=message+"。"+plan.seconds+"秒後に再接続（"+plan.attempt+"/"+plan.limit+"）";
    return;
  }
  get("status").textContent=mayRetry ? message+"。再接続を終了しました。BT で Pi ログを確認できます。" : message;
  try { await api.disconnect(); }
  finally { if (seq===generation) { busy=false; render(); } }
}
api.接続進捗(message=>{
  if(busy&&!connected) get("status").textContent=message;
});
get("connect").onclick=async()=>{
  if(btMode||busy||connected)return;
  if(get("connect-bt").checked) return connectBluetooth();
  return connectWifi(false);
};
async function connectWifi(recover) {
  busy=true;const seq=++generation;render();get("status").textContent="Wi-Fi Direct の設定を確認中…";
  try {
    const result=await api.connect(recover);
    if(seq!==generation)return;
    if(result?.recoverable===true) {
      // 署名済み制御一式の受領後は別のグループになる。初回参加の失敗回数は一度だけ切り離す。
      if(result.received) wifiRecovery.cancel();
      return reset(result.stopped,true);
    }
    wifiRecovery.connected();
    if (recover) speed=1;
    recovering=false;
    mock=result?.mode==="mock";
    driveMode=result?.mode==="drive-v4";
    sensorWait=driveMode;
    testing=result?.program==="testing";
    power=result.power;
    renewMs=result.renewMs;
    locked=false;
    connected=true;frame=accepted=seenReply=0;stale=false;
    if (external) void pcCamera.open();
    void loop(seq);
  } catch(e) {
    if(seq===generation) get("status").textContent=e.message.replace(/^Error invoking remote method 'wifi:connect': (?:Error: )?/,"");
  }
  finally {if(seq===generation){recovering=false;busy=false;render();}}
}
get("initialize").onclick=async event=>{
  if(!event.isTrusted || get("initialize").disabled || !document.hasFocus() || get("log-panel").open) return;
  if(btMode) return bt?.initialize();
  if(!connected || moduleOpen || !initAvailable || initializing || locked || testing || !document.hasFocus()) return;
  const seq=++generation;
  clearTimeout(timer);
  held.clear();drive.cancel();clear();accepted=0;
  clearTracking();
  initializing=true;
  sonarState=undefined; sensorWait=true;
  initReport="";
  render();
  try {
    const result=await api.initialize();
    if(seq!==generation) return;
    initReport=!result?.length ? "車体リセットを確認できませんでした" :
      result.every(item=>item.result==="OK") ? "車体リセット完了（"+result.length+" 機器）" :
        result.map(item=>item.device+" "+item.result).join(" / ");
  } catch {
    if(seq===generation) initReport="車体リセットを確認できませんでした";
  } finally {
    if(seq===generation) { initializing=false; render(); void loop(seq); }
  }
};
function moduleMessage(message,warn=false) {
  get("module-version").textContent=message;
  get("module-version").classList.toggle("warn",warn);
}
async function inspectModule(action="read",refresh=false) {
  const device=get("module-device").value;
  if(!moduleOpen || moduleBusy || !moduleDevices.includes(device)) return;
  clearTimeout(moduleTimer);
  const seq=++moduleSeq;
  const expected=catalogEntry;
  moduleBusy=action!=="read";
  if(!refresh) {
    moduleReady=false;
    catalogEntry=null;
    moduleMessage(action==="remove" ? "カタログ除去の署名を確認中…" :
      action==="send" ? "転送・署名確認・試験中…" : "使用中の版を確認中…");
  }
  render();
  try {
    const result=await (action==="remove" ? api.removeModule(device,expected) :
      action==="send" ? api.updateModule(device) : api.moduleStatus(device));
    if(moduleSeq!==seq) return;
    if(!result) throw Error("no result");
    const failed=["rollback","failed","cancelled"].includes(result.state);
    const label=result.state==="rollback" ? "復旧済み" : failed ? "前回は未適用" :
      result.update!==null ? "更新中" : result.state==="removed" ? "除去済み" :
      action==="send" || result.state==="updated" ? "照合済み" : "使用中";
    const version=result.version ? "機器版 "+result.version : "車体アプリ";
    moduleMessage(label+"　"+version+"　"+result.sha.slice(0,8),failed);
    moduleReady=result.update===null;
    const {version:number,highestVersion,sha}=result;
    catalogEntry=number && moduleReady ? {version:number,highestVersion,sha} : null;
    if(removal && (removal.device!==device || removal.version!==number ||
       removal.highestVersion!==highestVersion || removal.sha!==sha)) removal=null;
  } catch {
    if(moduleSeq!==seq) return;
    moduleReady=false;
    moduleMessage(moduleBusy ? "変更を確認できません。使用中の版を再確認してください。" : "版を取得できません。",true);
  } finally {
    if(moduleSeq===seq) {
      moduleBusy=false;
      render();
      // 確定後に車両側で前の版へ戻ったときも、表示を更新する。
      moduleTimer=setTimeout(()=>{if(seq===moduleSeq) void inspectModule("read",true);},1500);
    }
  }
}
function closeModules() {
  if(moduleBusy) return;
  moduleSeq++;
  clearTimeout(moduleTimer);
  moduleOpen=moduleReady=false;
  render();
}
get("modules").onclick=event=>{
  if(!event.isTrusted || !connected || !moduleDevices.length || moduleBusy || initializing || testing || locked ||
      changing || automatic() || tracking?.pending) return;
  if(moduleOpen) return closeModules();
  moduleOpen=true;
  stop("全体停止");
  const select=get("module-device");
  select.replaceChildren(...moduleDevices.map(device=>{
    const option=document.createElement("option");
    option.textContent=option.value=device;
    return option;
  }));
  select.value=moduleDevices.includes("前方距離計") ? "前方距離計" : moduleDevices[0];
  get("module-stats").textContent="";
  return inspectModule();
};
get("module-device").onchange=()=>inspectModule();
get("module-close").onclick=closeModules;
get("module-stop").onclick=()=>stop("全体停止");
get("module-send").onclick=event=>{
  if(!event.isTrusted || !document.hasFocus() || get("module-send").disabled) return;
  if(removal) { removal=null; render(); return; }
  return inspectModule("send");
};
get("module-remove").onclick=event=>{
  if(!event.isTrusted || !document.hasFocus() || get("module-remove").disabled || !catalogEntry) return;
  const device=get("module-device").value;
  if(!removal || removal.device!==device || performance.now()-removal.time>10000) {
    removal={...catalogEntry,device,time:performance.now()};
    render();
    return;
  }
  if(performance.now()-removal.time>=500) return inspectModule("remove");
};
get("disconnect").onclick=()=>!btMode && reset(connected ? "切断しました" : "接続を中止しました");
document.querySelector('[data-dir="停止"]').onclick=stop;
for(const button of speeds) button.onclick=()=>{if(btMode)return;if(drive.active || automatic()) stop();speed=Number(button.dataset.speed);render();};
for(const button of buttons) held.pointer(button,button.dataset.dir);
document.querySelectorAll("[data-window]").forEach(button=>
  button.onclick=()=>{stop();desktop.窓(button.dataset.window);});
setupRoboTitle({api:desktop,stop,report:text=>{get("status").textContent=text;}});
desktop.停止(stop);
window.addEventListener("keydown",e=>{
  if (busy && !btMode && (e.code==="Escape" || (recovering && e.code==="Space"))) {
    e.preventDefault();
    if(!e.repeat) void reset("接続を中止しました");
    return;
  }
  if (!connected || e.isComposing || e.defaultPrevented || get("log-panel").open && e.code!=="Escape") return;
  const editable=e.target?.closest?.("input,textarea,select,[contenteditable]");
  if (e.code==="Escape" || (e.code==="Space" && !editable && !e.target?.closest?.("button:not([data-dir]),a"))) {
    e.preventDefault();
    if (!e.repeat) stop(e.code==="Escape" ? (e.shiftKey ? "強制停止" : "全体停止") : "停止");
    return;
  }
  if (!canDrive() || editable || e.ctrlKey || e.altKey || e.metaKey || !Object.hasOwn(motionKeys,e.code)) return;
  e.preventDefault();
  if (!e.repeat) held.press("key:"+e.code,motionKeys[e.code]);
});
window.addEventListener("blur",stop);
document.addEventListener("visibilitychange",()=>{
  if (document.hidden) {
    if (recovering) void reset("再接続を中止しました");
    stop();
    if (external) pcCamera.close();
  } else if (external && connected) void pcCamera.open();
});
function closePage() {
  wifiRecovery.cancel();
  if(recovering) void reset("再接続を中止しました");
  if (btMode) bt?.close();
  pcCamera.close();
}
window.addEventListener("pagehide",closePage);
desktop.終了前?.(closePage);
render();

// ログを開いている間も定期確認と停止を優先する。
const logPanel=setupRoboLogPanel({
  get,
  canRead:()=>!!(btMode || connected) && !drive.active && !moduleOpen && !changing && !automatic() && !tracking?.pending,
  beforeOpen:()=>{ if(automatic()) stop(); },
  request:()=>btMode ? bt.getLogs() : api.getLogs(),
  cancel:()=>{ if(btMode) bt?.cancelLogs(); },
  unsupported:"この Pi はログ取得に未対応です。「使い方」で SD の更新方法を確認してください。",
  save:rows=>api.saveLogs(rows),
  busy:value=>{ readingLog=value;render(); },
  description:()=>btMode ? "Bluetooth　起動と接続を優先" : "Wi-Fi Direct　今回の起動からの履歴"
});
function cancelLogRead() { logPanel.disconnect(); }
