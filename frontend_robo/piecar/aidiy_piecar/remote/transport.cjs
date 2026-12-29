const {spawn,execFile} = require("node:child_process");
const {isIPv4} = require("node:net");
const path = require("node:path");
const tls = require("node:tls");
const {once} = require("node:events");
const {setTimeout:delay} = require("node:timers/promises");
const {format,prepareModule,prepareRemoval,syncFormat,needsCard} = require("./program.cjs");
const robo = require("../../../protocol/robo_protocol.cjs");
const {roboLocalTime}=require("../../../protocol/robo_time.js");
const {controller} = require("./controller.cjs");
const faces=require("./face-control.cjs");
const sound=require("./audio.cjs");
const {voiceObservation}=require("./voice-pilot.cjs");
const {handWorker}=require("./hands.cjs");

const DISCOVERY_MS=90_000, CONNECTION_MS=180_000;
const RETRYABLE = new Set(["ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT"]);
const TCP_DELAYS=[600,750,900,1050,1200]; // 起動待ちの合計上限は従来の 4.5 秒。

const {btDiagnostic,failureCode}=require("./connection-log.cjs");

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
    // 登録失敗直後の無線子機では照会だけで 3 秒を超えることがある。走行中には呼ばない。
    execFile(exe,["wlan","show",what],{windowsHide:true,timeout:6000,encoding:"buffer"},(err,out)=>{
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
    const hint=["8007001F","80070288"].includes(link[1]) ? await readHint() : "";
    return Error("ペアリング済み。Wi-Fi Direct 参加失敗（0x"+link[1]+"）。"+hint+"BT で Pi ログを確認できます。");
  }
  if (error?.code==="WFD_REGISTRATION_FAILED") {
    const hint=await readHint();
    // 検出後の登録失敗だけでは、SD の登録違いとグループ作成失敗を区別できない。
    return Error(error.message+hint+"BTでPiログの「到達点」を確認してください。");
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
    const start=performance.now();
    try { return await dial(pair, config, onClose, signal); }
    catch (error) {
      signal?.throwIfAborted();
      if(error.afterHandshake || !RETRYABLE.has(error.code)) throw error;
      const wait=error.code==="ETIMEDOUT" && attempt>=2 ? undefined : TCP_DELAYS[attempt];
      config.connectionLog?.("TCP接続待ち",{試行:attempt+1,結果:error.code,所要ms:Math.round(performance.now()-start),再試行までms:wait});
      if(wait===undefined) throw error;
      await pause(wait, undefined, {signal});
    }
  }
}

function endpoint(pairs, expected) {
  if (!Array.isArray(pairs)) throw Error("Windows did not return Wi-Fi Direct endpoints");
  const valid = pairs.filter(p => p?.remote === expected && isIPv4(p.remote) && isIPv4(p.local) &&
    p.local !== p.remote && !/^(127\.|169\.254\.)/.test(p.local) && p.local !== "0.0.0.0");
  if (valid.length !== 1) throw Object.assign(Error("PieCarのP2Pアドレスを取得できません。Pi側のDirect待機とDHCPを確認してください。"),
    {code:valid.length ? "WFD_MULTIPLE_ENDPOINTS" : "WFD_NO_IP"});
  return valid[0];
}

// PowerShell は検索中の段階を1行ずつ、最後に両端のアドレスを配列で返す。
// 画面やログに渡す無線情報は登録・参加直前のチャンネル番号か定型の状態だけ。
const discoverySteps={
  start:["search"], search:["search","settle"], settle:["roaming","radio"],
  roaming:["search"], radio:["pairing","peer"], pairing:["peer"], peer:["link"], link:["ip"], ip:["end"], end:[],
};

