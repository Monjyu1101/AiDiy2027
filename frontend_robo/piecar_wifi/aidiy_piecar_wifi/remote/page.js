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
let external = false;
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
let moduleTimer;
const canDrive=()=>connected && !sensorWait && !initializing && !moduleOpen && !locked && !testing && !document.hidden && document.hasFocus() && !document.querySelector("main").inert &&
  videoReady();
let seenReply=0, power, renewMs, mock=false, locked=false;
const drive=createRoboMotionTimer({
  directions:new Set(Object.values(motionKeys)),
  period:()=>renewMs,
  send:(dir,first)=>{
    return canDrive() && api.command(first ?
      PieCarWheels.preset(dir,power[speed-1]) : {method:"renewAction"});
  },
  onFailure:()=>stop(),
});
const held=createRoboHold({events:window, start:dir=>canDrive() && drive.start(dir), stop});
function stop(scope) {
  held.clear();
  drive.cancel();
  if(connected) {
    const 命令=scope==="全体停止" || scope==="強制停止" ? scope : "停止";
    if(命令==="強制停止") locked=true;
    void api.command({命令}).catch(()=>{});
  }
  render();
}
function clear() {
  if(url) URL.revokeObjectURL(url);
  url=null;get("photo-image").removeAttribute("src");get("photo-image").hidden=true;get("photo-placeholder").hidden=false;
}
function selectCamera(useExternal) {
  if (external !== useExternal) {
    if (drive.active) stop();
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
  const ready = connected && !sensorWait && !initializing && !moduleOpen && !locked && !testing && videoReady();
  get("camera-panel").hidden = external && !onboardReady();
  get("connect").disabled=connected||busy;
  get("disconnect").disabled=!connected&&!busy;
  get("disconnect").textContent=busy&&!connected ? "接続を中止" : "Wi‑Fi Direct を切断";
  get("initialize").hidden=!initAvailable;
  get("initialize").disabled=!connected || initializing || moduleOpen || locked || testing;
  get("modules").hidden=!connected || !moduleDevices.length;
  get("modules").disabled=initializing || moduleBusy || locked || testing;
  get("modules").setAttribute("aria-expanded",String(moduleOpen));
  get("module-panel").hidden=!moduleOpen;
  get("module-device").disabled=get("module-close").disabled=moduleBusy;
  get("module-send").disabled=!moduleOpen || !moduleReady || moduleBusy || locked || testing || !onboardReady();
  get("module-stop").textContent=moduleBusy ? "更新を中止して全体停止" : "全体停止";
  get("transfer").hidden=connected && moduleDevices.length>0;
  document.querySelector('[data-dir="停止"]').disabled=!connected;
  get("transfer").disabled=connected||busy;
  buttons.forEach(b=>{
    b.disabled=!ready;
    b.classList.toggle("pressed",b.dataset.dir===drive.active);
  });
  speeds.forEach(b=>{b.disabled=!connected; b.setAttribute("aria-pressed",String(Number(b.dataset.speed)===speed));});
  get("photo-status").textContent=!connected ? "未接続" : url&&!stale ? "映像受信中" : "映像待ち";
  get("activity").textContent=connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中";
  get("drive-hint").classList.toggle("warn",connected && (locked || sensorWait || !!warning || !!appNote));
  const message=warning || (initializing ? "車体を初期化中・停止" : initReport) || appNote;
  get("drive-hint").textContent=!connected ? "接続後、映像とセンサーを確認してください" :
    locked ? (initReport ? initReport+"。走行停止中。周囲を確認し、再開時は切断して再接続してください" :
      "強制停止中。周囲を確認し、再開時は切断して再接続してください") :
    testing ? "車体アプリの動作と映像を確認中・走行停止" :
    moduleOpen ? (warning || (moduleBusy ? "機器を更新中・走行停止" : "機器の確認中・走行停止")) :
    message ? message :
    mock ? "模擬モード・走行なし・実センサー未使用" :
    !onboardReady() ? "車載映像待ち・走行停止" :
    sensorWait ? "距離・ラインの測定待ち・走行停止" :
    !ready ? "外部カメラの映像待ち・走行停止" :
    external ? "外部カメラと車載映像を確認してください" : "映像とセンサーを確認してください";
}
function showStatus(status) {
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
  const distance=status.telemetry?.距離;
  const lines=status.telemetry?.ライン.map(v=>v??"-").join("") ?? "-----";
  sensorWait=driveMode && (!(distance>0) || lines.includes("-"));
  const near=Number.isFinite(distance) && distance<=2;
  const black=lines==="11111";
  get("range").textContent=Number.isFinite(distance) ? distance.toFixed(2)+" cm" : "未取得";
  get("lines").textContent=lines;
  get("range").classList.toggle("warn",near);
  get("lines").classList.toggle("warn",black);
  get("motion").textContent=status.motion || "応答待ち";
  get("onboard-source").textContent=status.video ?
    "Wi-Fi Direct　"+status.video.mbps+" Mbps · "+status.video.fps+" fps" : "Wi-Fi Direct";
  const caption=programs[status.program];
  const digest=status.programHash ? "  "+status.programHash : "";
  const limit=status.limit && status.limit<31 ? "　出力上限 "+status.limit+"%" : "";
  get("program").textContent=caption ? caption+digest+limit : "PieCar Wi-Fi";
  get("program").title="AiDiy Robo "+status.version;
  get("program").classList.toggle("warn",["rollback","skipped"].includes(status.program));
  get("status").textContent=mock ? "接続中・模擬（走行なし）" : driveMode ? "実車・接続中" : "Wi-Fi Direct 接続中";
  const rejected=status.replySeq!==seenReply && status.rejection;
  seenReply=status.replySeq;
  const danger=black || (near && drive.active!=="後退");
  const reason=status.blocked || rejected || (drive.active && danger && (black ? "ライン全点黒" : "前方2cm以内")) ||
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
    if(!status.connected) { await reset(status.stopped || "切断・停止"); return; }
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
        accepted=performance.now();stale=false;
      } catch {URL.revokeObjectURL(next);}
      // 外部カメラ選択中も、Piには実際に小窓へ表示した車載画像の番号だけを返す。
      if (url===next && !document.hidden && !document.querySelector("main").inert) await api.shown(v.id);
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
async function reset(message) {
  const seq=++generation;
  clearTimeout(timer);held.clear();drive.cancel();connected=false;busy=true;clear();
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
  get("onboard-source").textContent="Wi-Fi Direct";
  get("program").textContent="PieCar Wi-Fi";
  get("program").title="";
  for(const id of ["range","lines","program"]) get(id).classList.toggle("warn",false);
  get("status").textContent=message;
  try { await api.disconnect(); }
  finally { if (seq===generation) { busy=false; render(); } }
}
api.接続進捗(message=>{
  if(busy&&!connected) get("status").textContent=message;
});
get("connect").onclick=async()=>{
  if(busy||connected)return;
  busy=true;const seq=++generation;render();get("status").textContent="Wi-Fi Direct の設定を確認中…";
  try {
    const result=await api.connect();
    if(seq!==generation)return;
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
  finally {if(seq===generation){busy=false;render();}}
};
get("initialize").onclick=async event=>{
  if(!event.isTrusted || !connected || moduleOpen || !initAvailable || initializing || locked || testing || !document.hasFocus()) return;
  const seq=++generation;
  clearTimeout(timer);
  held.clear();drive.cancel();clear();accepted=0;
  initializing=true;
  initReport="";
  render();
  try {
    const result=await api.initialize();
    if(seq!==generation) return;
    initReport=result?.length ? result.map(item=>item.device+" "+item.result).join(" / ") : "車体リセットを確認できませんでした";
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
async function inspectModule(send=false,refresh=false) {
  const device=get("module-device").value;
  if(!moduleOpen || moduleBusy || !moduleDevices.includes(device)) return;
  clearTimeout(moduleTimer);
  const seq=++moduleSeq;
  moduleBusy=send;
  if(!refresh) {
    moduleReady=false;
    moduleMessage(send ? "転送・署名確認・試験中…" : "使用中の版を確認中…");
  }
  render();
  try {
    const result=await (send ? api.updateModule(device) : api.moduleStatus(device));
    if(moduleSeq!==seq) return;
    if(!result) throw Error("no result");
    const failed=["rollback","failed","cancelled"].includes(result.state);
    const label=result.state==="rollback" ? "復旧済み" : failed ? "前回は未適用" :
      result.update!==null ? "更新中" : send || result.state==="updated" ? "照合済み" : "使用中";
    const version=result.version ? "機器版 "+result.version : "車体アプリ";
    moduleMessage(label+"　"+version+"　"+result.sha.slice(0,8),failed);
    moduleReady=result.update===null;
  } catch {
    if(moduleSeq!==seq) return;
    moduleReady=false;
    moduleMessage(send ? "更新を確認できません。使用中の版を再確認してください。" : "版を取得できません。",true);
  } finally {
    if(moduleSeq===seq) {
      moduleBusy=false;
      render();
      // 確定後に車両側で前の版へ戻ったときも、表示を更新する。
      moduleTimer=setTimeout(()=>{if(seq===moduleSeq) void inspectModule(false,true);},1500);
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
  if(!event.isTrusted || !connected || !moduleDevices.length || moduleBusy || initializing || testing || locked) return;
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
  return inspectModule(true);
};
get("disconnect").onclick=()=>reset(connected ? "切断しました" : "接続を中止しました");
document.querySelector('[data-dir="停止"]').onclick=stop;
for(const button of speeds) button.onclick=()=>{if(drive.active) stop();speed=Number(button.dataset.speed);render();};
for(const button of buttons) held.pointer(button,button.dataset.dir);
document.querySelectorAll("[data-window]").forEach(button=>
  button.onclick=()=>{stop();desktop.窓(button.dataset.window);});
setupRoboTitle({api:desktop,stop,report:text=>{get("status").textContent=text;}});
desktop.停止(stop);
window.addEventListener("keydown",e=>{
  if (!connected || e.isComposing || e.defaultPrevented) return;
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
    stop();
    if (external) pcCamera.close();
  } else if (external && connected) void pcCamera.open();
});
window.addEventListener("pagehide",()=>pcCamera.close());
desktop.終了前?.(()=>pcCamera.close());
render();
