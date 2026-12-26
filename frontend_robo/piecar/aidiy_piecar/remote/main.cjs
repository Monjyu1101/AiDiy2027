const {startDesktop} = require("../../../desktop/main.cjs");
const path = require("node:path");
const sonar=require("../../assets/piecar-sonar.js");
const {ensureProfile, config, bluetoothProof} = require("./profile.cjs");
const {latest} = require("./program.cjs");
const {readMotorPower} = require("../../../desktop/piecar-speed.cjs");
const {connectRegistered,connectionMessage} = require("./transport.cjs");
const {matchesPreset}=require("./wheels.js");
const {keys}=require("../../../protocol/robo_protocol.cjs");

let current, stopped="", bluetooth=false;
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
  receive("wifi:btProof", async challenge=>{
    if (!bluetooth || current || sdBusy()) throw Error("BT 接続を選択してください");
    return bluetoothProof((await config()).token,challenge);
  });
  receive("wifi:connect", async ()=>{
    if (sdBusy()) throw Error("SD書き込み中です");
    if (bluetooth || current) throw Error("接続処理中です");
    stopped="";
    const job=current={abort:new AbortController()};
    try {
      await prepared;
      const cfg=await config();
      cfg.latest=await latest(cfg.ca);
      const power=await readMotorPower();
      if (current!==job) throw Error("Canceled");
      const progress=message=>{if(current===job) send("wifi:progress",message);};
      const t=await connectRegistered(job,cfg,progress,reason=>disconnect(job,reason));
      if (current!==job) {t.close();throw Error("Canceled");}
      job.transport=t;
      const {mode,program,renewMs}=t.status();
      job.power = power.map(Number);
      return {power:job.power,mode,program,renewMs};
    } catch(e) {
      disconnect(job);
      throw job.link || e.code==="WFD_REGISTRATION_FAILED" || e.code?.startsWith("WFD_LINK_FAILED_")
        ? await connectionMessage(e) : e;
    }
  });
  receive("wifi:initialize",()=>win.isFocused() ? current?.transport?.initialize() ?? null : null);
  receive("wifi:getLogs",()=>current?.transport?.getLogs() ?? null);
  let saving=false;
  receive("piecar:saveLogs",async rows=>{
    if(!win.isFocused() || saving || sdBusy()) return "busy";
    saving=true;
    try {
      const data=require("../../../protocol/robo_logs.js").jsonl(rows);
      if(!data) return "empty";
      const now=new Date(), pad=n=>String(n).padStart(2,"0");
      const when=now.getFullYear()+[now.getMonth()+1,now.getDate(),now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join("");
      const result=await require("electron").dialog.showSaveDialog(win,{
        title:"Pi のログを保存",defaultPath:"PieCar_"+when+".jsonl",
        filters:[{name:"JSON Lines",extensions:["jsonl"]}],
      });
      if(result.canceled || !result.filePath) return "cancel";
      if(path.extname(result.filePath).toLowerCase()!==".jsonl") return "extension";
      await require("node:fs/promises").writeFile(result.filePath,data,{encoding:"utf8",flag:"wx",mode:0o600});
      return "saved";
    } catch(e) {return e.code==="EEXIST" ? "exists" : "error";}
    finally {saving=false;}
  });
  receive("wifi:moduleStatus",device=>current?.transport?.moduleStatus(device) ?? null);
  receive("wifi:updateModule",device=>win.isFocused() ? current?.transport?.updateModule(device) ?? null : null);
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
    const point=keys(cmd,["命令","角度"]) && cmd.命令==="角度を指定" && sonar.valid(cmd.角度);
    const renew=keys(cmd,["method"]) && cmd.method==="renewAction";
    if (stop || (win.isFocused() && (point || renew || matchesPreset(cmd,current?.power)))) {
      return current?.transport?.command(cmd) ?? false;
    }
    return false;
  });
  win.on("blur",()=>current?.transport?.command({命令:"停止"}));
  // Close and crash must stop even if the renderer cannot send an IPC message.
  win.on("closed",()=>disconnect());
  return {
    dispose: disconnect, canPrepareSd: () => !current && !bluetooth,
    beginBluetooth() {
      if (current || sdBusy()) return false;
      bluetooth=true;
      return true;
    },
    endBluetooth() { bluetooth=false; },
  };
}
startDesktop({
  title: "AiDiy PieCar Control", kind: "piecar",
  appDir: __dirname, environment: path.resolve(__dirname,"../../.piecar"),
  guide: path.resolve(__dirname,"../_index.html"),
  assemblyGuide: 'https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/',
  deviceMatches:device => device.deviceName === "AiDiy PieCar BT",
  features: directFeatures,
});
