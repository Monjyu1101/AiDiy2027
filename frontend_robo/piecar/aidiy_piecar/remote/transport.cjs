const {spawn,execFile} = require("node:child_process");
const {readFile} = require("node:fs/promises");
const {isIPv4} = require("node:net");
const path = require("node:path");
const tls = require("node:tls");
const {once} = require("node:events");
const {setTimeout:delay} = require("node:timers/promises");
const {format,prepareModule,syncFormat,needsCard} = require("./program.cjs");
const robo = require("../../../protocol/robo_protocol.cjs");
const {roboLocalTime}=require("../../../protocol/robo_time.js");
const {controller} = require("./controller.cjs");

const RETRYABLE = new Set(["ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT"]);

// PCの接続先を変更しない。ネットワーク名や機器の識別子は画面・ログに渡さない。
function radioHint(interfaces, capabilities) {
  const bands=[...interfaces.matchAll(/^\s*(?:Band|バンド|周波数帯)\s*[:：]\s*([\d.]+)\s*GHz\s*$/gmi)];
  const limits=[...capabilities.matchAll(/^\s*(?:Number of Concurrent Channels Supported|サポートされる同時チャネル数)\s*[:：]\s*(\d+)\s*$/gmi)];
  if (bands.length!==1 || limits.length!==1 || limits[0][1]!=="1" || !["2.4","5","6"].includes(bands[0][1])) return "";
  const channels=[...interfaces.matchAll(/^\s*(?:Channel|チャネル|チャンネル)\s*[:：]\s*(\d{1,3})\s*$/gmi)];
  const channel=channels.length===1 ? "・"+channels[0][1]+"ch" : "";
  return `PCは${bands[0][1]}GHz${channel}・同時1チャンネルです。`;
}

async function currentRadioHint() {
  if (process.platform!=="win32") return "";
  const exe=path.join(process.env.SystemRoot || "C:\\Windows","System32","netsh.exe");
  const show=what=>new Promise(resolve=>{
    execFile(exe,["wlan","show",what],{windowsHide:true,timeout:3000,encoding:"buffer"},(err,out)=>{
      if(err) return resolve("");
      const text=out.toString("utf8");
      resolve(text.includes("\uFFFD") ? new TextDecoder("shift_jis").decode(out) : text);
    });
  });
  return radioHint(...await Promise.all([show("interfaces"),show("wirelesscapabilities")]));
}

async function connectionMessage(error, readHint=currentRadioHint) {
  if (error?.afterHandshake) return error;
  const link=/^WFD_LINK_FAILED_([0-9A-F]{8})$/.exec(error?.code);
  if (link) {
    const hint=link[1]==="8007001F" ? await readHint() : "";
    return Error("ペアリング済み。Wi-Fi Direct 参加失敗（0x"+link[1]+"）。"+hint+"BT で Pi ログを確認できます。");
  }
  if (error?.code==="WFD_REGISTRATION_FAILED") {
    const hint=await readHint();
    return Error(error.message+" "+(hint || "SDの登録PCと車体の無線待ち受けを確認してください。"));
  }
  if (error?.code==="EADDRNOTAVAIL") return Error("ペアリング済み。Wi-Fi Direct のアドレスが失われました。約1分後に再接続してください。");
  if (!RETRYABLE.has(error?.code)) return error;
  if (error.code==="ECONNREFUSED") return Error("ペアリング済み。車体のIP取得済み。Pi側の待ち受けを確認してください。");
  const hint=await readHint();
  return Error("ペアリング済み。IP取得後に応答なし。約1分後に再接続してください。"+(hint || ""));
}

function registrationError(message) {
  const status=message.slice("WFD_PAIRING_RESULT_".length);
  const problems={
    RemoteDeviceHasAssociation:"車体に以前の登録が残っています。PCと車体の登録の組み合わせを確認してください。",
    TooManyConnections:"Windowsの同時接続数が上限です。ほかのWi-Fi Direct接続を確認してください。",
    NotReadyToPair:"車体の登録準備ができていません。起動完了を待ってください。",
    AccessDenied:"Windowsがペアリングを許可しませんでした。",
    AuthenticationNotAllowed:"Windowsがこの機器の認証を許可しませんでした。",
    HardwareFailure:"Windowsの無線アダプターでエラーが発生しました。",
    NoSupportedProfiles:"Windowsと車体に共通する登録方式がありません。",
    ProtectionLevelCouldNotBeMet:"Windowsの要求する保護レベルで登録できません。",
    InvalidCeremonyData:"Windowsのペアリング手順を確認できません。",
    RequiredHandlerNotRegistered:"Windowsの登録確認を開始できませんでした。",
  };
  if (Object.hasOwn(problems,status)) return Error("車体を検出。"+problems[status]);
  return Object.assign(Error("車体を検出。Windowsの登録に失敗しました。"),{code:"WFD_REGISTRATION_FAILED"});
}

