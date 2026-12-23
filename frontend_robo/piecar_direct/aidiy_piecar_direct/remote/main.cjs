const {startDesktop} = require("../../../desktop/main.cjs");
const path = require("node:path");
const {ensureProfile, config} = require("./profile.cjs");
const {staged} = require("./program.cjs");
const {readMotorPower} = require("../../../desktop/piecar-speed.cjs");
const {windowsLink,waitForTransport,connectionMessage} = require("./transport.cjs");

let current, stopped="";
function disconnect(job=current, reason="") {
  if (!job || job !== current) return;
  stopped=reason;
  current=null;
  job.transport?.close();
  job.link?.close();
  job.abort.abort();
}
function directFeatures({win,ipcMain,trusted,sdBusy}) {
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
      job.link=await windowsLink(cfg.name,cfg.address,job.abort.signal);
      if (current!==job) { job.link.close(); throw Error("Canceled"); }
      job.link.child.once("exit",()=>disconnect(job,"Wi-Fi Direct終了・停止"));
      if (job.link.child.exitCode !== null || job.link.child.signalCode !== null) {
        throw Error("WindowsのWi-Fi Direct接続が終了しました。");
      }
      const t=await waitForTransport(job.link.pair,cfg,reason=>disconnect(job,reason),{signal:job.abort.signal});
      if (current!==job) {t.close();throw Error("Canceled");}
      job.transport=t;
      const {hold,pwmMax,mode,program}=t.status();
      job.power = pwmMax ? power : null;
      return {hold,power:job.power,mode,program};
    } catch(e) {
      disconnect(job);
      throw job.link ? await connectionMessage(e) : e;
    }
  });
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
    const numeric = typeof cmd==="string" && /^[PG][A-F][0-9]{2}#$/.test(cmd) && current?.power?.includes(cmd.slice(2,4));
    if (cmd==="stop" || (win.isFocused() && typeof cmd==="string" && (cmd==="R#" || numeric || /^[PG][A-F][1-3]#$/.test(cmd)))) {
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
