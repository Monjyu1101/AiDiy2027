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
const stop=()=>{if(connected) void api.command("stop").catch(()=>{});};
function clear() {
  if(url) URL.revokeObjectURL(url);
  url=null;get("photo-image").removeAttribute("src");get("photo-image").hidden=true;get("photo-placeholder").hidden=false;
}
function render() {
  get("connect").disabled=connected||busy;
  get("disconnect").disabled=!connected&&!busy;
  document.querySelector('[data-dir="0"]').disabled=!connected;
  get("transfer").disabled=connected||busy;
  buttons.forEach(b=>{b.disabled=!connected||!url||stale;});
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
    if(url && age>=950 && !stale) {stale=true;render();await api.command("stop");}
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
  clearTimeout(timer);connected=false;busy=true;clear();render();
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
    await api.connect();
    if(seq!==generation)return;
    connected=true;frame=accepted=0;stale=false;void loop(seq);
  } catch(e){if(seq===generation)get("status").textContent=e.message;}
  finally {if(seq===generation){busy=false;render();}}
};
get("disconnect").onclick=()=>reset("切断しました");
document.querySelector('[data-dir="0"]').onclick=()=>api.command("stop");
for(const button of speeds) button.onclick=()=>{speed=Number(button.dataset.speed);render();};
for(const button of buttons) button.onclick=()=>{
  if (!button.disabled && performance.now()-accepted<950) void api.command("P"+button.dataset.dir+speed+"#");
};
document.querySelectorAll("[data-window]").forEach(button=>
  button.onclick=()=>{stop();desktop.窓(button.dataset.window);});
get("transfer").onclick=async()=>{
  if (connected || busy) return;
  try { await desktop.SD書き込み(); }
  catch { get("status").textContent="SD書き込みの案内を開けませんでした。"; }
};
setupRoboTitle({api:desktop,stop,report:text=>{get("status").textContent=text;}});
desktop.停止(stop);
document.addEventListener("keydown",e=>{if(e.code==="Escape"&&connected)void api.command("stop");});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&connected)void api.command("stop");});
render();