async function waitForTransport(pair, config, onClose, {signal, dial=openTransport, pause=delay}={}) {
  for (let attempt=0; ; attempt++) {
    signal?.throwIfAborted();
    try { return await dial(pair, config, onClose, signal); }
    catch (error) {
      signal?.throwIfAborted();
      // Never retry bad credentials, an unexpected certificate or an invalid protocol.
      if (error.afterHandshake || !RETRYABLE.has(error.code) || attempt >= (error.code==="ETIMEDOUT"?2:5)) throw error;
      await pause(900, undefined, {signal});
    }
  }
}

function endpoint(pairs, expected) {
  if (!Array.isArray(pairs)) throw Error("Windows did not return Wi-Fi Direct endpoints");
  const valid = pairs.filter(p => p?.remote === expected && isIPv4(p.remote) && isIPv4(p.local) &&
    p.local !== p.remote && !/^(127\.|169\.254\.)/.test(p.local) && p.local !== "0.0.0.0");
  if (valid.length !== 1) throw Error("PieCarのP2Pアドレスを取得できません。Pi側のDirect待機とDHCPを確認してください。");
  return valid[0];
}

// PowerShell は検索中の段階を1行ずつ、最後に両端のアドレスを配列で返す。
// 画面には段階と回数だけを渡し、機器の名前やアドレスを転送しない。
function discoveryMessages(progress) {
  let buffer="";
  return chunk=>{
    buffer+=chunk;
    if (buffer.length>8192) throw Error("Wi-Fi Direct の応答が長すぎます。");
    let end;
    while ((end=buffer.indexOf("\n"))>=0) {
      const line=buffer.slice(0,end);
      buffer=buffer.slice(end+1);
      let state;
      try { state=JSON.parse(line); }
      catch { throw Error("Wi-Fi Direct の応答を確認できません。"); }
      if (Array.isArray(state)) return state;
      if (state?.stage==="search" && Number.isInteger(state.attempt) && Number.isInteger(state.limit) &&
          state.attempt>=1 && state.attempt<=state.limit && state.limit<=99) {
        progress("車体を自動検索中（"+state.attempt+" / "+state.limit+"）");
      } else if (state?.stage==="pairing") progress("車体を検出。Windows のペアリングを確認してください。");
      else if (state?.stage==="link") progress("ペアリング済み。Wi-Fi Direct で接続中…");
      else if (state?.stage==="retry" && Number.isInteger(state.waitSeconds) && state.waitSeconds>0 && state.waitSeconds<=60)
        progress("車体の待機復帰を"+state.waitSeconds+"秒待って再検索します（2 / 2）…");
      else if (state?.stage==="retry") progress("無線グループへの参加を再試行中（2 / 2）…");
      else if (state?.stage==="ip") progress("車体からアドレスを取得中…");
      else throw Error("Wi-Fi Direct の接続段階を確認できません。");
    }
  };
}

