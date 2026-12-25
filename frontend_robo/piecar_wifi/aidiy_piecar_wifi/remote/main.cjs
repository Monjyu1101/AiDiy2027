const {startDesktop} = require("../../../desktop/main.cjs");
const path = require("node:path");
const {ensureProfile, config} = require("./profile.cjs");
const {staged} = require("./program.cjs");
const {readMotorPower} = require("../../../desktop/piecar-speed.cjs");
const {windowsLink,waitForTransport,connectionMessage} = require("./transport.cjs");
const {matchesPreset}=require("./wheels.js");
const {keys}=require("../../../protocol/robo_protocol.cjs");

let current, stopped="";
function disconnect(job=current, reason="") {
  if (!job || job !== current) return;
  stopped=reason;
  current=null;
  job.transport?.close();
  job.link?.close();
  job.abort.abort();
}
function directFeatures({win,ipcMain,send,trusted,sdBusy}) {
  // 起動時は設定のみ作成。失敗してもSD作成を妨げず、接続時に再試行して画面に理由を出す。
  const prepared = ensureProfile().catch(() => {});
  function receive(name, fn) {
    ipcMain.handle(name,(event,...args)=>{
      if (!trusted(event)) throw Error("Invalid window");
      return fn(...args);
    });
  }
  receive("wifi:connect", async ()=>{
    if (sdBusy()) throw Error("SD書き込み中です");
    if (current) throw Error("接続処理中です");
    stopped="";
    const job=current={abort:new AbortController()};
    try {
      await prepared;
      const cfg=await config();
      cfg.program=await staged(cfg.ca);
      const power=await readMotorPower();
      if (current!==job) throw Error("Canceled");
      const progress=message=>{if(current===job) send("wifi:progress",message);};
      job.link=await windowsLink(cfg.name,cfg.address,job.abort.signal,progress);
      if (current!==job) { job.link.close(); throw Error("Canceled"); }
      job.link.child.once("exit",()=>disconnect(job,"Wi-Fi Direct終了・停止"));
      if (job.link.child.exitCode !== null || job.link.child.signalCode !== null) {
        throw Error("WindowsのWi-Fi Direct接続が終了しました。");
      }
      progress("IP取得済み。車体の応答と認証を確認中…");
      const t=await waitForTransport(job.link.pair,cfg,reason=>disconnect(job,reason),{signal:job.abort.signal});
      if (current!==job) {t.close();throw Error("Canceled");}
      job.transport=t;
      const {mode,program,renewMs}=t.status();
      job.power = power.map(Number);
      return {power:job.power,mode,program,renewMs};
    } catch(e) {
      disconnect(job);
      throw job.link || e.code==="WFD_REGISTRATION_FAILED" ? await connectionMessage(e) : e;
    }
  });
  receive("wifi:initialize",()=>win.isFocused() ? current?.transport?.initialize() ?? null : null);
  receive("wifi:moduleStatus",(_,device)=>current?.transport?.moduleStatus(device) ?? null);
  receive("wifi:updateModule",(_,device)=>win.isFocused() ? current?.transport?.updateModule(device) ?? null : null);
  receive("wifi:disconnect",()=>disconnect());
  receive("wifi:frame", after=>{
    if (!Number.isInteger(after)) return null;
    const data=current?.transport?.frame(after);
    if (!data) return null;
    // 受信バッファからJPEG領域だけを切り出し、画像ごとのBase64変換を避ける。
    const {buffer,byteOffset,byteLength}=data.frame;
    return {id:data.id,jpeg:buffer.slice(byteOffset,byteOffset+byteLength)};
  });
  receive("wifi:shown", id=>current?.transport?.acknowledge(id));
  receive("wifi:status",()=>({connected:!!current?.transport,stopped,...current?.transport?.status()}));
  receive("wifi:command",cmd=>{
    const stop=keys(cmd,["命令"]) && ["停止","全体停止","強制停止"].includes(cmd.命令);
    const renew=keys(cmd,["method"]) && cmd.method==="renewAction";
    if (stop || (win.isFocused() && (renew || matchesPreset(cmd,current?.power)))) {
      return current?.transport?.command(cmd) ?? false;
    }
    return false;
  });
  win.on("blur",()=>current?.transport?.command({命令:"停止"}));
  // Close and crash must stop even if the renderer cannot send an IPC message.
  win.on("closed",()=>disconnect());
  return {dispose: disconnect, canPrepareSd: () => !current};
}
startDesktop({
  title: "AiDiy PieCar Wi-Fi Control", kind: "piecar-wifi",
  appDir: __dirname, environment: path.resolve(__dirname,"../../.piecar"),
  guide: path.resolve(__dirname,"../_index.html"),
  assemblyGuide: 'https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/',
  features: directFeatures,
});