function discoveryMessages(progress,identify=()=>{},onRadio=()=>{},onStep=()=>{}) {
  let channel=0, attempt=0, limit=0, step="start", buffer="", rechecked=false;
  function advance(next) {
    if (!discoverySteps[step].includes(next)) throw Error("Wi-Fi Direct の接続段階の順序が不正です。");
    if(step==="roaming") {
      if(rechecked) throw Error("Wi-Fi Direct の再照合は一度だけです。");
      rechecked=true;
    }
    step=next;
  }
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
      if (Array.isArray(state)) {
        advance("end");
        if (buffer.trim()) throw Error("Wi-Fi Direct の最終応答が重複しています。");
        return state;
      }
      advance(state?.stage);
      if (step==="peer" && typeof state.peer==="string" && /^[0-9A-F]{64}$/.test(state.peer) &&
          state.registered===true) {
        identify(state.peer,true);
      } else if (step==="search" && Number.isInteger(state.limit) && state.attempt===attempt+1 &&
                 state.attempt<=state.limit && state.limit<=10 && (!limit || limit===state.limit)) {
        attempt=state.attempt;
        limit=state.limit;
        progress((rechecked ? "切替後の車体を再検索中" : "車体を自動検索中")+"（"+attempt+" / "+limit+"）");
      } else if (step==="settle") progress("車体を検出。通常Wi-Fiを確認中（接続は最初の検出から最大180秒）…");
      else if (step==="roaming") progress("通常Wi-Fiの変化を検出。登録・参加を保留中…");
      else if (step==="radio" && Number.isInteger(state.channel) && state.channel>=-1 && state.channel<=233) {
        channel=state.channel;
        onRadio(channel>0 ? {チャンネル:channel} : {状態:channel===0 ? "未接続" : "取得不可"});
      } else if (step==="pairing") {
        const info=channel>0 ? "（PC "+channel+"ch）" : "";
        progress("Windows のペアリングを確認中"+info+"…");
      } else if (step==="link") progress("ペアリング済み。Wi-Fi Direct で接続中…");
      else if (step==="ip") progress("車体からアドレスを取得中…");
      else throw Error("Wi-Fi Direct の接続段階を確認できません。");
      onStep(step,{attempt,channel:state.channel});
    }
  };
}

// Windows PowerShell の進捗 XML や OS の例外に機器情報が混ざっても、既知の診断だけを使う。
function windowsFailure(stderr) {
  const lines=stderr.split(/\r?\n/).map(s=>s.trim());
  const message=lines.find(s=>/^WFD_[A-Za-z0-9_]{1,88}$/.test(s)) || "";
  const detail=lines.find(s=>/^Windows の(?:(?:ペアリング|機器検索)に失敗しました| Wi-Fi Direct を確認してください)（0x[0-9A-F]{8}）。$/.test(s));
  if(!message && detail) return Object.assign(Error(detail),{diagnosis:"WFD_HRESULT_"+detail.match(/0x([0-9A-F]{8})/)[1]});
  const error=windowsError(message);
  error.diagnosis=failureCode({code:message});
  return error;
}

function windowsError(message) {
  if (message === "WFD_PAIRING_HANDLER") {
    return Error("PCのWi-Fi Directペアリング処理を準備できません。");
  } else if (message === "WFD_CHANNEL_UNSTABLE") {
    return Error("通常Wi-Fiが安定しないため、車体への登録・参加要求を送らずに中止しました。");
  } else if (message === "WFD_NOT_PAIRABLE") {
    return Error("車体を検出。Windowsが登録できない状態です。「デバイスの追加」を閉じてください。");
  } else if (message.startsWith("WFD_PAIRING_RESULT_")) {
    return registrationError(message);
  } else if (/^WFD_LINK_FAILED_[0-9A-F]{8}$/.test(message)) {
    return Object.assign(Error("Wi-Fi Direct 参加失敗"), {code:message});
  } else if (message === "WFD_LINK_TIMEOUT" || message === "WFD_LINK_EMPTY") {
    return Object.assign(Error(message==="WFD_LINK_TIMEOUT" ? "Wi-Fi Direct が時間切れです。BT で Pi ログを確認できます。" :
      "車体に参加できません。BT で Pi ログを確認できます。"),{code:message});
  } else if (message === "WFD_NOT_FOUND") {
    return Error("車体が見つかりません。車体の待機表示と PC の Wi-Fi を確認してください。");
  } else if (message === "WFD_SCAN_TIMEOUT") {
    return Error("Windowsの機器検索が時間切れです。PCのWi-Fiとアダプターを確認してください。");
  } else if (message === "WFD_AUTHENTICATION_TIMEOUT") {
    return Object.assign(Error("車体を検出。Windowsの無線認証が時間切れです。"),{code:"WFD_REGISTRATION_FAILED"});
  } else if (message === "WFD_AUTHENTICATION_FAILURE") {
    return Error("車体を検出。Windowsの無線認証に失敗しました。BTでPiログの無線認証を確認してください。");
  } else if (message === "WFD_PAIRING_TIMEOUT") {
    return Object.assign(Error("車体を検出。Windowsの登録が時間切れです。"),{code:"WFD_REGISTRATION_FAILED"});
  } else if (message === "WFD_PAIRING_BUSY") {
    return Error("Windowsで機器を登録中です。機器追加画面を閉じて再接続してください。");
  } else if (message === "WFD_PAIRING_REJECTED") {
    return Error("ペアリングできません。SDの初回設定に使ったWi-Fiアダプターか確認してください。");
  } else if (message === "WFD_PAIRING_CANCELED") {
    return Error("Windowsのペアリングを中止しました。");
  } else if (message === "WFD_MULTIPLE_MATCHES") {
    return Error("同名の機器が複数あります。対象の機器名を確認してください。");
  } else if (message==="WFD_NO_VIRTUAL_ADAPTER") {
    return Error("PC の Wi-Fi Direct 仮想アダプターが見つかりません。登録した子機を確認するか、BT で接続してください。");
  } else if (message==="WFD_PEER_CHANGED") {
    return Error("同じ登録済み車体を確認できず、再試行を中止しました。");
  }
  return Error("Windows の Wi-Fi Direct 接続を確認してください。");
}

