"use strict";
const api=window.piecar;
const desktop=window.リモコン;
const get=id=>document.getElementById(id);
const buttons=[...document.querySelectorAll(".pad [data-dir]:not([data-dir=\"0\"])")];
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
const motionKeys={ArrowUp:"A",ArrowDown:"B",ArrowLeft:"C",ArrowRight:"D",
  KeyW:"A",KeyS:"B",KeyA:"C",KeyD:"D",KeyQ:"E",KeyE:"F"};
const motions={F:"前進",B:"後退",T:"左折",U:"右折",L:"左回転",R:"右回転",stop:"停止"};
const reasons={"XO#":"前方2cm以内","XL#":"ライン全点黒","XT#":"走行オンの期限切れ","XC#":"通信期限切れ",
  "XA#":"車体アプリの停止条件","XB#":"映像・停止状態を確認","video":"車載映像の更新なし"};
const programs={testing:"車体アプリ確認中・停止",updated:"車体アプリ更新済み",same:"車体アプリ一致",
  current:"車体アプリ",rollback:"更新失敗・以前の版で接続",skipped:"旧版または再試行のため更新保留",
  unsupported:"車体アプリ更新未対応・SDの更新が必要"};
let testing=false, driveMode=false, warning="", warningUntil=0, appNote="";
const canDrive=()=>connected && !testing && !document.hidden && document.hasFocus() && !document.querySelector("main").inert &&
  videoReady();
let seenReply=0, holdSupported=false, power=null, mock=false;
const drive=createRoboMotionTimer({
  period:()=>holdSupported ? 1000 : 430,
  send:(dir,first)=>{
    const value=power?.[speed-1] ?? speed;
    return canDrive() && api.command(holdSupported ? (first ? "G"+dir+value+"#" : "R#") : "P"+dir+value+"#");
  },
  onFailure:()=>stop(),
});
const held=createRoboHold({events:window, start:dir=>canDrive() && drive.start(dir), stop});
function stop() {
  held.clear();
  drive.cancel();
  if(connected) void api.command("stop").catch(()=>{});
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
  const ready = connected && !testing && videoReady();
  get("camera-panel").hidden = external && !onboardReady();
  get("connect").disabled=connected||busy;
  get("disconnect").disabled=!connected&&!busy;
  document.querySelector('[data-dir="0"]').disabled=!connected;
  get("transfer").disabled=connected||busy;
  buttons.forEach(b=>{
    b.disabled=!ready;
    b.classList.toggle("pressed",b.dataset.dir===drive.active);
  });
  speeds.forEach(b=>{b.disabled=!connected; b.setAttribute("aria-pressed",String(Number(b.dataset.speed)===speed));});
  get("photo-status").textContent=!connected ? "未接続" : url&&!stale ? "映像受信中" : "映像待ち";
  get("activity").textContent=connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中";
  get("drive-hint").classList.toggle("warn",connected && (!!warning || !!appNote));
  const message=warning || appNote;
  get("drive-hint").textContent=!connected ? "接続後、映像とセンサーを確認してください" :
    testing ? "車体アプリの動作と映像を確認中・走行停止" :
    message ? message :
    mock ? "模擬モード・走行なし・実センサー未使用" :
    !onboardReady() ? "車載映像待ち・走行停止" :
    !ready ? "外部カメラの映像待ち・走行停止" :
    external ? "外部カメラと車載映像を確認してください" : "映像とセンサーを確認してください";
}
function showStatus(status) {
  testing=status.program==="testing";
  const sample=/^S(--|\d{1,3}\.\d{2}),([01-]{5})#$/.exec(status.telemetry || "");
  const near=!!sample && Number(sample[1])>0 && Number(sample[1])<=2;
  const black=sample?.[2]==="11111";
  get("range").textContent=sample && sample[1]!=="--" ? sample[1]+" cm" : "未取得";
  get("lines").textContent=sample?.[2] || "-----";
  get("range").classList.toggle("warn",near);
  get("lines").classList.toggle("warn",black);
  get("motion").textContent=motions[status.motion] || "応答待ち";
  get("onboard-source").textContent=status.video ?
    "Wi-Fi Direct　"+status.video.mbps+" Mbps · "+status.video.fps+" fps" : "Wi-Fi Direct";
  const caption=programs[status.program];
  const version=status.version ? "  "+status.version : "";
  const limit=status.limit && status.limit<31 ? "　出力上限 "+status.limit+"%" : "";
  get("program").textContent=caption ? caption+version+limit : "PieCar 専用・手動操作";
  get("program").classList.toggle("warn",["rollback","skipped","unsupported"].includes(status.program));
  get("status").textContent=mock ? "接続中・模擬（走行なし）" : driveMode ? "実車・接続中" : "Wi-Fi Direct 接続中";
  const rejected=status.replySeq!==seenReply && status.reply?.startsWith("X");
  seenReply=status.replySeq;
  const danger=black || (near && drive.active!=="B");
  const reason=status.blocked || (rejected && status.reply) || (drive.active && danger && (black ? "XL#" : "XO#"));
  if(reason) {
    warning="停止・"+(reasons[reason] || "操作を確認してください");
    warningUntil=performance.now()+2200;
    if(drive.active) stop();
  } else if(performance.now()>=warningUntil || status.motion && status.motion!=="stop") {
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
  warning=appNote=""; testing=false;
  if (external) pcCamera.close();
  render();
  get("range").textContent="未取得";
  get("lines").textContent="-----";
  get("motion").textContent="未接続";
  get("onboard-source").textContent="Wi-Fi Direct";
  get("program").textContent="PieCar 専用・手動操作";
  for(const id of ["range","lines","program"]) get(id).classList.toggle("warn",false);
  get("status").textContent=message;
  try { await api.disconnect(); }
  finally { if (seq===generation) { busy=false; render(); } }
}
get("connect").onclick=async()=>{
  if(busy||connected)return;
  busy=true;const seq=++generation;render();get("status").textContent="Wi-Fi Direct 接続確認中… Windowsに確認が出た場合は承認してください。";
  try {
    const result=await api.connect();
    if(seq!==generation)return;
    holdSupported=result?.hold===true;
    mock=result?.mode==="mock";
    driveMode=result?.mode==="drive-v4";
    testing=result?.program==="testing";
    power=result?.power ?? null;
    connected=true;frame=accepted=seenReply=0;stale=false;
    if (external) void pcCamera.open();
    void loop(seq);
  } catch(e) {
    if(seq===generation) get("status").textContent=e.message.replace(/^Error invoking remote method 'wifi:connect': (?:Error: )?/,"");
  }
  finally {if(seq===generation){busy=false;render();}}
};
get("disconnect").onclick=()=>reset("切断しました");
document.querySelector('[data-dir="0"]').onclick=stop;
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
    if (!e.repeat) stop();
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
