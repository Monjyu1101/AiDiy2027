const {startDesktop} = require("../../../desktop/main.cjs");
const path = require("node:path");
const sonar=require("../../assets/piecar-sonar.js");
const {ensureProfile, config, bluetoothProof} = require("./profile.cjs");
const {latest} = require("./program.cjs");
const {readMotorPower} = require("../../../desktop/piecar-speed.cjs");
const {connectRegistered,connectionMessage} = require("./transport.cjs");
const {matchesPreset}=require("./wheels.js");
const {keys}=require("../../../protocol/robo_protocol.cjs");

let current, stopped="", bluetooth=false, resume;
function disconnect(job=current, reason="", recoverable=false) {
  if (job !== current) return;
  // 機器の照合値は現在の接続操作中だけ保持し、画面へは再接続できるかどうかだけを渡す。
  const state=job?.transport?.status();
  resume=(recoverable && state && job.peer && !job.locked && !state.locked && !state.resetting &&
    !state.updating && state.program!=="testing") ? {peer:job.peer} : undefined;
  if (!job) return;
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
  receive("wifi:connect", async (recover=false)=>{
    if (sdBusy()) throw Error("SD書き込み中です");
    if (bluetooth || current) throw Error("接続処理中です");
    if (recover && !resume) throw Error("再接続先の登録を確認できません。");
    stopped="";
    const job=current={abort:new AbortController(),...(recover ? resume : {})};
    const confirming=!!job.pendingRelease;
    resume=undefined;
    try {
      await prepared;
      const cfg=await config();
      cfg.latest=await latest(cfg.ca);
      const power=await readMotorPower();
      cfg.focused=()=>current===job && !job.locked && win.isFocused();
      cfg.lowPower=Number(power[0])/100;
      if (current!==job) throw Error("Canceled");
      const progress=message=>{if(current===job) send("wifi:progress",message);};
      const t=await connectRegistered(job,cfg,progress,(reason,retry)=>disconnect(job,reason,retry));
      if (current!==job) {t.close();throw Error("Canceled");}
      job.transport=t;
      const {mode,program,renewMs}=t.status();
      job.power = power.map(Number);
      return {power:job.power,mode,program,renewMs};
    } catch(e) {
      const retry=current===job && !job.abort.signal.aborted && !job.locked && job.peer && job.retryMessage;
      disconnect(job);
      if(retry) {
        resume={peer:job.peer,pendingRelease:job.pendingRelease};
        return {recoverable:true,stopped:job.retryMessage,received:!confirming && !!job.pendingRelease};
      }
      throw job.link || e.code==="WFD_REGISTRATION_FAILED" || e.code?.startsWith("WFD_LINK_FAILED_")
        ? await connectionMessage(e) : e;
    }
  });
  for(const mode of ["track","pilot"]) {
    receive("wifi:"+mode,enabled=>{
      const job=current;
      if(!job?.transport || typeof enabled!=="boolean") return false;
      if(enabled && (!win.isFocused() || job.locked || sdBusy())) return false;
      return job.transport[mode](enabled);
    });
  }
  receive("wifi:initialize",()=>win.isFocused() ? current?.transport?.initialize() ?? null : null);
  receive("wifi:getLogs",()=>current?.transport?.getLogs() ?? null);
  receive("wifi:moduleStatus",device=>current?.transport?.moduleStatus(device) ?? null);
  receive("wifi:updateModule",device=>win.isFocused() ? current?.transport?.updateModule(device) ?? null : null);
  receive("wifi:removeModule",(device,expected)=>win.isFocused() && keys(expected,["version","highestVersion","sha"])
    ? current?.transport?.removeModule(device,expected) ?? null : null);
  receive("wifi:disconnect",()=>disconnect());
  receive("wifi:frame", after=>{
    if (!Number.isInteger(after)) return null;
    const data=current?.transport?.frame(after);
    if (!data) return null;
    // 受信バッファからJPEG領域だけを切り出し、画像ごとのBase64変換を避ける。
    const {buffer,byteOffset,byteLength}=data.frame;
    return {id:data.id,jpeg:buffer.slice(byteOffset,byteOffset+byteLength),box:data.face?.box ?? null,point:data.face?.point ?? null};
  });
  receive("wifi:shown", id=>current?.transport?.acknowledge(id));
  receive("wifi:status",()=>({connected:!!current?.transport,stopped,recoverable:!!resume,...current?.transport?.status()}));
  receive("wifi:command",cmd=>{
    const stop=keys(cmd,["命令"]) && ["停止","全体停止","強制停止"].includes(cmd.命令);
    if(stop && cmd.命令==="強制停止") {
      resume=undefined;
      if (current) current.locked=true;
    }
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
      resume=undefined;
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