async function windowsLink(name, expected, signal, progress=()=>{}) {
  if (process.platform !== "win32") throw Error("Windows Wi-Fi Direct is required");
  const script = await readFile(path.join(__dirname, "connect.ps1"), "utf8");
  const exe = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const child = spawn(exe, ["-NoLogo","-NoProfile","-NonInteractive","-EncodedCommand",
    Buffer.from(script, "utf16le").toString("base64")], {windowsHide: true, signal});
  child.on("error", () => {});
  child.stdin.on("error", () => {});
  child.stderr.setEncoding("utf8");
  child.stdin.write(name + "\n" + expected + "\n");
  let done = false;
  try {
    const pairs = await new Promise((resolve, reject) => {
      let stderr = "";
      const parse=discoveryMessages(progress);
      // 探索90秒、初回は登録70秒＋接続38秒、登録済みは接続38秒×2＋待機17秒＋再検索12秒、IP取得18秒。
      const timer = setTimeout(() => finish(Error("Wi-Fi Direct 接続がタイムアウトしました")), 230000);
      const onError = error => finish(error);
      const onExit = () => {
        const message = stderr.trim();
        if (message === "WFD_PAIRING_HANDLER") {
          finish(Error("PCのWi-Fi Directペアリング処理を準備できません。"));
        } else if (message === "WFD_NOT_PAIRABLE") {
          finish(Error("車体を検出。Windowsが登録できない状態です。「デバイスの追加」を閉じてください。"));
        } else if (message.startsWith("WFD_PAIRING_RESULT_")) {
          finish(registrationError(message));
        } else if (/^WFD_LINK_FAILED_[0-9A-F]{8}$/.test(message)) {
          finish(Object.assign(Error("Wi-Fi Direct 参加失敗"), {code:message}));
        } else if (message === "WFD_NOT_FOUND") {
          finish(Error("車体を検出できません。電源とSDの「初回設定済み」を確認してください。"));
        } else if (message === "WFD_SCAN_TIMEOUT") {
          finish(Error("Windowsの機器検索が時間切れです。PCのWi-Fiとアダプターを確認してください。"));
        } else if (message === "WFD_PAIRING_TIMEOUT") {
          finish(Error("ペアリングが時間切れです。Windowsの機器追加画面を閉じ、リモコンから再接続してください。"));
        } else if (message === "WFD_PAIRING_BUSY") {
          finish(Error("Windowsで機器を登録中です。機器追加画面を閉じて再接続してください。"));
        } else if (message === "WFD_PAIRING_REJECTED") {
          finish(Error("ペアリングできません。SDの初回設定に使ったWi-Fiアダプターか確認してください。"));
        } else if (message === "WFD_PAIRING_CANCELED") {
          finish(Error("Windowsのペアリングを中止しました。"));
        } else if (message === "WFD_MULTIPLE_MATCHES") {
          finish(Error("同名の機器が複数あります。対象の機器名を確認してください。"));
        } else finish(Error(message.slice(0, 250) || "WindowsのWi-Fi Direct接続を確認してください。"));
      };
      function finish(error, value) {
        clearTimeout(timer);
        child.stdout.off("data", onData);
        child.off("error", onError);
        child.off("close", onExit);
        if (error) reject(error); else resolve(value);
      }
      function onData(chunk) {
        try {
          const rows=parse(chunk);
          if (rows) finish(null,rows);
        } catch (e) { finish(e); }
      }
      child.stderr.on("data", b => { if (stderr.length < 4096) stderr += b; });
      child.stdout.on("data", onData);
      child.once("error", onError);
      child.once("close", onExit);
    });
    const pair = endpoint(pairs, expected);
    done = true;
    return {pair, child, close: () => child.stdin.end("\n")};
  } finally { if (!done) child.kill(); }
}

function parseFrames(onFrame) {
  let bytes = Buffer.alloc(0), last = 0;
  return data => {
    bytes = bytes.length ? Buffer.concat([bytes, data]) : data;
    while (bytes.length >= 8) {
      const id = bytes.readUInt32BE(0), size = bytes.readUInt32BE(4);
      if (!id || id <= last || size < 4 || size > 262144) throw Error("Invalid video frame header");
      if (bytes.length < 8 + size) return;
      const frame = bytes.subarray(8, 8 + size);
      if (frame.readUInt16BE(0) !== 0xffd8 || frame.readUInt16BE(size-2) !== 0xffd9) throw Error("Invalid JPEG");
      last = id;
      onFrame(id, frame);
      bytes = bytes.subarray(8 + size);
    }
  };
}

// 完全なJPEGの受信量を測る。TLSやWi-Fiのヘッダーを含む回線速度とは区別する。
function videoMeter(clock=()=>performance.now()) {
  let start=clock(), frames=0, bytes=0, measured=null;
  return {
    add(length) {
      const now=clock();
      frames++; bytes+=length;
      if(now-start>=1000) {
        measured={fps:Math.round(frames*1000/(now-start)),mbps:(bytes*8/(now-start)/1000).toFixed(2)};
        start=now; frames=bytes=0;
      }
    },
    read:()=>clock()-start>=2000 ? null : measured,
  };
}

