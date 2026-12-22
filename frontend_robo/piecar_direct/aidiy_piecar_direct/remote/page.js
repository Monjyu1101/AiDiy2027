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
const motionKeys={ArrowUp:"A",ArrowDown:"B",ArrowLeft:"C",ArrowRight:"D",
  KeyW:"A",KeyS:"B",KeyA:"C",KeyD:"D",KeyQ:"E",KeyE:"F"};
const canDrive=()=>connected && !document.hidden && document.hasFocus() && !document.querySelector("main").inert &&
  !!url && !stale && performance.now()-accepted<950;
let seenReply=0, holdSupported=false;
const drive=createRoboMotionTimer({
  period:()=>holdSupported ? 1000 : 430,
  send:(dir,first)=>canDrive() && api.command(holdSupported ? (first ? "G"+dir+speed+"#" : "R#") : "P"+dir+speed+"#"),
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
function render() {
  get("connect").disabled=connected||busy;
  get("disconnect").disabled=!connected&&!busy;
  document.querySelector('[data-dir="0"]').disabled=!connected;
  get("transfer").disabled=connected||busy;
  buttons.forEach(b=>{
    b.disabled=!connected||!url||stale;
    b.classList.toggle("pressed",b.dataset.dir===drive.active);
  });
  speeds.forEach(b=>{b.disabled=!connected; b.setAttribute("aria-pressed",String(Number(b.dataset.speed)===speed));});
  get("photo-status").textContent=!connected ? "未接続" : url&&!stale ? "映像受信中" : "映像待ち";
  get("activity").textContent=connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中";
  get("drive-hint").textContent=connected && (stale || !url) ? "映像待ち・走行停止" : "接続後、映像とセンサーを確認してください";
}
async function loop(seq) {
  if(seq!==generation) return;
  try {
    const status=await api.status();
    if(seq!==generation) return;
    if(!status.connected) { await reset("切断・停止"); return; }
    const sample=/^S(--|\d+\.\d{2}),([01-]{5})#$/.exec(status.telemetry || "");
    get("range").textContent=sample && sample[1]!=="--" ? sample[1]+" cm" : "未取得";
    get("lines").textContent=sample?.[2] || "-----";
    if(status.reply && status.reply.startsWith("X")) get("status").textContent="停止・操作保留："+status.reply;
    else get("status").textContent="Wi-Fi Direct 接続中";
    if(status.replySeq!==seenReply) {
      seenReply=status.replySeq;
      if (drive.active && status.reply?.startsWith("X")) stop();
    }
    if (drive.active && sample &&
        (sample[2]==="11111" || (drive.active!=="B" && Number(sample[1])>0 && Number(sample[1])<=2))) stop();
    const v=await api.frame(frame);
    if(seq!==generation) return;
    if(v) {
      frame=v.id;
      const data=Uint8Array.from(atob(v.jpeg),x=>x.charCodeAt(0));
      const next=URL.createObjectURL(new Blob([data],{type:"image/jpeg"}));
      const decoded=new Image();decoded.src=next;
      try {
        await decoded.decode();
        if(seq!==generation) {URL.revokeObjectURL(next);return;}
        if(url) URL.revokeObjectURL(url);
        get("photo-image").src=url=next;get("photo-image").hidden=false;get("photo-placeholder").hidden=true;
        accepted=performance.now();stale=false;
      } catch {URL.revokeObjectURL(next);}
      if (url===next) await api.shown(v.id);
    }
    if(seq!==generation) return;
    const age=performance.now()-accepted;
    if(url && age>=950 && !stale) {stale=true;stop();}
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
  clearTimeout(timer);held.clear();drive.cancel();connected=false;busy=true;clear();render();
  get("range").textContent="未取得";
  get("lines").textContent="-----";
  get("status").textContent=message;
  try { await api.disconnect(); }
  finally { if (seq===generation) { busy=false; render(); } }
}
get("connect").onclick=async()=>{
  if(busy||connected)return;
  busy=true;const seq=++generation;render();get("status").textContent="Wi-Fi Direct 接続確認中…";
  try {
    const result=await api.connect();
    if(seq!==generation)return;
    holdSupported=result?.hold===true;
    connected=true;frame=accepted=seenReply=0;stale=false;void loop(seq);
  } catch(e){if(seq===generation)get("status").textContent=e.message;}
  finally {if(seq===generation){busy=false;render();}}
};
get("disconnect").onclick=()=>reset("切断しました");
document.querySelector('[data-dir="0"]').onclick=stop;
for(const button of speeds) button.onclick=()=>{if(drive.active) stop();speed=Number(button.dataset.speed);render();};
for(const button of buttons) held.pointer(button,button.dataset.dir);
document.querySelectorAll("[data-window]").forEach(button=>
  button.onclick=()=>{stop();desktop.窓(button.dataset.window);});
get("transfer").onclick=async()=>{
  if (connected || busy) return;
  try { await desktop.SD書き込み(); }
  catch { get("status").textContent="SD書き込みの案内を開けませんでした。"; }
};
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
document.addEventListener("visibilitychange",()=>{if(document.hidden) stop();});
render();
