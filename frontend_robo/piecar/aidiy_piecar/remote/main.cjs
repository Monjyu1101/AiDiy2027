const {startDesktop} = require("../../../desktop/main.cjs");
const path = require("node:path");
const sonar=require("../../assets/piecar-sonar.js");
const {ensureProfile, config, bluetoothProof} = require("./profile.cjs");
const {latest} = require("./program.cjs");
const {readMotorPower} = require("../../../desktop/piecar-speed.cjs");
const {connectRegistered,connectionMessage,btDiagnostic} = require("./transport.cjs");
const {createConnectionLog} = require("./connection-log.cjs");
const journal=createConnectionLog();
const {decodeSpeech} = require("./audio.cjs");
const {voicePilot} = require("./voice-pilot.cjs");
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
  job.pauseRepeat?.("切断");
  current=null;
  job.trace.end(reason,job.transport?.syncTiming?.());
  job.transport?.close();
  job.link?.close();
  job.abort.abort();
}
function directFeatures({win,ipcMain,send,trusted,sdBusy}) {
  function log(機能,イベント,data) {
    console.log(JSON.stringify({時刻:new Date().toISOString(),機能,イベント,...data}));
  }
  let btTrace;
  ipcMain.on("piecar:btLog",(event,stage,value)=>{
    if(!bluetooth || !trusted(event)) return;
    const detail=btDiagnostic(stage,value);
    if(detail) {
      btTrace?.bluetooth(stage,detail);
      log("Bluetooth",stage,{段階:detail});
    }
  });
  const decode=(bytes,signal)=>decodeSpeech(win.webContents,bytes,signal);
  const autonomy=voicePilot({decode,preloadText:true,expression:value=>current?.transport?.expression(value),log:(event,data)=>{
      log("AI自律",event,data);
      current?.trace?.pilot?.(event,data);
    },
    report:data=>send("wifi:pilotReport",data),repeatContext,onRepeat:(on,active,reason)=>send("wifi:repeatState",on,active,reason)});
  let asking=false;
  const closing=new AbortController();
  function pauseRepeat(reason) {
    if(autonomy.repeating()) autonomy.pauseRepeat(reason);
  }
  // 反復にも通常のテキスト依頼と同じ権限・観測を毎回取り直す。前回の操作関数は使い回さない。
  function repeatContext(operation,stoppedAt) {
    if(closing.signal.aborted || !win.isFocused() || bluetooth || sdBusy()) return null;
    const job=current;
    if(!job) return operation==="Codex" ? {signal:closing.signal} : null;
    const state=job.transport?.status();
    if(job.locked || !state || state.locked || state.updating || state.resetting || state.program==="testing") return {halt:"車体準備中"};
    if(state.faces?.holding || state.blocked || state.rejection) return {halt:"保護停止"};
    if(operation!=="Codex") {
      const {faces,audio,telemetry}=state;
      if(!faces?.automatic || !faces.voiceOnly || !state.cameraOn ||
          audio?.mode!=="AI自律" || !audio.mic || !audio.speaker || audio.closed) return {halt:"自律操縦待ち"};
      // 車輪の停止と距離計の正面復帰を待つ。途中の音声指令の優先判定は voicePilot で行う。
      if(!faces.ready || !telemetry || state.motion!=="停止" || state.pointing || telemetry.操縦連動 ||
          telemetry.角度変更中 || telemetry.角度!==0) return {wait:true};
    }
    const context=job.transport.prompt(stoppedAt,true);
    if(operation!=="Codex" && !context?.execute) return {halt:"操作権限なし"};
    if(operation!=="Codex" && !context.observation) return {wait:true};
    return {...context,signal:job.abort.signal};
  }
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
  receive("wifi:connect", async (recover=false,camera=true,mic=true,wheels=true)=>{
    if (sdBusy()) throw Error("SD書き込み中です");
    if (bluetooth || current) throw Error("接続処理中です");
    if (recover && !resume) throw Error("再接続先の登録を確認できません。");
    stopped="";
    const job=current={abort:new AbortController(),trace:journal.start("Wi-Fi"),...(recover ? resume : {})};
    const confirming=!!job.pendingRelease;
    resume=undefined;
    try {
      await prepared;
      const cfg=await config();
      cfg.camera=camera===true;
      cfg.mic=mic===true;
      cfg.wheels=wheels===true;
      // 試用版の確定には本物の映像確認が必要。カメラオフなら保存済みの版を使う。
      cfg.latest=cfg.camera ? await latest(cfg.ca) : null;
      const power=await readMotorPower();
      cfg.focused=()=>current===job && !job.locked && win.isFocused();
      cfg.lowPower=Number(power[0])/100;
      cfg.autonomy=autonomy;
      cfg.trace=job.trace;
      cfg.connectionLog=(event,data)=>{
        job.trace.step(event,data);
        log("Wi-Fi Direct",event,data);
      };
      // TLS のバッファ全体を共有せず、この接続の PCM 部分だけを画面へ渡す。
      cfg.onAudio=pcm=>{
        if(current===job && job.transport)
          send("wifi:audio",pcm.buffer.slice(pcm.byteOffset,pcm.byteOffset+pcm.byteLength),Date.now());
      };
      if (current!==job) throw Error("Canceled");
      const progress=message=>{if(current===job) send("wifi:progress",message);};
      job.trace.step?.("prepared");
      const t=await connectRegistered(job,cfg,progress,(reason,retry)=>disconnect(job,reason,retry));
      if (current!==job) {t.close();throw Error("Canceled");}
      job.transport=t;
      job.pauseRepeat=pauseRepeat;
      autonomy.startConversation(job.abort.signal);
      const {mode,program,renewMs}=t.status();
      job.power = power.map(Number);
      return {power:job.power,mode,program,renewMs};
    } catch(e) {
      const retry=current===job && !job.abort.signal.aborted && !job.locked && job.peer && job.retryMessage;
      if(current===job && !job.abort.signal.aborted) job.trace.failure(e);
      disconnect(job);
      if(retry) {
        resume={peer:job.peer,pendingRelease:job.pendingRelease,connectUntil:job.connectUntil,useSaved:job.useSaved};
        return {recoverable:true,stopped:job.retryMessage,remainingMs:job.remainingMs,received:!confirming && !!job.pendingRelease};
      }
      throw job.link || e.code==="WFD_REGISTRATION_FAILED" || e.code?.startsWith("WFD_LINK_FAILED_")
        ? await connectionMessage(e) : e;
    }
  });
  for(const mode of ["track","pilot","gesture","follow","echo"]) {
    receive("wifi:"+mode,(enabled,holdOnly=false,gestures=true,audioMode,follow=true)=>{
      const job=current;
      if(!job?.transport || typeof enabled!=="boolean") return false;
      if(enabled && (!win.isFocused() || job.locked || sdBusy())) return false;
      if(mode==="pilot" && (!enabled || holdOnly || audioMode!=="AI自律")) pauseRepeat("操縦切替");
      if(mode==="pilot") return job.transport.pilot(enabled,holdOnly===true,gestures===true,audioMode,follow===true);
      return job.transport[mode](enabled);
    });
  }
  receive("wifi:wheels",enabled=>{
    if(!current?.transport || typeof enabled!=="boolean" ||
       enabled && (!win.isFocused() || current.locked || sdBusy())) return false;
    return current.transport.setWheels(enabled);
  });
  receive("wifi:media",(device,enabled)=>{
    if(!current?.transport || !["車載カメラ","マイク"].includes(device) || typeof enabled!=="boolean" ||
       (enabled && (!win.isFocused() || current.locked || sdBusy()))) return false;
    if(!enabled) pauseRepeat("機器休止");
    return current.transport.media(device,enabled);
  });
  receive("wifi:audioMode",mode=>{
    if(mode!=="AI自律") pauseRepeat("解析切替");
    return win.isFocused() && !current?.locked && !sdBusy() && (current?.transport?.audioMode(mode,true) ?? false);
  });
  receive("wifi:repeat",on=>{
    if(typeof on!=="boolean" || on && (!win.isFocused() || bluetooth || sdBusy() || current?.locked ||
        current && !current.transport || !autonomy.available())) return false;
    return autonomy.repeat(on);
  });
  receive("wifi:autonomyAvailable",()=>autonomy.probe());
  receive("wifi:pauseRepeat",()=>pauseRepeat("画面操作"));
  receive("wifi:ask",async (text,autonomous)=>{
    if(asking || !win.isFocused() || bluetooth || current?.locked || sdBusy() ||
        current && !current.transport || typeof autonomous!=="boolean" ||
        typeof text!=="string" || !text.trim() || text.length>200 || /[\p{Cc}]/u.test(text)) return false;
    asking=true;
    try {
      const job=current,context=job?.transport?.prompt();
      const signal=job ? job.abort.signal : closing.signal;
      // 選択を記憶していても、音声解析オフのテキスト依頼を勝手に反復しない。
      return await autonomy.ask(text,signal,{...context,allowRepeat:autonomous});
    } catch { return false; }
    finally { asking=false; }
  });
  receive("wifi:codexReview",()=>autonomy.review());
  receive("wifi:codexResolve",(id,accept)=>{
    if(!win.isFocused() || bluetooth || current?.locked || sdBusy()) return false;
    if(current && accept) {
      const state=current.transport?.status();
      if(!state || state.faces?.automatic || state.updating || state.resetting || state.locked ||
          state.telemetry?.方向!=="停止" || state.telemetry.角度変更中) return false;
    }
    return autonomy.resolve(id,accept);
  });
  receive("wifi:initialize",()=>{
    pauseRepeat("初期化");
    return win.isFocused() ? current?.transport?.initialize() ?? null : null;
  });
  receive("wifi:getLogs",()=>current?.transport?.getLogs() ?? null);
  receive("wifi:testSpeaker",()=>win.isFocused() && !current?.locked && !sdBusy() &&
    (current?.transport?.testSpeaker() ?? false));
  receive("wifi:moduleStatus",device=>current?.transport?.moduleStatus(device) ?? null);
  receive("wifi:updateModule",device=>win.isFocused() ? current?.transport?.updateModule(device) ?? null : null);
  receive("wifi:removeModule",(device,expected)=>win.isFocused() && keys(expected,["version","highestVersion","sha"])
    ? current?.transport?.removeModule(device,expected) ?? null : null);
  receive("wifi:disconnect",()=>{pauseRepeat("切断");disconnect();});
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
      if(!renew) pauseRepeat(stop ? "停止操作" : "手動操作");
      return current?.transport?.command(cmd) ?? false;
    }
    return false;
  });
  win.on("blur",()=>{
    pauseRepeat("画面離脱");
    current?.transport?.command({命令:"停止"});
  });
  // Close and crash must stop even if the renderer cannot send an IPC message.
  win.on("closed",()=>{closing.abort();disconnect();autonomy.close();});
  return {
    dispose: disconnect, canPrepareSd: () => !current && !bluetooth,
    beginBluetooth() {
      if (current || sdBusy()) return false;
      resume=undefined;
      pauseRepeat("接続変更");
      bluetooth=true;
      btTrace ??=journal.start("BT");
      return true;
    },
    endBluetooth() { btTrace?.end();btTrace=null;bluetooth=false; },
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