async function windowsLink(name, expected, signal, progress=()=>{}, {peer="",saved=false,identify,detected,connectionLog,trace}={}) {
  if ((peer && !/^[0-9A-F]{64}$/.test(peer)) || (saved && !peer)) throw Error("再接続先を確認できません。");
  if (process.platform !== "win32") throw Error("Windows Wi-Fi Direct is required");
  // PS 5.1 の既定の文字コードと Windows のコマンド長制限を避け、固定のスクリプトだけを UTF-8 で読む。
  const script = "& ([scriptblock]::Create([IO.File]::ReadAllText((Join-Path $PWD 'connect.ps1'),[Text.Encoding]::UTF8)))";
  const exe = path.join(process.env.SystemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  signal?.throwIfAborted();
  const child = spawn(exe, ["-NoLogo","-NoProfile","-NonInteractive","-Command",script], {cwd:__dirname, windowsHide: true});
  let received=false,closing=false,ended=false,force;
  const closed=new Promise(resolve=>child.once("close",()=>{
    ended=true;
    clearTimeout(force);
    signal?.removeEventListener("abort",close);
    resolve();
  }));
  function close() {
    if(!closing && !ended) {
      closing=true;
      // IP の配列を返した後は ReadLine を終え、PowerShell の finally で WinRT を解放する。
      // 進行中の検索・登録を中止する場合だけは、入力を読まないため直ちに終了する。
      if(received) {
        force=setTimeout(()=>child.kill(),1500);
        child.stdin.end("\n");
      } else child.kill();
    }
    return closed;
  }
  signal?.addEventListener("abort",close,{once:true});
  child.on("error", () => {});
  child.stdin.on("error", () => {});
  child.stderr.setEncoding("utf8");
  child.stdin.write([name,expected,peer,saved ? "saved" : "client",""].join("\n"));
  let done = false;
  try {
    const pairs = await new Promise((resolve, reject) => {
      let stderr = "";
      // 接続操作全体の期限は親が監視。単独でこの関数を使う場合も検出前後で一度だけ切り替える。
      let timer, started=false;
      const timeout=ms=>setTimeout(()=>finish(Object.assign(Error("Wi-Fi Direct 接続がタイムアウトしました"),
        {diagnosis:started?"WFD_CONNECT_TIMEOUT":"WFD_DISCOVERY_TIMEOUT"})),ms);
      if(!detected) timer=timeout(DISCOVERY_MS);
      const parse=discoveryMessages(progress,identify,data=>connectionLog?.("登録・参加直前の通常Wi-Fi",data),(step,data)=>{
        if(step==="settle" && !started) {
          started=true;
          if(detected) detected();
          else { clearTimeout(timer); timer=timeout(CONNECTION_MS); }
        }
        trace?.step(step,data);
      });
      const onError = error => finish(error);
      const onExit = () => finish(windowsFailure(stderr));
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
          if (rows) { received=true; finish(null,rows); }
        } catch (e) { finish(e===signal?.reason ? e : Object.assign(e,{diagnosis:"WFD_ORDER"})); }
      }
      child.stderr.on("data", b => { if (stderr.length < 4096) stderr += b; });
      child.stdout.on("data", onData);
      child.once("error", onError);
      child.once("close", onExit);
    });
    const pair = endpoint(pairs, expected);
    done = true;
    return {pair,child,close};
  } finally { if(!done) await close(); }
}

