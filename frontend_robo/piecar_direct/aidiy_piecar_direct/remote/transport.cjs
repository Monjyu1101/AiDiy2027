const {spawn,execFile} = require("node:child_process");
const {readFile} = require("node:fs/promises");
const {isIPv4} = require("node:net");
const path = require("node:path");
const tls = require("node:tls");
const {once} = require("node:events");
const {setTimeout:delay} = require("node:timers/promises");

const RETRYABLE = new Set(["ECONNREFUSED", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT"]);

// PCの接続先を変更しない。ネットワーク名や機器の識別子は画面・ログに渡さない。
function radioHint(interfaces, capabilities) {
  const bands=[...interfaces.matchAll(/^\s*(?:Band|バンド|周波数帯)\s*[:：]\s*([\d.]+)\s*GHz\s*$/gmi)];
  const limits=[...capabilities.matchAll(/^\s*(?:Number of Concurrent Channels Supported|サポートされる同時チャネル数)\s*[:：]\s*(\d+)\s*$/gmi)];
  if (bands.length!==1 || limits.length!==1 || limits[0][1]!=="1" || !["5","6"].includes(bands[0][1])) return "";
  return `PCは${bands[0][1]}GHz・同時1チャンネルです。3Bは2.4GHz専用です。`;
}

async function connectionMessage(error) {
  if (error?.afterHandshake || !RETRYABLE.has(error?.code)) return error;
  if (error.code==="ECONNREFUSED") return Error("車体のIP取得済み。Pi側の待ち受けを確認してください。");
  const fallback="車体のIP取得後に応答がありません。Pi側の通信ログを確認してください。";
  if (process.platform!=="win32") return Error(fallback);
  const exe=path.join(process.env.SystemRoot || "C:\\Windows","System32","netsh.exe");
  const show=what=>new Promise(resolve=>{
    execFile(exe,["wlan","show",what],{windowsHide:true,timeout:3000,encoding:"buffer"},(err,out)=>{
      if(err) return resolve("");
      const text=out.toString("utf8");
      resolve(text.includes("\uFFFD") ? new TextDecoder("shift_jis").decode(out) : text);
    });
  });
  const hint=radioHint(...await Promise.all([show("interfaces"),show("wirelesscapabilities")]));
  return Error(hint ? "IP取得後に応答なし。"+hint : fallback);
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

async function windowsLink(name, expected, signal) {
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
      let stdout = "", stderr = "";
      const timer = setTimeout(() => finish(Error("Wi-Fi Direct 接続がタイムアウトしました")), 125000);
      const onError = error => finish(error);
      const onExit = () => {
        const message = stderr.trim();
        if (message === "WFD_PAIRING_REQUIRED") {
          finish(Error("Windowsからペアリングできませんでした。初回のみWindowsの「デバイスの追加」で対象を登録してください。"));
        } else if (message === "WFD_NOT_FOUND") {
          finish(Error("指定のPieCarが見つかりません。車体の待機状態と登録名を確認してください。"));
        } else if (message === "WFD_PAIRING_TIMEOUT") {
          finish(Error("Windowsのペアリング確認が時間切れです。再接続し、確認が表示されたら承認してください。"));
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
        stdout += chunk;
        if (stdout.length > 8192) return finish(Error("Invalid Wi-Fi Direct response"));
        const line = stdout.indexOf("\n");
        if (line >= 0) {
          try { finish(null, JSON.parse(stdout.slice(0, line))); } catch (e) { finish(e); }
        }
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

async function openTransport(pair, config, onClose, signal) {
  const opts = {host:pair.remote, port:config.port, localAddress:pair.local,
    servername:"aidiy-piecar", ca:config.ca, rejectUnauthorized:true, minVersion:"TLSv1.2"};
  let ctrl, vid, ping, active = true, latest = null, session, reply="", replySeq=0, hold=false, telemetry, shown=0, ready=false;
  let pwmMax = 0, mode = "unknown", motion = "unknown";
  function close() {
    if (!active) return;
    active = false;
    clearInterval(ping);
    ctrl?.destroy(); vid?.destroy();
    latest = null;
    signal?.removeEventListener("abort", close);
    if (ready) onClose?.();
  }
  function attach(s) { s.on("error",close); s.on("close",close); }
  function write(x) {
    if (!active || !session || ctrl.writableLength > 512) { close(); return false; }
    ctrl.write(JSON.stringify(x) + "\n");
    return true;
  }
  signal?.throwIfAborted();
  signal?.addEventListener("abort",close,{once:true});
  const secure = (socket, label) => Promise.race([
    once(socket,"secureConnect"), once(socket,"close").then(()=>{throw Error(label);}),
  ]);
  let afterHandshake = false;
  try {
    ctrl = tls.connect(opts);
    attach(ctrl);
    let tcpReady=false;
    ctrl.once("connect",()=>{tcpReady=true;});
    const onTimeout=()=>ctrl.destroy(tcpReady ? Error("車体のTLS応答がタイムアウトしました。") :
      Object.assign(Error("車体のIP取得後、TCP接続がタイムアウトしました。"),{code:"ETIMEDOUT"}));
    ctrl.setTimeout(3000,onTimeout);
    await secure(ctrl,"Wi-Fi Direct TLS 接続失敗");
    afterHandshake = true;
    ctrl.off("timeout",onTimeout);
    ctrl.setTimeout(2000, close);
    ctrl.write(JSON.stringify({role:"control",token:config.token}) + "\n");
    await new Promise((resolve,reject) => {
      ctrl.once("close",()=>reject(Error("Piが操作接続を受け付けませんでした。登録した専用トークンとPiの状態を確認してください。")));
      let data = "";
      ctrl.on("data", value => {
        try {
          data += value;
          if (data.length > 2048) throw Error("Invalid message");
          let i;
          while ((i=data.indexOf("\n")) >= 0) {
            const msg=JSON.parse(data.slice(0,i));
            data=data.slice(i+1);
            if (!session && typeof msg.session === "string" && /^[A-Za-z0-9_-]{20,60}$/.test(msg.session)) {
              session=msg.session;
              hold=msg.hold===true;
              pwmMax=msg.pwmMax===31 ? 31 : 0;
              mode=["drive-v4","mock"].includes(msg.mode) ? msg.mode : "unknown";
              resolve();
            } else if (typeof msg.reply === "string" && msg.reply.length < 40) {
              if (typeof msg.motion === "string" && /^(?:stop|[FBLRTU])$/.test(msg.motion)) motion=msg.motion;
              if (msg.reply.startsWith("S")) telemetry=msg.reply;
              else { reply=msg.reply; replySeq++; }
            } else throw Error("Invalid reply");
          }
        } catch(e) { reject(e); close(); }
      });
    });
    vid = tls.connect(opts);
    attach(vid);
    vid.setTimeout(3500,close);
    const receive = parseFrames((id,frame)=>{ latest={id,frame,at:performance.now()}; });
    vid.on("data",data=>{ try { receive(data); } catch {close();} });
    write(shown);
    ping=setInterval(()=>write(shown),150);
    await secure(vid,"映像側のTLS接続に失敗しました。");
    if (!active) throw Error("接続を終了しました。");
    vid.write(JSON.stringify({role:"video",token:config.token,session}) + "\n");
    ready=true;
    return {
      close, command:value=>write(value),
      acknowledge:id=>{ if (Number.isInteger(id) && id > shown && id <= (latest?.id ?? 0)) shown=id; },
      frame:after=>latest && performance.now()-latest.at < 750 && latest.id > after ? latest : null,
      status:()=>({reply,replySeq,hold,telemetry,pwmMax,mode,motion}),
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

module.exports={endpoint,windowsLink,openTransport,waitForTransport,parseFrames,connectionMessage,radioHint};