// 署名済みドライバーを格納できたときだけ、同じ接続操作の中で一度グループを作り直す。
async function connectRegistered(job,config,progress,onClose,{link=windowsLink,open=waitForTransport,pause=delay}={}) {
  const signal=job.abort.signal;
  for(let attempt=0;attempt<2;attempt++) {
    signal.throwIfAborted();
    const channel=job.link=await link(config.name,config.address,signal,progress);
    if(signal.aborted) { channel.close(); signal.throwIfAborted(); }
    channel.child.once("exit",()=>{
      if(job.link===channel) onClose("Wi-Fi Direct終了・停止");
    });
    if(channel.child.exitCode!==null || channel.child.signalCode!==null)
      throw Error("WindowsのWi-Fi Direct接続が終了しました。");
    progress("IP取得済み。車体の応答と認証を確認中…");
    try {
      return await open(channel.pair,{...config,progress,reconnecting:attempt===1},onClose,{signal});
    } catch(e) {
      if(!config.latest || e.code!=="PIECAR_RESTART" || attempt) throw e;
      job.link=null;
      channel.close();
      progress("車体の制御プログラムを更新中。自動で再接続します…");
      await pause(4500,undefined,{signal});
    }
  }
}

async function openTransport(pair, config, onClose, signal) {
  const opts = {host:pair.remote, port:config.port, localAddress:pair.local,
    servername:"aidiy-piecar", ca:config.ca, rejectUnauthorized:true, minVersion:"TLSv1.2"};
  let ctrl, vid, controls, active=true, latest=null, session, ready=false;
  let mode, program="", programHash="", uploading=false, resetting=false;
  const release=config.latest;
  let offered=release ? null : config.program, syncing=false, restarting=false;
  function close(reason) {
    if (!active) return;
    active = false;
    controls?.dispose();
    ctrl?.destroy(); vid?.destroy();
    latest = null;
    signal?.removeEventListener("abort", close);
    if (ready) {
      const lag=controls?.delayed;
      onClose?.(lag ? "PCの定期送信が遅延・停止" : typeof reason==="string" ? reason : "切断・停止");
    }
  }
  function attach(s, label) {
    s.on("error",()=>close(label+"の通信エラー・停止"));
    s.on("close",()=>close(label+"の接続終了・停止"));
  }
  signal?.throwIfAborted();
  signal?.addEventListener("abort",close,{once:true});
  const secure = (socket, label) => Promise.race([
    once(socket,"secureConnect"), once(socket,"close").then(()=>{throw Error(label);}),
  ]);
  let afterHandshake = false;
  try {
    ctrl = tls.connect(opts);
    attach(ctrl,"制御");
    let tcpReady=false;
    ctrl.once("connect",()=>{tcpReady=true;});
    const onTimeout=()=>ctrl.destroy(tcpReady ? Error("車体のTLS応答がタイムアウトしました。") :
      Object.assign(Error("車体のIP取得後、TCP接続がタイムアウトしました。"),{code:"ETIMEDOUT"}));
    ctrl.setTimeout(3000,onTimeout);
    await secure(ctrl,"Wi-Fi Direct TLS 接続失敗");
    afterHandshake = true;
    ctrl.off("timeout",onTimeout);
    ctrl.setTimeout(20000, ()=>close("制御の応答なし・停止"));
    ctrl.write(robo.encode({role:"control",token:config.token,protocol:robo.protocol,version:robo.version,localTime:roboLocalTime(),
      ...(release?{sync:syncFormat}:offered?{program:offered.info}:{})}));
    const rpc=robo.client(line=>{
      if(!active || ctrl.writableLength>16384) throw Error("送信待ち");
      ctrl.write(line);
    },close);
    await new Promise((resolve,reject) => {
      ctrl.once("close",()=>reject(Error("Piが操作接続を受け付けませんでした。登録した専用トークンとPiの状態を確認してください。")));
      const receive=robo.lines(msg=>{
        if(session) return rpc.accept(msg);
        if(msg.error==="program") throw Error("車体アプリの検証または起動に失敗しました。走行を中止しました。");
        if(msg.error==="protocol") throw Error("制御プロトコルの版が一致しません。");
        if(msg.error==="sync") throw Error("自動更新の照合に失敗しました。登録元の PC と車体の更新記録を確認してください。");
        if(release && !syncing) {
          if(msg.sync!==syncFormat) throw Error(needsCard);
          syncing=true;
          const response=release.reply(msg,config.reconnecting);
          ctrl.write(robo.encode(response.command));
          if(response.body) {
            restarting=true;
            config.progress?.("車体の制御プログラムを転送・照合中…");
            ctrl.write(response.body);
          } else {
            offered=response.program;
            config.progress?.("制御プログラム一致。センサー初期化と機器の照合中…");
          }
          return;
        }
        if(restarting) {
          if(msg.restart!==syncFormat || msg.runtime!==release.runtime) throw Error("更新の受領を確認できません。");
          throw Object.assign(Error("制御プログラムを読み直します。"),{code:"PIECAR_RESTART"});
        }
        if(msg.upload===format && msg.protocol===robo.protocol && msg.version===robo.version && offered && !uploading) {
          uploading=true;
          config.progress?.("車体アプリと機器を更新中…");
          ctrl.write(offered.source);
          return;
        }
        if(msg.protocol!==robo.protocol || msg.version!==robo.version ||
           typeof msg.session!=="string" || !/^[A-Za-z0-9_-]{20,60}$/.test(msg.session) ||
           !["mock","drive-v4"].includes(msg.mode)) throw Error("制御プロトコルの版または機器の応答が不正です。");
        if(release && (msg.runtime!==release.runtime || !["same","testing"].includes(msg.program) ||
           msg.sha!==release.app)) throw Error("最新プログラムとの一致を確認できません。");
        if(uploading && !["testing","rollback"].includes(msg.program)) throw Error("車体アプリの試用状態を確認できません。");
        if(["testing","same"].includes(msg.program) && offered?.info.sha!==msg.sha) throw Error("車体アプリの版が一致しません。");
        if(msg.program!==undefined || offered) {
          if(!["testing","same","current","skipped","rollback"].includes(msg.program) ||
             typeof msg.sha!=="string" || !/^[a-f0-9]{64}$/.test(msg.sha)) {
            throw Error("車体アプリの更新状態が不正です。");
          }
          program=msg.program;
          programHash=msg.sha.slice(0,8);
        }
        session=msg.session;
        mode=msg.mode;
        ctrl.setTimeout(2000);
        resolve();
      });
      ctrl.on("data",part=>{
        try { receive(part); } catch(e) { reject(e); close("制御の応答が不正・停止"); }
      });
    });
    controls=controller(rpc,{program,close});
    await controls.start();
    vid = tls.connect(opts);
    attach(vid,"映像");
    vid.setTimeout(3500,()=>close("映像の応答なし・停止"));
    const meter=videoMeter();
    const receive = parseFrames((id,frame)=>{ meter.add(frame.length); if(!resetting) latest={id,frame,at:performance.now()}; });
    vid.on("data",data=>{ try { receive(data); } catch {close("映像データが不正・停止");} });
    await secure(vid,"映像側のTLS接続に失敗しました。");
    if (!active) throw Error("接続を終了しました。");
    vid.write(robo.encode({role:"video",token:config.token,session,device:"車載カメラ",
      protocol:robo.protocol,version:robo.version}));
    ready=true;
    return {
      close, command:controls.command, observe:controls.observe,
      moduleStatus:controls.moduleStatus, getLogs:controls.getLogs,
      updateModule:device=>controls.updateModule(device,current=>prepareModule(config.ca,device,current,config.programDir)),
      async initialize(){
        if(resetting) return null;
        resetting=true;
        latest=null;
        try { return await controls.initialize(); }
        finally { resetting=false; }
      },
      acknowledge:id=>{
        if (Number.isInteger(id) && id <= (latest?.id ?? 0)) controls.acknowledge(id);
      },
      frame:after=>latest && performance.now()-latest.at < 750 && latest.id > after ? latest : null,
      status:()=>({...controls.status(),mode,protocol:robo.protocol,version:robo.version,programHash,runtimeHash:release?.runtime.slice(0,8),video:meter.read()}),
    };
  } catch(e) {
    close();
    if (afterHandshake && RETRYABLE.has(e.code)) e.afterHandshake=true;
    if (typeof e.code === "string" && /^(?:ERR_TLS_CERT_|CERT_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(?:VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT(?:_LOCALLY)?))/.test(e.code)) {
      throw Object.assign(Error("車体の証明書を確認できません。PCと車体の組み合わせを確認してください。", {cause:e}), {code:e.code});
    }
    throw e;
  }
}

module.exports={endpoint,connectRegistered,windowsLink,openTransport,waitForTransport,parseFrames,connectionMessage,radioHint,videoMeter,discoveryMessages,registrationError};