function parseFrames(onFrame) {
  let bytes = Buffer.alloc(0), last = 0;
  return data => {
    bytes = bytes.length ? Buffer.concat([bytes, data]) : data;
    while (bytes.length >= 8) {
      const id=bytes.readUInt32BE(0), word=bytes.readUInt32BE(4);
      const hasFace=word>=0x80000000, size=word&0x7fffffff, head=hasFace ? 24 : 8;
      if (!id || id <= last || size < 4 || size > 262144) throw Error("Invalid video frame header");
      if (bytes.length < head + size) return;
      const frame = bytes.subarray(head, head + size);
      if (frame.readUInt16BE(0) !== 0xffd8 || frame.readUInt16BE(size-2) !== 0xffd9) throw Error("Invalid JPEG");
      last = id;
      onFrame(id, frame, hasFace ? faces.readFaces(bytes.subarray(8,head)) : null);
      bytes = bytes.subarray(head + size);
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

// 最初の有効な検出で接続枠に移る。残り時間はプロセス内の単調時計だけで管理する。
async function connectRegistered(job,config,progress,onClose,options={}) {
  const {clock=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}=options;
  const expired=new AbortController();
  const signal=AbortSignal.any([job.abort.signal,expired.signal]);
  let until=job.connectUntil ?? clock()+DISCOVERY_MS, timer, onAbort;
  function expire() {
    const searching=job.connectUntil===undefined;
    expired.abort(Object.assign(Error(searching ? "90秒以内に車体を確認できませんでした。" :
      "車体の検出から180秒以内に接続を完了できませんでした。"),{
      diagnosis:searching ? "WFD_DISCOVERY_TIMEOUT" : "WFD_CONNECT_TIMEOUT"}));
  }
  function check() {
    if(!signal.aborted && clock()>=until) expire();
    signal.throwIfAborted();
  }
  function arm() {
    if(timer!==undefined) cancel(timer);
    const remaining=until-clock();
    if(remaining<=0) expire();
    signal.throwIfAborted();
    timer=schedule(expire,Math.ceil(remaining));
  }
  function detected() {
    check();
    if(job.connectUntil!==undefined) return;
    until=job.connectUntil=clock()+CONNECTION_MS;
    config.trace?.connectionDeadline?.(until);
    arm();
  }
  try {
    if(job.connectUntil!==undefined) config.trace?.connectionDeadline?.(until);
    arm();
    // OS や機器の後片付けで応答が遅れても、期限を越えた接続を利用可能にしない。
    const stopped=new Promise((_,reject)=>{
      onAbort=()=>reject(signal.reason);
      signal.addEventListener("abort",onAbort,{once:true});
    });
    const connecting=connectWithinLimit(job,config,progress,onClose,{...options,signal,detected,check});
    return await Promise.race([connecting,stopped]);
  } catch(error) {
    if(!signal.aborted && clock()>=until) expire();
    if(signal.aborted) {
      delete job.retryMessage;
      throw signal.reason;
    }
    if(job.retryMessage) job.remainingMs=Math.max(0,Math.floor(until-clock()));
    throw error;
  } finally {
    if(timer!==undefined) cancel(timer);
    if(onAbort) signal.removeEventListener("abort",onAbort);
  }
}

// 現在の接続操作中だけ同じ Windows 機器を保持する。再検索時には登録を変更しない。
// 認証・受領確認済み更新による再起動は、無線の復旧回数と独立して一度だけ扱う。
async function connectWithinLimit(job,config,progress,onClose,{link=windowsLink,open=waitForTransport,pause=delay,signal,detected,check}) {
  // 復旧時は画面の 4/8/16 秒の上限を使い、一回の復旧から更に再試行を重ねない。
  const resuming=!!job.peer;
  if(job.pendingRelease && (job.pendingRelease.runtime!==config.latest?.runtime ||
     job.pendingRelease.app!==config.latest?.app)) {
    throw Error("更新中に PC のプログラムが変わりました。車体の版を確認してください。");
  }
  let refreshed=false, saved=false, registered=false;
  const identify=(peer,paired)=>{
    if(job.peer && (peer!==job.peer || !paired)) throw Error("登録された同じ車体を確認できません。");
    detected();
    job.peer=peer;
    registered=paired;
  };
  for(;;) {
    check();
    let channel;
    const lost=(reason,recoverable)=>{
      if (channel && job.link===channel && !signal.aborted) onClose(reason,recoverable);
    };
    try {
      channel=job.link=await link(config.name,config.address,signal,progress,{peer:job.peer,saved,identify,detected,connectionLog:config.connectionLog,trace:config.trace});
      try { detected(); } catch(e) { channel.close?.(); throw e; }
      channel.child.once("exit",()=>lost("Wi-Fi Direct終了・停止",true));
      if(channel.child.exitCode!==null || channel.child.signalCode!==null)
        throw Object.assign(Error("WindowsのWi-Fi Direct接続が終了しました。"),{diagnosis:"WFD_EXIT"});
      progress("IP取得済み。車体の応答と認証を確認中…");
      config.connectionLog?.("IP取得");
      const transport=await open(channel.pair,{...config,progress,reconnecting:!!job.pendingRelease,checkDeadline:check},lost,{signal});
      try { check(); } catch(e) { transport?.close?.(); throw e; }
      return transport;
    } catch(e) {
      check();
      const restart=config.latest && e.code==="PIECAR_RESTART" && !job.pendingRelease;
      const join=/^WFD_LINK_(?:EMPTY|TIMEOUT|FAILED_(?:8007001F|80070288|80004005|80070490|800704CF|80070079|800705B4|80070102))$/.test(e.code);
      const ip=e.code==="WFD_NO_IP" || e.code==="EADDRNOTAVAIL" || RETRYABLE.has(e.code);
      if(!restart) {
        if(!job.peer || !registered || e.afterHandshake || (!join && !ip)) throw e;
        if(refreshed || resuming) {
          // 接続済み車体と照合できた、制御認証より前の一時的な無線障害だけを引き継ぐ。
          job.retryMessage=join ? "Wi-Fi Direct に参加できません" :
            e.code==="WFD_NO_IP" ? "車体のIPを取得できません" : "IP取得後に車体の応答がありません";
          throw e;
        }
      }
      job.link=null;
      await channel?.close();
      check();
      if(restart) {
        // 受領済みの一式は再送しない。次の無線復旧でも同じ版の照合だけを許す。
        job.pendingRelease={runtime:config.latest.runtime,app:config.latest.app};
        progress("車体の制御プログラムを更新中。自動で再接続します…");
        await pause(4500,undefined,{signal});
        config.trace?.reset(true);
      } else {
        refreshed=true;
        saved=join;
        const seconds=join ? 17 : 6;
        progress("無線の接続を解放しました。"+seconds+"秒後に同じ車体へ再接続します…");
        config.trace?.failure(e,seconds*1000);
        await pause(seconds*1000,undefined,{signal});
        config.trace?.reset();
      }
    }
  }
}

async function openTransport(pair, config, onClose, signal) {
  const opts = {host:pair.remote, port:config.port, localAddress:pair.local,
    servername:"aidiy-piecar", ca:config.ca, rejectUnauthorized:true, minVersion:"TLSv1.2"};
  let ctrl, vid, controls, active=true, latest=null, pendingFrame=null, displayed=null, session, ready=false;
  let faceCapable=false, tracker, audio, endTiming;
  let echoWanted=false, selected=false, echoChange=Promise.resolve(true);
  let cameraOn=config.camera!==false,micOn=config.mic!==false,mediaChanging=false;
  let videoGeneration=0;
  function syncEcho() {
    const enabled=micOn && selected && echoWanted;
    const sound=audio?.status();
    if(!active || !micOn || !sound?.speaker || sound.closed) return Promise.resolve(false);
    // 操縦切替で発生した順に確認する。古いオン要求を切断後・解除後に復活させない。
    echoChange=echoChange.then(async()=>{
      if(!active || enabled!==(micOn && selected && echoWanted)) return false;
      return controls.setEcho(enabled);
    }).catch(()=>false);
    return echoChange;
  }
  let mode, program="", programHash="", uploading=false, resetting=false;
  const release=config.latest;
  let offered=release ? null : config.program, syncing=false, restarting=false;
  function close(reason,recoverable=false) {
    if (!active) return;
    active = false;
    endTiming=controls?.syncTiming();
    tracker?.close();
    audio?.close();
    controls?.dispose();
    ctrl?.destroy(); vid?.destroy();
    latest=pendingFrame=displayed=null;
    signal?.removeEventListener("abort", close);
    if (ready) {
      onClose?.(endTiming?.delayed ? "PCの定期送信が遅延・停止" : typeof reason==="string" ? reason : "切断・停止",recoverable && !resetting);
    }
  }
  function attach(s, label) {
    s.on("error",()=>close(label+"の通信エラー・停止",true));
    s.on("close",()=>close(label+"の接続終了・停止",true));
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
    ctrl.once("connect",()=>{
      tcpReady=true;
      ctrl.setTimeout(3000);
      config.connectionLog?.("TCP接続");
    });
    const onTimeout=()=>ctrl.destroy(tcpReady ? Object.assign(Error("車体のTLS応答がタイムアウトしました。"),{diagnosis:"TLS_TIMEOUT"}) :
      Object.assign(Error("車体のIP取得後、TCP接続がタイムアウトしました。"),{code:"ETIMEDOUT"}));
    // 無線参加直後の TCP だけに再送の猶予を取る。TLS と操縦中の応答期限は変えない。
    ctrl.setTimeout(8000,onTimeout);
    await secure(ctrl,"Wi-Fi Direct TLS 接続失敗");
    afterHandshake = true;
    config.connectionLog?.("TLS接続");
    ctrl.off("timeout",onTimeout);
    let timedOut=false;
    ctrl.setTimeout(20000, ()=>{timedOut=true;close("制御の応答なし・停止",true);});
    ctrl.write(robo.encode({role:"control",token:config.token,protocol:robo.protocol,version:robo.version,localTime:roboLocalTime(),face:faces.FORMAT,
      ...(release?{sync:syncFormat}:offered?{program:offered.info}:{})}));
    const rpc=robo.client(line=>{
      if(!active || ctrl.writableLength>16384) throw Error("送信待ち");
      ctrl.write(line);
    },close);
    await new Promise((resolve,reject) => {
      ctrl.once("close",()=>reject(Object.assign(Error("Piが操作接続を受け付けませんでした。登録した専用トークンとPiの状態を確認してください。"),
        {diagnosis:timedOut?"CONTROL_TIMEOUT":"AUTH_CLOSED"})));
      const receive=robo.lines(msg=>{
        if(session) return rpc.accept(msg);
        if(msg.error==="program") throw Object.assign(Error("車体アプリの検証または起動に失敗しました。走行を中止しました。"),{diagnosis:"PROGRAM_REJECTED"});
        if(msg.error==="protocol") throw Object.assign(Error("制御プロトコルの版が一致しません。"),{diagnosis:"PROTOCOL_REJECTED"});
        if(msg.error==="sync") throw Object.assign(Error("自動更新の照合に失敗しました。登録元の PC と車体の更新記録を確認してください。"),{diagnosis:"SYNC_REJECTED"});
        if(release && !syncing) {
          config.trace?.step("sync");
          if(msg.sync!==syncFormat) throw Error(needsCard);
          syncing=true;
          const response=release.reply(msg,config.reconnecting);
          ctrl.write(robo.encode(response.command));
          if(response.body) {
            restarting=true;
            config.trace?.step("upload");
            config.progress?.("車体の制御プログラムを転送・照合中…");
            ctrl.write(response.body);
          } else {
            offered=response.program;
            config.trace?.step("load");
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
          config.trace?.step("app");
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
        faceCapable=msg.face===faces.FORMAT;
        session=msg.session;
        mode=msg.mode;
        ctrl.setTimeout(2000);
        resolve();
      });
      ctrl.on("data",part=>{
        try { receive(part); } catch(e) { reject(e); close("制御の応答が不正・停止"); }
      });
    });
    let lastMotion,lastMode,confirmed=false,firstDisplay=false;
    controls=controller(rpc,{program,close,onObservation:()=>{
      if(!confirmed && program==="testing" && controls.status().program==="updated") {
        confirmed=true;
        config.trace?.step("更新確定確認",{版:"updated",アプリ:programHash,制御:release?.runtime.slice(0,8)});
      }
      tracker?.observe();
      if(!config.autonomy?.log || audio?.status().mode!=="AI自律") {lastMotion=lastMode=null;return;}
      const state=tracker?.status();
      const mode=state?.voiceOnly ? "音声指示待ち" : state?.holding ? "走行保留" : "待機";
      if(lastMode!==mode) {
        config.autonomy.log("状態",{操縦:mode,...(state?.holding ? {理由:state.holding} : {})});
        lastMode=mode;
      }
      const t=controls.status().telemetry;
      if(!t || t.方向===lastMotion) return;
      lastMotion=t.方向;
      config.autonomy.log("車体応答",{モード:t.モード,方向:t.方向,左輪:t.左輪出力率,右輪:t.右輪出力率,距離:t.距離});
    }});
    config.trace?.step("devices");
    const soundDevices=await controls.start();
    // 実データ用TLSを開く前に両機器の選択を適用。休止状態で1フレームも流さない。
    if((!cameraOn && !await controls.media("車載カメラ",false)) ||
       (!micOn && !await controls.media("マイク",false))) throw Error("入力機器の休止を確認できません。");
    config.trace?.step("video");
    vid = tls.connect(opts);
    attach(vid,"映像");
    const videoTimeout=()=>{ if(cameraOn) close("映像の応答なし・停止",true); };
    vid.on("timeout",videoTimeout);
    vid.setTimeout(cameraOn ? 3500 : 0);
    const meter=videoMeter();
    const receive = parseFrames((id,frame,meta)=>{
      if(!cameraOn || resetting) return;
      const video=videoGeneration;
      meter.add(frame.length);
      const at=performance.now();
      function publish(point) {
        if(!active || resetting || !cameraOn || video!==videoGeneration || (latest && id<=latest.id)) return;
        const face=tracker?.receive(id,meta && {...meta,point},at);
        latest={id,frame,at,face};
      }
      if(meta && tracker) tracker.detect(id,frame,publish);
      else publish(null);
    });
    vid.on("data",data=>{ try { receive(data); } catch {close("映像データが不正・停止");} });
    await secure(vid,"映像側のTLS接続に失敗しました。");
    if (!active) throw Error("接続を終了しました。");
    if(faceCapable) tracker=faces.faceControl({control:controls,
      onPilot:on=>{
        selected=on;
        audio?.pilot(on && micOn);
        if(echoWanted) void syncEcho();
      },
      canEcho:()=>{
        const state=audio?.status();
        return !!(micOn && state?.mic && state.speaker && !state.closed);
      },
      focused:config.focused ?? (()=>false),lowPower:config.lowPower,fail:close,
      prepare:current=>prepareModule(config.ca,"自動操縦",current,config.programDir),
      remove:current=>prepareRemoval(config.ca,"自動操縦",current,config.programDir),
      write:data=>vid.write(data),startHands:handWorker,
    });
    vid.write(robo.encode({role:"video",token:config.token,session,device:"車載カメラ",...(faceCapable?{face:faces.FORMAT}:{}),
      protocol:robo.protocol,version:robo.version}));
    if(soundDevices) audio=sound.openAudio(opts,{session,token:config.token,speaker:soundDevices.speaker,
      monitor:pcm=>{if(micOn) config.onAudio?.(pcm);},request:controls.requestPlayback,voice:config.voice,
      autonomy:config.autonomy,operate:(operation,onMotion)=>tracker?.voiceCommand(operation,onMotion),
      capture:()=>voiceObservation(displayed,controls.status().telemetry)});
    const trackingStatus=()=>tracker?.status() ?? null;
    config.checkDeadline?.();
    ready=true;
    config.connectionLog?.("制御接続",{モード:mode,版:program,アプリ:programHash,制御:release?.runtime.slice(0,8)});
    return {
      close, observe:controls.observe, syncTiming:()=>endTiming ?? controls.syncTiming(),
      track:on=>cameraOn && !mediaChanging && (tracker?.track(on) ?? false),
      async media(device,enabled) {
        if(!active || mediaChanging || resetting || !["車載カメラ","マイク"].includes(device) ||
           typeof enabled!=="boolean") return false;
        const camera=device==="車載カメラ";
        if((camera ? cameraOn : micOn)===enabled) return true;
        mediaChanging=true;
        const previous=camera ? cameraOn : micOn;
        // 休止要求前にPC側の再生・画像・AIへの入力を閉じる。画像の処理中に完了した旧データも捨てる。
        if(camera) {
          cameraOn=false;
          ++videoGeneration;
          vid.setTimeout(0);
          latest=pendingFrame=displayed=null;
        } else micOn=false;
        audio?.pilot(false);
        try {
          if(tracker && !await tracker.pauseForMedia(camera)) throw Error();
          if(!await controls.media(device,enabled)) throw Error();
          if(camera) cameraOn=enabled;
          else {
            micOn=enabled;
            if(!micOn) audio?.setMode("オフ");
          }
          if(cameraOn) vid.setTimeout(3500);
          audio?.pilot(selected && micOn);
          if(selected && micOn && echoWanted) await syncEcho();
          return true;
        } catch {
          if(!enabled) close("機器の休止を確認できないため切断しました");
          else if(camera) cameraOn=previous;
          else micOn=previous;
          return false;
        } finally {mediaChanging=false;}
      },
      async pilot(on,holdOnly=false,gestures,mode,follow=true,echo=true) {
        if(on && (mediaChanging || (!cameraOn && mode==="AI自律"))) return false;
        if(on && mode!==undefined && !await setAudioMode(mode)) return false;
        if(on) echoWanted=echo===true;
        const ok=on && !cameraOn ? tracker?.audioOnly() :
          await tracker?.pilot(on,holdOnly,gestures,audio?.status().mode==="AI自律",follow);
        if(ok && echoWanted) await echoChange;
        return !!ok;
      },
      async echo(on) {
        if(!selected || !micOn || typeof on!=="boolean") return false;
        const previous=echoWanted;
        echoWanted=on;
        if(await syncEcho()) return true;
        if(echoWanted===on) echoWanted=previous;
        return false;
      },
      async audioMode(mode,announce=false) {
        if(!await setAudioMode(mode)) return false;
        if(announce && micOn) void audio?.announceMode(mode);
        return true;
      },
      prompt:()=>({observation:active && !resetting ? voiceObservation(displayed,controls.status().telemetry) : null,
        ...audio?.prompt()}),
      follow:on=>tracker?.follow(on) ?? false,
      gesture:on=>tracker?.gesture(on) ?? false,
      command:cmd=>tracker ? tracker.command(cmd) : controls.command(cmd),
      moduleStatus:controls.moduleStatus, getLogs:controls.getLogs,
      testSpeaker:()=>active && !selected && !mediaChanging && !resetting && controls.testSpeaker(),
      updateModule:device=>controls.updateModule(device,current=>prepareModule(config.ca,device,current,config.programDir)),
      removeModule:(device,expected)=>controls.removeModule(device,expected,
        current=>prepareRemoval(config.ca,device,current,config.programDir)),
      async initialize(){
        if(resetting) return null;
        if(tracker && !await tracker.stopTracking()) return null;
        resetting=true;
        latest=pendingFrame=displayed=null;
        try { return await controls.initialize(); }
        finally { resetting=false; }
      },
      acknowledge:id=>{
        if (cameraOn && Number.isInteger(id) && id <= (latest?.id ?? 0)) {
          // 映像は要求後も届く。画面が復号・表示を終えた実物だけを一枚保持する。
          if(pendingFrame?.id===id && (!displayed || id>displayed.id)) {
            displayed=pendingFrame;
            if(!firstDisplay) {
              firstDisplay=true;
              config.trace?.step("映像表示");
            }
          }
          tracker?.displayed(id);
          controls.acknowledge(id);
          return trackingStatus();
        }
      },
      frame:after=>latest && performance.now()-latest.at < 750 && latest.id > after ? (pendingFrame=latest) : null,
      status:()=>{
        const state=controls.status(), sound=audio?.status() ?? null;
        if(sound) {
          if(!micOn) Object.assign(sound,{mic:false,inputBars:null,receiving:false});
          sound.echo=state.telemetry?.オウム返し;
          if(state.telemetry?.再生レベル) sound.outputBars=state.telemetry.再生レベル;
        }
        return {...state,faces:trackingStatus(),audio:sound,cameraOn,micOn,
          mode,protocol:robo.protocol,version:robo.version,programHash,runtimeHash:release?.runtime.slice(0,8),video:cameraOn ? meter.read() : null};
      },
    };
  } catch(e) {
    close();
    if (afterHandshake) e.afterHandshake=true;
    if (typeof e.code === "string" && /^(?:ERR_TLS_CERT_|CERT_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(?:VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT(?:_LOCALLY)?))/.test(e.code)) {
      throw Object.assign(Error("車体の証明書を確認できません。PCと車体の組み合わせを確認してください。", {cause:e}), {code:e.code});
    }
    throw e;
  }
  async function setAudioMode(mode) {
    if(!active || !sound.validMode(mode) || !micOn && mode!=="オフ" ||
       !cameraOn && mode==="AI自律") return false;
    if(mode==="AIチャット" && !config.voice?.available()) return false;
    if(!audio) return mode!=="AI自律";
    const previous=audio.status().mode;
    if(!audio.setMode(mode)) return false;
    if(previous===mode || ![previous,mode].includes("AI自律")) return true;
    if(tracker && await tracker.changeVoiceMode(mode==="AI自律")) return true;
    audio.setMode(previous);
    return false;
  }
}

module.exports={windowsFailure,endpoint,connectRegistered,windowsLink,openTransport,waitForTransport,parseFrames,connectionMessage,radioHint,videoMeter,discoveryMessages,registrationError,btDiagnostic};
