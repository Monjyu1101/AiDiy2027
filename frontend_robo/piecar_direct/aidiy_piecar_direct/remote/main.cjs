const {startDesktop} = require("../../../desktop/main.cjs");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {isIPv4} = require("node:net");
const {windowsLink,waitForTransport} = require("./transport.cjs");

let current;
const profile=path.join(os.homedir(),".aidiy","piecar_direct.json");
async function config() {
  let settings;
  try { settings=JSON.parse((await fs.readFile(profile,"utf8")).replace(/^\uFEFF/,"")); }
  catch(e) {
    if (e.code==="ENOENT") throw Error("初回のみ、操作ガイドに沿って .aidiy\\piecar_direct.json を準備してください。");
    throw Error("piecar_direct.json を読み込めません。ファイルの形式を確認してください。");
  }
  const {name,address,port=18473,certificate,tokenFile} = settings;
  const oct=String(address).split(".").map(Number);
  if (typeof name !== "string" || !name.trim() || /[\x00-\x1f\x7f]/.test(name) || name.length > 64 ||
      !isIPv4(address) || !(oct[0]===10 || (oct[0]===172 && oct[1]>=16 && oct[1]<=31) ||
      (oct[0]===192 && oct[1]===168)) || !Number.isInteger(port) || port<1024 || port>65535 ||
      typeof certificate !== "string" || typeof tokenFile !== "string") throw Error("piecar_direct.json の内容を確認してください");
  const ca=await fs.readFile(path.resolve(path.dirname(profile),certificate));
  const token=(await fs.readFile(path.resolve(path.dirname(profile),tokenFile),"utf8")).trim();
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(token)) throw Error("Piと同じ専用トークンを確認してください");
  return {name,address,port,ca,token};
}
function disconnect(job=current) {
  if (!job || job !== current) return;
  current=null;
  job.transport?.close();
  job.link?.close();
  job.abort.abort();
}
function directFeatures({win,ipcMain,trusted}) {
  function receive(name, fn) {
    ipcMain.handle(name,(event,...args)=>{
      if (!trusted(event)) throw Error("Invalid window");
      return fn(...args);
    });
  }
  receive("wifi:connect", async ()=>{
    if (current) throw Error("接続処理中です");
    const job=current={abort:new AbortController()};
    try {
      const cfg=await config();
      if (current!==job) throw Error("Canceled");
      job.link=await windowsLink(cfg.name,cfg.address,job.abort.signal);
      if (current!==job) { job.link.close(); throw Error("Canceled"); }
      job.link.child.once("exit",()=>disconnect(job));
      if (job.link.child.exitCode !== null || job.link.child.signalCode !== null) {
        throw Error("WindowsのWi-Fi Direct接続が終了しました。");
      }
      const t=await waitForTransport(job.link.pair,cfg,()=>disconnect(job),{signal:job.abort.signal});
      if (current!==job) {t.close();throw Error("Canceled");}
      job.transport=t;
      return {hold:t.status().hold};
    } catch(e) { disconnect(job); throw e; }
  });
  receive("wifi:disconnect",()=>disconnect());
  receive("wifi:frame", after=>{
    if (!Number.isInteger(after)) return null;
    const data=current?.transport?.frame(after);
    return data ? {id:data.id,jpeg:data.frame.toString("base64")} : null;
  });
  receive("wifi:shown", id=>current?.transport?.acknowledge(id));
  receive("wifi:status",()=>({connected:!!current?.transport,...current?.transport?.status()}));
  receive("wifi:command",cmd=>{
    if (cmd==="stop" || (win.isFocused() && typeof cmd==="string" && (cmd==="R#" || /^[PG][A-F][1-3]#$/.test(cmd)))) {
      return current?.transport?.command(cmd) ?? false;
    }
    return false;
  });
  win.on("blur",()=>current?.transport?.command("stop"));
  // Close and crash must stop even if the renderer cannot send an IPC message.
  win.on("closed",()=>disconnect());
  return {dispose: disconnect, canPrepareSd: () => !current};
}
startDesktop({
  title: "AiDiy PieCar · Wi-Fi Direct", kind: "piecar-direct",
  appDir: __dirname, environment: path.resolve(__dirname,"../../.piecar"),
  guide: path.resolve(__dirname,"../../README.md"),
  assemblyGuide: 'https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/',
  features: directFeatures,
});
