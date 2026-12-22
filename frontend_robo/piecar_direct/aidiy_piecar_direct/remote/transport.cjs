const {spawn} = require("node:child_process");
const {readFile} = require("node:fs/promises");
const {isIPv4} = require("node:net");
const path = require("node:path");
const tls = require("node:tls");
const {once} = require("node:events");

function endpoint(pairs, expected) {
  if (!Array.isArray(pairs)) throw Error("Windows did not return Wi-Fi Direct endpoints");
  const valid = pairs.filter(p => p?.remote === expected && isIPv4(p.remote) && isIPv4(p.local) &&
    p.local !== p.remote && !p.local.startsWith("127.") && p.local !== "0.0.0.0");
  if (valid.length !== 1) throw Error("Wi-Fi Direct endpoint does not match the Pi address");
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
  child.stdin.write(name + "\n");
  let done = false;
  try {
    const pairs = await new Promise((resolve, reject) => {
      let stdout = "", stderr = "";
      const timer = setTimeout(() => finish(Error("Wi-Fi Direct 接続がタイムアウトしました")), 49000);
      const onError = error => finish(error);
      const onExit = () => finish(Error(stderr.trim().slice(0, 250) || "WindowsのWi-Fi Directペアリングを確認してください"));
      function finish(error, value) {
        clearTimeout(timer);
        child.stdout.off("data", onData);
        child.off("error", onError);
        child.off("exit", onExit);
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
      child.once("exit", onExit);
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

async function openTransport(pair, config, onClose) {
  const opts = {host:pair.remote, port:config.port, localAddress:pair.local,
    servername:"aidiy-piecar", ca:config.ca, rejectUnauthorized:true, minVersion:"TLSv1.2"};
  let ctrl, vid, ping, active = true, latest = null, session, reply="", telemetry, shown=0;
  function close() {
    if (!active) return;
    active = false;
    clearInterval(ping);
    ctrl?.destroy(); vid?.destroy();
    latest = null;
    onClose?.();
  }
  function attach(s) { s.on("error",close); s.on("close",close); }
  function write(x) {
    if (!active || !session || ctrl.writableLength > 512) { close(); return; }
    ctrl.write(JSON.stringify(x) + "\n");
  }
  try {
    ctrl = tls.connect(opts);
    attach(ctrl);
    ctrl.setTimeout(3000, close);
    await Promise.race([once(ctrl,"secureConnect"),once(ctrl,"close").then(()=>{throw Error("Wi-Fi Direct TLS 接続失敗")})]);
    ctrl.setTimeout(2000, close);
    ctrl.write(JSON.stringify({role:"control",token:config.token}) + "\n");
    await new Promise((resolve,reject) => {
      ctrl.once("close",()=>reject(Error("Piが操作接続を受け付けませんでした")));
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
              resolve();
            } else if (typeof msg.reply === "string" && msg.reply.length < 40) {
              if (msg.reply.startsWith("S")) telemetry=msg.reply;
              else reply=msg.reply;
            } else throw Error("Invalid reply");
          }
        } catch(e) { reject(e); close(); }
      });
    });
    vid = tls.connect(opts);
    attach(vid);
    vid.setTimeout(3500,close);
    vid.on("secureConnect",()=>vid.write(JSON.stringify({role:"video",token:config.token,session}) + "\n"));
    const receive = parseFrames((id,frame)=>{ latest={id,frame,at:performance.now()}; });
    vid.on("data",data=>{ try { receive(data); } catch {close();} });
    ping=setInterval(()=>write(shown),150);
    return {
      close, command:value=>write(value),
      acknowledge:id=>{ if (Number.isInteger(id) && id > shown && id <= (latest?.id ?? 0)) shown=id; },
      frame:after=>latest && performance.now()-latest.at < 750 && latest.id > after ? latest : null,
      status:()=>({reply,telemetry}),
    };
  } catch(e) { close(); throw e; }
}

module.exports={endpoint,windowsLink,openTransport,parseFrames};
