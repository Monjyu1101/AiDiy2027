"use strict";

// BT 専用画面と接続方式を選べる画面で、同じ GATT 処理を使う。
const PieCarBluetooth = (() => {

const sonarUI = typeof module === "undefined" ? PieCarSonar : require("./piecar-sonar.js");
const vehicleBT = (typeof module === "undefined" ? RoboVehicleBT : require("../../protocol/robo_vehicle_bt.js")).piecar;
const piecarUUID = n => `6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`;
const piecarName = "AiDiy PieCar BT";
const holdFactory = typeof module === "undefined" ? createRoboHold : require("../../desktop/drive-hold.js").createRoboHold;
const motionTimer = typeof module === "undefined" ? createRoboMotionTimer : require("../../desktop/drive-hold.js").createRoboMotionTimer;
const reconnectFactory = typeof module === "undefined" ? createRoboBluetoothReconnect : require("../../desktop/reconnect.js").createRoboBluetoothReconnect;
const networkError = typeof module === "undefined" ? roboTransientBluetooth : require("../../desktop/reconnect.js").roboTransientBluetooth;
const bluetoothProblem = typeof module === "undefined" ? roboBluetoothProblem : require("../../desktop/device-picker.js").roboBluetoothProblem;

function describeBoot(text) {
  if (text.length > 480 || !/^PIECAR-LOG\/1\n(?:[a-z_]{1,16} [A-Za-z0-9 ._=/+-]{1,96}\n)+$/.test(text)) {
    throw new Error("ログの形式を確認できません");
  }
  const rows = text.trim().split("\n").slice(1);
  const startup = rows.find(row => row.startsWith("startup "))?.split(" ").at(-1);
  const reasons = {
    rotation_only:"起動時の左右回転を開始",
    complete:"左右の回転指示を完了", no_distance:"超音波の距離を取得できません",
    distance_le_15cm:"前方距離が15 cm以下です", invalid_lines:"ライン値を取得できません",
    all_black:"ラインが5点とも黒です", timing:"処理の遅れを検出しました",
    hardware_unavailable:"基板の初期化に失敗しました", disabled:"起動モーションは無効です",
    already_checked:"同じ起動中に判定済みです", interrupted:"途中で停止しました"
  };
  const values = rows.find(row => row.startsWith("sensors "))?.slice(8);
  const error = rows.find(row => row.startsWith("error "))?.slice(6);
  return {rows, label:[Object.hasOwn(reasons,startup) ? reasons[startup] : "起動判定を確認できません", values, error].filter(Boolean).join("\n")};
}

// 例外本文には端末名などが入る場合がある。記録するのはエラー種別だけ。
const errorKind = typeof module === "undefined" ? roboBluetoothError : require("../../desktop/reconnect.js").roboBluetoothError;
const directionLabel = vehicleBT.labels, driveKeys = vehicleBT.keys;
const stopLabels = {
  XT: "停止：操作時間終了",
  XB: "操縦中・休止中のため操作を見送りました", XC: "停止：接続確認切れ", XE: "停止：不明なコマンド",
};

function parseFrame(frame) {
  if (frame === "PC1#") return {type: "hello"};
  if (vehicleBT.capabilities.includes(frame.slice(0,-1)) && frame.endsWith("#")) return {type:"capability",code:frame.slice(0,-1)};
  if (frame === "CI#") return {type: "camera-independent"};
  if (frame === "CJ#") return {type: "live-capable"};
  if (frame === "XJ#") return {type: "live-error"};
  const sdMode = {"CSD#":"模擬", "CSDS#":"センサー確認", "CSD4#":"V4.0 実機", "CSDE#":"車体初期化失敗・模擬"};
  if (Object.hasOwn(sdMode, frame)) return {type: "sd-capable", mode: sdMode[frame]};
  if (frame === "OFF#") return {type: "poweroff"};
  if (frame === "V4#") return {type: "standard-ready"};
  if (frame === "OK#") return {type: "ok"};
  const test=/^SPK,(START|DONE|NG)#$/.exec(frame);
  if(test) return {type:"speaker-test",state:test[1]};
  const echo=/^ECHO,(OFF|START|ON|REC|PLAY|ERROR|NG)#$/.exec(frame);
  if(echo) return {type:"echo", state:echo[1]};
  if(frame.startsWith("S,")) return vehicleBT.sample(frame,5);
  const stop = /^(X[TBCE])#$/.exec(frame);
  if (stop) return {type: "status", label: stopLabels[stop[1]], code: stop[1], expired: stop[1] === "XC"};
  return null;
}

const photoUUID = n => `d859100${n}-ec99-40ec-bd32-6940b3d6dbb6`;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// 連続受信では1枚だけ組み立てる。欠落・入れ替わり・認証失敗時は次の先頭を待つ。
async function liveReceiver(onImage, onError, color = false, crypto = globalThis.crypto) {
  const request = new Uint8Array(18);
  request[0] = 0xf0;
  request[1] = color ? 1 : 0;
  crypto.getRandomValues(request.subarray(2));
  const key = await crypto.subtle.importKey("raw", request.subarray(2), "AES-GCM", false, ["decrypt"]);
  let current, last = 0;
  async function accept(v) {
    if (v.byteLength <= 9 || v.getUint8(0) !== 255) return;
    const number = v.getUint32(1,true), offset = v.getUint16(5,true), size = v.getUint16(7,true);
    if (!number || number <= last || size < 32 || size > 4096) return;
    if (!offset) current = {number, at: performance.now(), bytes: new Uint8Array(size), cursor: 0};
    const frame = current;
    if (!frame || frame.number !== number || frame.cursor !== offset ||
        size !== frame.bytes.length || offset + v.byteLength - 9 > size) return;
    frame.bytes.set(new Uint8Array(v.buffer,v.byteOffset+9,v.byteLength-9),offset);
    frame.cursor += v.byteLength-9;
    if (frame.cursor !== size) return;
    current = null;
    const additionalData = new Uint8Array(v.buffer,v.byteOffset+1,4);
    try {
      const image = new Uint8Array(await crypto.subtle.decrypt(
        {name:"AES-GCM", iv:frame.bytes.subarray(0,12), additionalData}, key, frame.bytes.subarray(12)));
      if (number <= last) return;
      if (image[0] !== 255 || image[1] !== 216 || image.at(-2) !== 255 || image.at(-1) !== 217)
        throw new Error("JPEG");
      last = number;
      await onImage(image,number,frame.at);
    } catch { onError(); }
  }
  return {request,accept};
}

function controlBytes(command, number) {
  if (typeof command !== "string") return command;
  if (command === "?#") command=vehicleBT.hello();
  const data = new TextEncoder().encode(command);
  if (!number || !(command === "PING#" || vehicleBT.btMotion(command))) return data;
  const out = new Uint8Array(data.length+4);
  out.set(data);
  new DataView(out.buffer).setUint32(data.length-1,number,true);
  out[out.length-1] = 35;
  return out;
}

function checksum32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function readPhoto(camera, {signal, progress = () => {}, wait = pause, canRelease = () => !signal?.aborted, gatt = operation => operation()} = {}) {
  const check = () => signal?.throwIfAborted();
  try {
    check();
    await gatt(() => camera.control.writeValueWithResponse(Uint8Array.of(1))); // only one exposure request
    const start = Date.now();
    let meta;
    for (let attempt = 0; attempt < 40 && Date.now() - start < 8500; attempt++) {
      check();
      meta = await gatt(() => camera.meta.readValue());
      if (meta.byteLength !== 16 || meta.getUint8(0) !== 2) throw new Error("カメラの通信仕様が一致しません");
      if (meta.getUint8(1) === 2) break;
      if (meta.getUint8(1) !== 1) throw new Error("カメラから画像を取得できません");
      await wait(200);
    }
    if (!meta || meta.getUint8(1) !== 2) throw new Error("カメラの応答がありません");
    const id = meta.getUint32(2, true), size = meta.getUint32(6, true);
    const expected = meta.getUint32(10, true);
    if (size < 4 || size > 8 * 1024 || !id) throw new Error("画像のサイズ情報が無効です");
    let limit = meta.getUint16(14, true);
    if (!limit || limit > 480) throw new Error("画像の分割サイズが無効です");
    const image = new Uint8Array(size);
    const request = new DataView(new ArrayBuffer(11));
    request.setUint8(0, 2);
    request.setUint32(1, id, true);
    for (let offset = 0; offset < size;) {
      check();
      const count = Math.min(limit, size - offset);
      request.setUint32(5, offset, true);
      request.setUint16(9, count, true);
      await gatt(() => camera.control.writeValueWithResponse(request));
      const page = await gatt(() => camera.data.readValue());
      const got = page.byteLength - 8;
      if (got < 1 || got > count || page.getUint32(0, true) !== id || page.getUint32(4, true) !== offset) {
        throw new Error("画像の分割データが一致しません");
      }
      image.set(new Uint8Array(page.buffer, page.byteOffset + 8, got), offset);
      offset += got;
      if (got < count) limit = got; // host with no long-read support: smaller subsequent pages
      progress(offset, size);
    }
    check();
    if (checksum32(image) !== expected || image[0] !== 255 || image[1] !== 216 ||
        image[size - 2] !== 255 || image[size - 1] !== 217) throw new Error("画像の照合に失敗しました");
    return image;
  } finally {
    if (canRelease()) await gatt(() => camera.control.writeValueWithResponse(Uint8Array.of(3)), true).catch(() => {});
  }
}

function setupPage(doc, bluetooth, {dual, requestDevice = options => bluetooth.requestDevice(options), checkBluetooth, checkPairing, pairSelected, cancelPairing, readMotorPower, record = () => {}, saveLog, openSettings, staleMs = 3500, frameGapMs = 300, retryMs = 1500, serviceTimeoutMs = 20000, media = globalThis.navigator?.mediaDevices, events = doc.defaultView} = {}) {
  const get = id => doc.getElementById(id);
  const buttons = [...doc.querySelectorAll("[data-dir]")];
  const speedButtons = [...doc.querySelectorAll("[data-speed]")].filter(button => button.dataset?.speed);
  let speed = "1";
  const active = () => !dual || dual.active();
  // 統合版の表示は Vue に渡す。単独デモはこのファイルだけで画面を更新する。
  const panel = dual?.panel;
  function sensors(range, lines) {
    if (panel) return panel.sensors(range, lines);
    show("range", range);
    if (lines !== undefined) show("lines", lines);
  }
  const directionOf = button => dual ? Object.keys(directionLabel).find(code=>directionLabel[code] === button.dataset.dir) ?? "0" : button.dataset.dir;
  const connect = get("connect"), disconnect = get("disconnect");
  const poweroff = get("poweroff"), powerDialog = get("poweroff-dialog"), powerConfirm = get("poweroff-confirm");
  const pauseVideo = get("pause-video"), cameraTab = get("camera-tab");
  const colors = get("bt-colors"), mono = get("bt-mono"), color = get("bt-color");
  const photoImage = get("photo-image"), photoStatus = get("photo-status"), placeholder = get("photo-placeholder");
  const connectionHelp = get("connection-help"), sdHelp = get("sd-help");
  const panPanel = get("camera-pan");
  const panButtons = [...(panPanel?.querySelectorAll("button") ?? [])];
  const pcTab = get("pc-tab"), pcVideo = get("pc-image"), pcStatus = get("pc-status");
  const pcPlaceholder = get("pc-placeholder"), pcDevice = get("pc-device");
  let selected = "camera", paused = false, external = null;
  const cameraSelected = () => selected === "camera" && !paused && dual?.camera?.()!==false;
  function setExternalVisible(visible) {
    if (!pcVideo) return;
    pcVideo.hidden = !external?.stream;
    if (visible) delete pcVideo.dataset.waiting;
    else pcVideo.dataset.waiting = "";
    pcPlaceholder.hidden = visible;
  }

  function closeExternal(message) {
    const session = external;
    external = null;
    if (session) {
      clearTimeout(session.timer);
      if (session.frame != null) pcVideo.cancelVideoFrameCallback(session.frame);
      for (const track of session.stream?.getTracks() || []) track.stop();
    }
    if (!pcVideo) return;
    pcVideo.srcObject = null;
    setExternalVisible(false);
    pcStatus.textContent = message;
  }

  async function syncExternal() {
    if (selected !== "pc" || paused || external || doc.hidden || !connection?.ready || connection.photo) return;
    if (!media?.getUserMedia || !pcVideo?.requestVideoFrameCallback) {
      pcStatus.textContent = "この環境では外部カメラを利用できません";
      return;
    }
    const session = {};
    external = session;
    pcStatus.textContent = "外部カメラに接続中…";
    const active = () => session === external;
    try {
      const deviceId = pcDevice.value;
      const video = {width:{ideal:640},height:{ideal:400},...(deviceId && {deviceId:{exact:deviceId}})};
      const stream = await media.getUserMedia({video,audio:false});
      if (!active()) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      session.stream = stream;
      const track = stream.getVideoTracks()[0];
      if (!track || track.readyState === "ended") throw new Error("外部カメラが見つかりません");
      track.addEventListener("ended", () => {
        if (active()) closeExternal("外部カメラの接続が切れました");
      }, {once:true});
      pcVideo.srcObject = stream;
      setExternalVisible(false);
      pcStatus.textContent = "画像待ち…";
      await pcVideo.play();
      if (!active()) return;
      const frame = (now, metadata) => {
        if (!active()) return;
        session.frame = pcVideo.requestVideoFrameCallback(frame);
        if (track.muted || pcVideo.readyState < 2 || (metadata.captureTime > 0 && now - metadata.captureTime > 950)) return;
        setExternalVisible(true);
        if (pcStatus.textContent !== "表示中") pcStatus.textContent = "表示中";
        clearTimeout(session.timer);
        session.timer = setTimeout(() => {
          if (!active()) return;
          setExternalVisible(false);
          pcStatus.textContent = "次の画像を待っています";
        },staleMs);
      };
      session.frame = pcVideo.requestVideoFrameCallback(frame);
      const devices = await media.enumerateDevices?.().catch(() => []) || [];
      if (!active()) return;
      pcDevice.options.length = 1;
      for (const device of devices.filter(d => d.kind === "videoinput" && d.deviceId && d.deviceId !== "default")) {
        const opt = doc.createElement("option");
        opt.value = device.deviceId;
        opt.textContent = device.label || `カメラ ${pcDevice.options.length}`;
        pcDevice.append(opt);
      }
      if ([...pcDevice.options].some(opt => opt.value === deviceId)) pcDevice.value = deviceId;
    } catch (error) {
      if (active()) closeExternal(error.name === "NotAllowedError"
        ? "OS のカメラ利用設定を確認してください" : "外部カメラを開けませんでした");
    }
  }
  let photoUrl = null, photoFrozen = false, staleTimer = null, nextFrame = null;
  function displayPhoto(url) {
    clearTimeout(staleTimer);
    const previous = photoUrl;
    photoImage.src = photoUrl = url;
    photoFrozen = false;
    photoImage.hidden = false;
    if (placeholder) placeholder.hidden = true;
    if (previous) URL.revokeObjectURL(previous);
  }
  function expirePhoto(c) {
    clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      clearPhoto();
      if (c === connection && cameraSelected()) photoStatus.textContent = "次の画像を待っています";
      redraw();
    }, staleMs);
  }
  function clearPhoto() {
    clearTimeout(staleTimer);
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    photoFrozen = false;
    if (photoImage) {
      photoImage.removeAttribute("src");
      photoImage.hidden = true;
    }
    if (placeholder) placeholder.hidden = false;
    if (panPanel) panPanel.hidden = true;
  }
  let connection = null;
  const recovery = reconnectFactory({hidden:()=>doc.hidden});
  let earlyDrops = 0;
  const owners = new WeakMap();
  const pcReport = get("pcReport"), readLog = get("readLog"), pcCheck = get("pcCheck");
  const show = (id,text) => { const el=get(id); if (el && el.textContent!==text) el.textContent = text; };
  const status = (label, detail = label) => {
    if (panel) panel.status(label);
    else show("status",label);
    if(dual && connection?.ready) dual.report?.(label);
    show("linkResult",detail);
  };
  const addDeviceHelp = "「Bluetooth 設定」→「デバイスの追加」→「Bluetooth」で AiDiy PieCar BT を選びます。見えない場合は「すべてのデバイスを表示」を押してください。";
  let checking = false, adapterProblem = null, pairing = "unknown", settingsOpened = false;
  const needsPairing = () => pairing === "unpaired" && !!openSettings;
  function showSettings() {
    if (connection || !openSettings) return;
    settingsOpened = true;
    if (needsPairing()) status("追加後に戻ってください");
    openSettings();
  }
  async function inspectAdapter() {
    if (dual) return;
    if (!checkBluetooth || checking || connection) return;
    checking = true;
    redraw();
    let result = "unknown";
    const previousPairing = pairing;
    pairing = "unknown";
    try { [result, pairing = "unknown"] = await Promise.all([checkBluetooth(),checkPairing?.()]); }
    catch { /* 診断を実行できない環境では通常の機器選択を使う。 */ }
    checking = false;
    const previous = adapterProblem;
    adapterProblem = bluetoothProblem(result);
    record("bluetooth",result);
    record("pairing",pairing);
    show("btResult",adapterProblem?.join("　") ?? (result === "ready" ? "BLE 検索に対応・電源オン" : "アダプターの状態は未確認"));
    show("pairResult",pairing === "unpaired" ? "未登録です。「Bluetooth で接続」から選ぶと初回の認証に進みます。" :
         pairing === "paired" ? "Windows に AiDiy PieCar BT の登録があります" : "初回は PC の Bluetooth 設定で追加します。");
    pcCheck?.classList.toggle("warn",!!adapterProblem);
    pcCheck?.classList.toggle("ready",!adapterProblem && pairing === "paired");
    if (adapterProblem) status(adapterProblem[0]);
    else if (previous || previousPairing !== pairing) status("未接続");
    show("connection-tip",adapterProblem?.[1] ?? "PC から Bluetooth で接続");
    redraw();
  }
  // 車載カメラのサービスがない構成は、停止する映像がない。外部カメラには適用しない。
  const noOnboardVideo = () => selected === "camera" && connection?.ready &&
    connection.camera === null && !connection.photo && !external;
  const videoStopped = () => paused || noOnboardVideo();

  // Tiny:bit と同様、折り畳み中・別ウィンドウ・非表示では操縦を受け付けない。
  const manualAvailable = () => !doc.hidden && doc.hasFocus?.() !== false &&
    !doc.querySelector?.("main")?.inert && !get("select")?.open && !powerDialog?.open && !pcReport?.open &&
    !get("log-panel")?.open && !connection?.readingLog && !connection?.resetting && !connection?.resetFailed;
  const driveReady=c=>!c?.point && sonarUI.canDrive(c?.sonar);
  const canPoint=c=>active() && c===connection && c?.ready && c.sonar && !c.sonar.角度変更中 &&
    !driving() && !c.point && !c.pendingStop && !c.ending && !c.panning && !c.readingLog && !c.resetting && !c.resetFailed;
  sonarUI.bind(doc,()=>canPoint(connection) && manualAvailable() ? connection.sonar : null,async ({角度})=>{
    const c=connection, job=c.point={角度,at:Date.now()};
    sensors("未取得");
    redraw();
    // カメラの ATT 書き込み中のみ、短時間譲る。停止や切断をまたいで命令を残さない。
    while(c===connection && c.point===job && c.busy && Date.now()-job.at<220) await pause(10);
    if(c!==connection || c.point!==job) return;
    if(!c.ready || c.busy || c.pendingStop || driving() || !manualAvailable() || Date.now()-job.at>=220) {
      c.point=null;
      redraw();
      return;
    }
    await write(c,"J"+(角度<0?"-":"+")+String(Math.abs(角度)).padStart(2,"0")+"#");
  });
  const drive = motionTimer({
    directions:new Set(Object.keys(directionLabel)),
    send(dir,first) {
      const c=connection;
      if (!c?.ready || !driveReady(c) || !manualAvailable()) return false;
      // 停止直後に押し直されたら、休止中も操縦の送信枠を確保する。
      if (c.pendingStop || (first && c.driveGate.resting())) {
        c.motionWaiting=true;
        return "busy";
      }
      if (!motorSlot(c)) return "busy";
      const limit=c.slow || c.reduced ? vehicleBT.crawlPercent :
        c.live?.last===undefined ? 100 : vehicleBT.videoLimit(performance.now()-c.live.last);
      return write(c,first ? vehicleBT.btCommand(dir,c.power,Number(speed),c.slow,false,limit) : vehicleBT.btKeep(limit));
    },
    onFailure:stop,
  });
  const held = holdFactory({events, start:command, stop});
  const driving = () => !!drive.active;
  function idle() {
    if (!panel) {
      if (get("activity")) get("activity").textContent = connection?.ready ? "停止中" : "待機中";
      for (const button of buttons) button.classList?.toggle("pressed",false);
    }
    redraw();
  }
  const canPan = c => c === connection && !!c?.camera?.pan && cameraSelected() && !!photoUrl && !photoFrozen &&
    !doc.hidden && doc.hasFocus?.() !== false && !doc.querySelector?.("main")?.inert && !get("select")?.open;
  const canPowerOff = () => connection?.sd && connection.ready &&
    videoStopped() && !driving() && !connection.photo && !connection.pendingStop;
  const redraw = () => {
    if (!active()) return;
    if (dual) {
      dual.state?.({ready:!!connection?.ready, available:!!connection?.features,
        busy:!!(connection?.resetting || connection?.readingLog || connection?.point ||
          connection?.sonar?.角度変更中 || connection?.ending || driving()), failed:!!connection?.resetFailed});
      if (!panel) {
        show("motion", !connection?.ready ? "未接続" : directionLabel[drive.active] || "停止");
        show("program", connection?.ready ? "BT · 車載プログラム" : "Bluetooth LE");
      }
    }
    if (colors) {
      colors.hidden = selected !== "camera";
      mono.disabled = color.disabled = dual?.camera?.()===false || !!connection && (!connection.ready || !connection.canLive ||
        driving() || connection.resetting || connection.readingLog || !!connection.ending);
    }
    if (get("pcRetry")) get("pcRetry").disabled = checking || !!connection;
    if (readLog) readLog.disabled = !connection?.ready || !connection.sd || !!connection.readingLog || !!connection.photo || !!connection.ending || driving();
    if (get("btSettings")) get("btSettings").disabled = !!connection;
    if (get("pcStop")) get("pcStop").disabled = !connection?.ready;
    if (pcCheck) pcCheck.disabled = !!connection && !connection.ready;
    const turning=!!(connection?.point || connection?.sonar?.角度変更中);
    sonarUI.render(doc,connection?.sonar?.角度,turning,!!canPoint(connection));
    const lineWarning=!!connection?.lineWarning;
    const slow=connection?.slow || connection?.reduced;
    const videoOff = videoStopped();
    if (pauseVideo) pauseVideo.hidden = !!noOnboardVideo();
    if (cameraSelected() && connection?.cameraHeld) photoStatus.textContent = "操作中";
    const hint = !connection?.ready ? "接続後、映像とセンサーを確認してください" :
      connection.wheelReply ? "車輪設定を確認中" : connection.wheels===false ? "車輪オフ・操縦指令のみ" :
      connection.sonar?.操縦連動 ? slow ? vehicleBT.crawlLabel : sonarUI.followHint(driving()) :
      turning ? "センサーの向きを変更中・操縦停止" :
      connection.sonar && connection.sonar.角度!==0 ? "操縦するにはセンサーを 0° に戻してください" :
      slow ? vehicleBT.crawlLabel :
      cameraSelected() && connection.cameraHeld ? "" :
      photoUrl ? "車体と周囲を直接確認してください" :
      selected === "pc" && external?.stream && pcPlaceholder?.hidden ? "映像を見ながら操作できます" :
      "映像がない間は車体と周囲を直接確認してください";
    const warn = !!slow || connection?.wheels === false;
    const near = !!connection?.close || !!connection?.missing;
    const movable = !!connection?.ready && driveReady(connection) &&
      !connection.readingLog && !connection.resetting && !connection.resetFailed;
    if (panel) {
      panel.render({
        connected: !!connection, ready: !!connection?.ready, movable, hint, warn, near, lineWarning,
        direction: directionLabel[drive.active], speed: Number(speed), power: connection?.power,
      });
    } else {
      show("drive-hint",hint);
      get("drive-hint")?.classList?.toggle("warn",warn);
      if (get("drive-hint")) get("drive-hint").title=hint;
      get("lines")?.classList?.toggle("warn",lineWarning);
      get("range")?.classList?.toggle("warn",near);
    }
    if (sdHelp && connectionHelp) {
      const mode = connection?.ready && connection.sd;
      sdHelp.hidden = !mode;
      connectionHelp.hidden = !!mode;
      if (mode) {
        get("sd-mode").textContent = mode;
        get("sd-hint").textContent = mode === "車体初期化失敗・模擬" ? "車輪は動きません。\nPi を終了して配線を確認してください。" :
          mode !== "V4.0 実機" ? "モーターは模擬動作です。\n実際の車輪は動きません。" :
          slow ? "前方接近・ライン検出・距離や床面の未取得時は、\n微速（指令 "+vehicleBT.crawlPercent+"％以下）で操作できます。" :
          "車両ブート時に少し車輪が動きます。\n微動が止まってから接続してください。";
      }
    }
    if (panPanel) panPanel.hidden = !(connection?.camera?.pan && cameraSelected() && photoUrl && !photoFrozen);
    for (const button of panButtons) button.disabled = !!connection?.panning || driving();
    if (panel) return;
    connect.disabled = !!connection || !bluetooth || checking;
    const label = dual ? null : get("connect-label");
    if (label) label.textContent = checking ? "Bluetooth を確認中…" :
      adapterProblem ? "Bluetooth を再確認" : "Bluetooth で接続";
    disconnect.disabled = !connection;
    if (get("transfer")) get("transfer").disabled = !!connection;
    disconnect.textContent = dual ? connection?.ready ? "切断" : "中止" :
      connection && (!connection.device || connection.authorizing) ? "接続を中止" : "Bluetooth を切断";
    if (poweroff) {
      poweroff.hidden = !connection?.sd || !connection.ready;
      poweroff.disabled = !canPowerOff();
      poweroff.title = videoOff ? "車体を停止してから Pi を終了します" : "先に映像を停止してください";
    }
    for (const button of speedButtons) {
      button.disabled = !!dual && !connection?.ready;
      const selected = button.dataset.speed === speed;
      if (connection?.power) {
        const stage=Number(button.dataset.speed);
        button.title=vehicleBT.speedTitle(connection.power,stage);
        button.dataset.percent=vehicleBT.buttonPower("前進",connection.power,stage)+"%";
      }
      button.setAttribute("aria-pressed",String(selected));
    }
    for (const button of buttons)
      button.disabled = !connection?.ready || (directionOf(button)!=="0" && !movable);
  };

  function lost(c,label) {
    if (!active() || c!==connection) return;
    // SD を書き直すと PC だけに以前のペアリングが残る。単発の電波断では判断しない。
    const early = c.wasPaired && c.stage==="gatt_connected" && Date.now()-c.gattAt<2000;
    earlyDrops = early ? earlyDrops+1 : 0;
    if (dual && !c.ready && c.challenge && !c.switching) {
      record("error","registration_disconnected");
      return close("BT 登録照合・車体準備中に切断されました。SD に登録した PC か確認してください");
    }
    // 登録確認と機体選択はユーザー操作時だけ。復帰時も同じ機体へ新しい認証を要求する。
    if (!dual || doc.hidden || !c.device?.id || !(c.ready || c.wasPaired) ||
        c.ending || c.resetting || c.resetFailed || (!c.ready && (c.challenge || c.switching))) return close(label);
    const device=c.device, waiting={ready:false,recovering:true,stage:"retry"};
    const plan=recovery.schedule(device,()=>{
      if (connection!==waiting || !active()) return;
      connection=null;
      void connectDevice(device);
    },()=>close("再接続を中止しました"));
    if (!plan) {
      if (earlyDrops>=2) {
        record("error","early_gatt_disconnect");
        return close("BT 接続直後に切断が続きました。SD 書き換え後は Windows で対象の「AiDiy PieCar BT」だけを削除し、再接続してください");
      }
      return close(label+"。自動復旧を終了しました");
    }
    record("retry",String(plan.seconds));
    const message=label+"。"+plan.seconds+"秒後に再接続（"+plan.attempt+"/"+plan.limit+"）";
    close(message,message,waiting);
  }

  function close(label = "未接続", detail = label, waiting=null) {
    if (!active()) return;
    if (!waiting) recovery.cancel();
    const c = connection;
    connection = waiting;
    if (powerDialog?.open) powerDialog.close();
    held.clear();
    drive.cancel();
    idle();
    clearTimeout(nextFrame);
    closeExternal("Bluetooth未接続");
    if (c) {
      if(c.logTransfer) finishLogTransfer(c,"interrupted");
      record("disconnect",c.ready ? "established" : c.stage || "select");
      if (c.authorizing) cancelPairing?.();
      c.cancelPicker?.();
      clearInterval(c.timer);
      clearTimeout(c.preparing);
      c.cancelDiscovery?.();
      clearTimeout(c.powerTimer);
      c.resetReply?.(false);
      c.echoReply?.(false);
      c.micReply?.(false);
      c.wheelReply?.(false);
      c.speakerReply?.(false);
      clearTimeout(c.live?.timer);
      c.live = null;
      c.photo?.abort();
      c.tx?.removeEventListener("characteristicvaluechanged", c.onFrame);
      c.device?.removeEventListener("gattserverdisconnected", c.onDisconnect);
      c.device?.gatt.disconnect();
    }
    sensors("未取得", "-----");
    clearPhoto();
    if (photoStatus) photoStatus.textContent = "Bluetooth未接続";
    if (dual) selectTab("camera");
    status(label, detail);
    redraw();
    if (waiting) dual.lost?.();
    else dual?.released();
  }

  async function write(c, command) {
    if (!c.rx || c.busy || c !== connection || (command === "PING#" && c.motionWaiting)) return;
    c.busy = true;
    const proof = dual && command instanceof Uint8Array && command[0]===0xf3;
    if (command==="PING#") {
      const now=Date.now();
      if(c.logTransfer && c.lastPing!=null)
        c.logTransfer.gap=Math.max(c.logTransfer.gap,now-c.lastPing);
      c.lastPing=now;
      c.pingDue=false;
    }
    if (powerConfirm) powerConfirm.disabled = true;
    try {
      await c.rx.writeValueWithResponse(controlBytes(command, c.live?.number));
      c.driveGate.written(command);
      if (command === "STOP#" && c === connection && c.cameraHeld && !driving() && !c.pendingStop) {
        // 解放時点ではまだ操縦指令の送信中の場合がある。停止の書き込み完了から間隔を空ける。
        c.cameraHeld = false;
        if (cameraSelected()) photoStatus.textContent = "画像待ち…";
        if (photoFrozen) expirePhoto(c);
        redraw();
        schedulePhoto(frameGapMs);
      }
      if (command === "?#" && !c.helloSent && c === connection) {
        c.helloSent = true;
        record("write","hello_accepted");
      }
      if (proof && c===connection && !c.switching && !c.ready) record("write","proof_sent");
    } catch (e) {
      if (c !== connection) return;
      const reason = errorKind(e);
      if (proof && !c.ready && !c.switching) {
        record("error","write_proof "+reason);
        return close("BT の登録照合を送信できませんでした。車体が待機に戻ってから再接続してください");
      }
      const stage=command==="?#" ? "write_hello" : command==="PING#" ? "write_heartbeat" :
        command==="V4#" ? "write_start" : "write";
      if (c.writeError !== reason) record("error",stage+" "+reason);
      c.writeError = reason;
      if (command === "?#" && reason === "authentication" && !c.ready) {
        record("error","hello_rejected");
        close("認証失敗。「PC環境」で登録を確認してください");
        return;
      }
      if (command instanceof Uint8Array && (command[0] === 0xf0 || command[0] === 0xf1)) throw e;
      // V4 応答直後でも Windows で PING の書き込みが失敗する。通知の受信時刻だけでは
      // 送信経路を確認できない。通信確認に限って切断し、同一機体を停止状態から再認証する。
      const heartbeatLost=command==="PING#" && c.ready && reason==="NotSupportedError";
      if (dual && (networkError(e) || heartbeatLost)) return lost(c,"BT の送信が途切れました");
      if (dual && c===connection && (c.ready || c.switching || c.ending)) {
        close(c.switching ? "BT の制御開始に失敗しました。車体が待機に戻ってから再接続してください。" :
          "BT の送信に失敗しました。車体が待機に戻ってから再接続してください。");
        return;
      }
      if ((c.ready || c.switching || c.ending) && c === connection) close(`通信を終了しました：${e.message}`);
    } finally {
      c.busy = false;
      if (c === connection && powerConfirm) powerConfirm.disabled = false;
      settleGatt(c);
    }
  }

  // Windows の ATT では同時書き込み・読み取りを避け、画像は一操作ごとに
  // 制御へ譲る。映像のデコードや次の撮影待ちには接続ロックを持たない。
  function settleGatt(c) {
    if (c !== connection || c.busy) return;
    if (c.pendingStop) {
      c.pendingStop = false;
      void write(c,"STOP#");
    } else if (c.firstHeartbeat && c.ready) {
      c.firstHeartbeat=false;
      void write(c,"PING#");
    } else if (c.proof && !c.ready && !c.switching) {
      const proof = c.proof;
      c.proof = null;
      void write(c,proof);
    } else if (c.endLive) {
      c.endLive = false;
      void write(c,Uint8Array.of(0xf1)).catch(()=>record("camera","live_stop_failed")).then(redraw);
    } else if (c.switching) c.negotiate?.();
    else if (c.ready && c.motionWaiting && !c.ending && !c.photo) {
      // STOP・映像の解放を優先した後、押下中の操作だけ送信条件を再確認する。
      drive.retryIfWaiting();
    } else if (c.ready && c.pingDue && !c.motionWaiting && !c.audioWaiting && !c.ending && !c.logAbort) {
      // ATT が空いたときに遅れた通信確認を 1 件だけ送る。停止と押下中の操作を優先する。
      void write(c,"PING#");
    }
  }
  function motorSlot(c) {
    // 連続映像の通知は操縦と並行する。ATT の読み取りを占有する静止画だけ休止。
    if (c.camera && !c.canLive && !c.cameraHeld) {
      c.cameraHeld = true;
      clearTimeout(nextFrame);
      clearTimeout(staleTimer);
      photoFrozen = !!photoUrl;
      c.photo?.abort();
      redraw();
    }
    c.motionWaiting = !!c.busy || !!c.photo || !!c.endLive;
    return !c.motionWaiting;
  }
  async function cameraGatt(c, signal, operation, cleanup=false) {
    const check=()=>{
      if (c !== connection) throw Error("Bluetooth切断");
      if (!cleanup) signal?.throwIfAborted();
    };
    const deadline=Date.now()+1250;
    check();
    while (c.busy || c.pendingStop || (!cleanup && c.motionWaiting)) {
      if (Date.now()>deadline) throw Error("操作通信を優先しました");
      await pause(10);
      check();
    }
    c.busy=true;
    try { return await operation(); }
    finally { c.busy=false; settleGatt(c); }
  }
  function cameraWait(signal, ms) {
    return new Promise(resolve=>{
      if (signal.aborted) return resolve();
      const end=()=>{clearTimeout(id);signal.removeEventListener("abort",end);resolve();};
      const id=setTimeout(end,ms);
      signal.addEventListener("abort",end,{once:true});
    });
  }

  poweroff?.addEventListener("click", () => {
    if (canPowerOff() && manualAvailable()) powerDialog.showModal();
  });
  get("poweroff-cancel")?.addEventListener("click", () => powerDialog.close());
  powerConfirm?.addEventListener("click", () => {
    const c = connection;
    if (!powerDialog.open || !canPowerOff() || c.busy || doc.hidden || doc.hasFocus?.() === false) return;
    powerDialog.close();
    clearInterval(c.timer);
    c.ready = false;
    c.ending = true;
    redraw();
    status("Pi に終了を要求中…");
    c.powerTimer = setTimeout(() => {
      if (c === connection) close("終了の応答がありません。Pi の状態を確認してください");
    }, 3500);
    return write(c, "OFF#");
  });

  async function connectDevice(retryDevice,preset={}) {
    if (!active() || connection || !bluetooth || checking) return;
    // 手動接続時にリモコンで選んだ値だけを使い、自動復帰時は低速に戻す。
    speed = [0,1,2,3].includes(preset.speed) ? String(preset.speed) : "1";
    // 再確認と接続を分けて、requestDevice は必ずユーザーのクリック中に呼ぶ。
    if (adapterProblem) return inspectAdapter();
    const recovering = !!(dual && retryDevice);
    const c = {ready: false,recovering,wasPaired:recovering,driveGate:vehicleBT.driveGate()};
    connection = c;
    if(dual && preset.external) selectTab("pc");
    const stage = value => {
      if (connection !== c) return;
      c.stage = value;
      record("connect",value);
    };
    if (!recovering) {
      earlyDrops=0;
      stage("select");
    }
    show("bootResult","接続後に「Pi ログを取得」を押してください。");
    show("logResult","");
    status("接続中…");
    redraw();
    const stillHere = () => c === connection;
    try {
      if (recovering) c.device=retryDevice;
      else {
        const result = requestDevice({filters: [{name: piecarName}], optionalServices: [piecarUUID(1), photoUUID(1)]});
        c.cancelPicker = result.cancel;
        c.device = await result;
        c.cancelPicker = null;
        if (!stillHere()) return;
        recovery.select(c.device);
      }
      owners.set(c.device,c);
      stage("device_selected");
      c.power = await readMotorPower();
      if (!stillHere()) return;
      if (pairSelected && !recovering) {
        c.authorizing = true;
        record("pairing","checking");
        status("認証を確認中…");
        redraw();
        let result;
        try { result = await pairSelected(); }
        finally { c.authorizing = false; }
        if (!stillHere()) return;
        record("pairing",result);
        if (result === "cancelled") return close("認証を中止しました");
        if (result === "mismatch") return close("選んだ機器を確認できませんでした");
        if (result === "timeout") return close("認証が時間切れです。もう一度接続してください");
        if (result === "busy") return close("Windows で機器を登録中です。確認画面と登録結果を確認してください");
        if (result === "unavailable" || result === "unknown") return close("Windows で車体を確認できません。BT の待受を確認してください");
        if (result === "denied") return close("Windows で Bluetooth 登録が許可されませんでした");
        if (result === "rejected") return close("車体が登録を拒否しました。他の端末との接続を確認してください");
        if (result !== "paired" && result !== "registered")
          return close(dual ? "BT 認証失敗。Windows の登録を確認してください" : "認証失敗。「PC環境」から機器を追加してください", addDeviceHelp);
        c.wasPaired = result === "paired";
        pairing = "paired";
        show("pairResult","Windows に AiDiy PieCar BT の登録があります");
        status("接続中…");
      }
      redraw();
      if (dual) c.preparing=setTimeout(()=>{
        if (!stillHere()) return;
        record("error","prepare_timeout");
        lost(c,"BT の通信準備が時間切れです");
      },30000);
      const gatt = await c.device.gatt.connect();
      if (!stillHere()) {
        if (owners.get(c.device)===c) c.device.gatt.disconnect();
        return;
      }
      c.gattAt=Date.now();
      stage("gatt_connected");
      c.onDisconnect = () => {
        if (!stillHere()) return;
        record("disconnect","gatt_disconnected");
        lost(c,"Bluetooth が切断されました");
      };
      c.device.addEventListener("gattserverdisconnected", c.onDisconnect);
      // 再登録直後、Windows 側のサービス検索が応答しない場合も手動でやり直せるようにする。
      status("車体の通信を準備中…");
      let discoveryTimer;
      const service = await Promise.race([
        gatt.getPrimaryService(piecarUUID(1)),
        new Promise((resolve,reject) => {
          c.cancelDiscovery = () => resolve(null);
          discoveryTimer = setTimeout(() => reject(new DOMException(
            "車体の通信準備が時間切れです。もう一度接続してください。", "TimeoutError")), serviceTimeoutMs);
        }),
      ]).finally(() => {
        clearTimeout(discoveryTimer);
        c.cancelDiscovery = null;
      });
      if (!stillHere()) return;
      c.service = service;
      earlyDrops=0;
      stage("service_found");
      c.rx = await service.getCharacteristic(piecarUUID(2));
      c.tx = await service.getCharacteristic(piecarUUID(3));
      if (!stillHere()) return;
      stage("characteristics_found");
      if (cameraTab) {
        try {
          const pictures = await gatt.getPrimaryService(photoUUID(1));
          c.camera = {
            control: await pictures.getCharacteristic(photoUUID(3)),
            meta: await pictures.getCharacteristic(photoUUID(4)),
            data: await pictures.getCharacteristic(photoUUID(2)),
          };
          try { c.camera.pan = await pictures.getCharacteristic(photoUUID(5)); }
          catch { /* 固定カメラには左右操作用の特性がない。 */ }
        } catch (error) {
          c.camera = null; // This Pi may have been started without --camera.
          if (stillHere()) record("camera","service_missing "+errorKind(error));
        }
        if (stillHere() && c.camera) record("camera","service_found");
        if (stillHere()) photoStatus.textContent = !c.camera ? "車載カメラ無効" : paused ? "映像を停止中" : "カメラ待機中";
      }
      if (!stillHere()) return;
      function connected() {
        const restored = c.recovering;
        c.ready = true;
        c.recovering = false;
        recovery.connected();
        stage("ready");
        record("protocol", "V4");
        show("pairResult","この PC から Pi に接続できました");
        if (paused) show("pc-status","映像を停止中");
        if (dual?.camera?.()===false) show("photo-status","車載カメラ オフ");
        pcCheck?.classList.remove("warn");
        pcCheck?.classList.add("ready");
        c.lastRx = Date.now();
        c.connectedLabel = c.sd ? `接続済み · ${c.sd}` : "接続済み · 押して操縦";
        status(c.connectedLabel);
        if (dual) {
          c.firstHeartbeat=true;
          settleGatt(c);
        }
        idle();
        if (restored) dual.reconnected?.();
        if (!c.photo) { schedulePhoto(); void syncExternal(); }
      }
      function negotiate() {
        if (!stillHere() || !c.switching || c.busy) return;
        if (!c.versionSent) {
          c.versionSent=true;
          void write(c,"V4#");
        } else if (c.wheelStart && !c.wheelSent) {
          c.wheelSent=true;
          record("write",c.wheelStart==="WHEEL,ON#" ? "wheel_on" : "wheel_off");
          void write(c,c.wheelStart);
        } else if (c.startMic && !c.micSent) {
          c.micSent=true;
          void write(c,"MIC,ON#");
        }
      }
      c.negotiate = negotiate;
      function startMic() {
        if(c.hasMic && dual?.microphone?.()) {
          c.startMic=true;
          negotiate();
        } else {
          c.switching=0;
          connected();
        }
      }
      c.onFrame = event => {
        if (!stillHere()) return;
        const v = event.target.value;
        if (v.byteLength === 17 && v.getUint8?.(0) === 0xf2) {
          if (!dual || c.ready || c.switching || c.challenge) return;
          c.challenge=true;
          record("notify","challenge");
          const challenge=new Uint8Array(v.buffer,v.byteOffset+1,16).slice();
          status("登録を照合中…");
          void dual.proof(challenge).then(bytes=>{
            if (!stillHere() || c.ready || c.switching) return;
            c.proof=Uint8Array.of(0xf3,...bytes);
            settleGatt(c);
          }).catch(()=>{
            if (stillHere()) {
              record("error","proof_failed");
              close("車体への PC 登録を確認してください。新しい SD は「SD書き込み」、設定済みの SD は「使い方」の「2 台目の PC」を参照してください。");
            }
          });
          return;
        }
        if (v.byteLength && v.getUint8?.(0) === 255) {
          void c.live?.receiver?.accept(v);
          return;
        }
        const input = new TextDecoder().decode(event.target.value);
        if (dual && input==="LOG#" && !c.ready) { c.features=true; return; }
        if (dual && input==="MIC#" && !c.ready && !c.switching) { c.hasMic=true; return; }
        if(dual && /^WHEEL,(ON|OFF|NG)#$/.test(input)) {
          if(c.switching && c.wheelStart && c.wheelSent) {
            if(input!==c.wheelStart) {
              record("error","wheel_rejected");
              return close("車体の車輪設定を確認できませんでした");
            }
            record("write","wheel_confirmed");
            c.wheels=input==="WHEEL,ON#";
            c.wheelStart=null;
            startMic();
          } else if(c.ready) c.wheelReply?.(input);
          return;
        }
        if (dual && c.hasMic && /^MIC,(ON|OFF|NG)#$/.test(input)) {
          if (c.switching && c.micSent) {
            c.switching=0;
            connected(); // マイクを使えなくても操縦は可能。
          } else if (c.ready) c.micReply?.(input);
          return;
        }
        if (dual && c.resetReply && (input==="INIT,OK#" || input==="INIT,NG#")) {
          c.resetReply(input==="INIT,OK#");
          return;
        }
        const frame = parseFrame(input);
        if (dual && c.ready && frame?.type==="speaker-test" && !c.ending) {
          if(frame.state!=="START") c.speakerReply?.(frame.state==="DONE");
          return;
        }
        if (dual && c.ready && frame?.type==="echo" && !c.ending) {
          if(frame.state!=="NG") {
            c.echoState=frame.state;
            dual.echoState?.(frame.state);
          }
          c.echoReply?.(frame.state);
          return;
        }
        if (c.ending) {
          if (frame?.type === "poweroff") close("Pi が終了処理を開始しました");
          else if (frame?.type === "status") close("Pi を終了できませんでした。再接続してください");
          return;
        }
        if (frame?.type === "camera-independent") {
          c.cameraIndependent = true;
        } else if (frame?.type === "live-capable") {
          c.canLive = !!c.camera;
        } else if (frame?.type === "live-error") {
          if (c.live) failLive(c);
        } else if (frame?.type === "sd-capable") {
          c.sd = frame.mode;
          record("protocol",input.slice(0,-1));
        } else if (frame?.type === "capability") {
          if (!c.ready && !c.switching) (c.capabilities??=new Set()).add(frame.code);
        } else if (frame?.type === "hello") {
          if (c.ready || c.switching) return;
          record("notify","PC1");
          if (!vehicleBT.capabilities.every(code=>c.capabilities?.has(code)) ||
              (c.camera && !c.cameraIndependent) || (c.canLive && !globalThis.crypto?.subtle)) {
            record("error","protocol_mismatch");
            close("Pi 側の通信仕様が一致しません。車体を最新版に更新してください。");
            return;
          }
          c.switching = Date.now();
          c.versionSent = false;
          queueMicrotask(negotiate);
        } else if (frame?.type === "standard-ready" && c.switching && c.versionSent) {
          if(c.standard) return;
          c.standard=true;
          if(dual?.wheels) {
            record("connect","version_ok");
            // 実車から選択値が返るまで操縦もカメラも開始しない。
            c.wheelStart=vehicleBT.btWheels(dual.wheels());
            negotiate();
          } else startMic();
        } else if (frame?.type === "sample") {
          c.lastRx = Date.now();
          // 操縦中も車体側で左右比を維持しながら減速する。
          const angleChanged=frame.sonar && (c.point || c.sonar?.角度!==frame.sonar.角度 ||
            c.sonar?.角度変更中!==frame.sonar.角度変更中 || c.sonar?.操縦連動!==frame.sonar.操縦連動);
          if(frame.sonar) {
            c.sonar=frame.sonar;
            if(c.point && (frame.sonar.角度変更中 || frame.sonar.角度===c.point.角度 ||
               Date.now()-c.point.at>1200)) c.point=null;
          }
          const close=!!frame.sonar?.近接 || Number(frame.distance)>0 && Number(frame.distance)<=vehicleBT.crawlDistanceCm;
          const lineWarning=frame.lines.includes("1") || frame.lines.includes("-");
          const changed=c.missing!==(frame.distance==="--") || c.lineWarning!==lineWarning || c.close!==close;
          c.close=close;
          c.missing=frame.distance==="--";
          c.lineWarning=lineWarning;
          c.slow=c.missing || c.lineWarning || c.close;
          c.reduced=driving() && (c.reduced || c.slow);
          if (!c.sampled || changed) {
            c.sampled = true;
            record("sensors",`cm=${frame.distance} lines=${frame.lines}`);
            redraw();
          } else if (angleChanged) redraw();
          sensors(c.point || frame.distance === "--" ? "未取得" : `${frame.distance} cm`, frame.lines);
        } else if (frame?.type === "status") {
          // 車体は PC 登録の拒否と部品の起動失敗にも XE を返す。操縦前は命令エラーと区別する。
          if (dual && !c.ready && (frame.code==="XE" || frame.code==="XB")) {
            if (frame.code==="XB") {
              record("error","control_busy");
              return close("車体を使用中です。ほかの接続を終了してから再接続してください");
            }
            if (c.switching || c.features || c.hasMic) {
              record("error","prepare_failed");
              return close("BT の制御準備に失敗しました。車体の起動ログを確認してください");
            }
            record("error","registration_or_prepare_failed");
            return close("PC の登録照合または車体の準備に失敗しました。SD の初回設定か追加登録をした PC で接続してください");
          }
          if (frame.expired) {
            lost(c,frame.label);
          } else {
            if (driving()) stop();
            if(c.point) { c.point=null; redraw(); }
            status(frame.label);
          }
        }
      };
      c.tx.addEventListener("characteristicvaluechanged", c.onFrame);
      await c.tx.startNotifications();
      if (!stillHere()) return;
      clearTimeout(c.preparing);
      stage("notifications_enabled");
      const started = Date.now();
      c.timer = setInterval(() => {
        if (c!==connection || c.ending) return;
        if (c.switching) {
          if (Date.now()-c.switching > (dual ? 4000 : 1000)) {
            if(c.wheelStart) {
              record("error","wheel_timeout");
              return close("車輪設定の応答がありません。Wi-Fi Direct で車体を更新してください");
            }
            record("error","V4_timeout");
            close("操縦機能の接続確認ができませんでした");
          }
          else negotiate();
          return;
        }
        if (Date.now() - (c.lastRx || started) > (c.ready ? 1400 : dual ? 18000 : 4500)) {
          if (dual && !c.ready && c.challenge) {
            record("error","registration_timeout");
            return close("BT の登録照合・車体準備の応答がありません。SD の PC 登録と車体の起動状態を確認してください");
          }
          record("error",c.ready ? "heartbeat_timeout" : c.helloSent ? "hello_no_reply" : c.writeError ? "hello_rejected" : "write_timeout");
          if (dual && c.ready) return lost(c,"BT の応答が途絶えました");
          close(c.ready ? "応答が途絶えました" : dual ? "車体の BT 待機・認証を確認してください" : c.helloSent ? "Pi から応答なし。「PC環境」でログを保存できます" :
            pairing === "unpaired" ? "Windows で未登録。「PC環境」から機器を追加してください" :
            c.writeError ? "Pi への書き込み失敗。「PC環境」で登録を確認してください" : "Pi への書き込みが時間切れです");
          void inspectAdapter();
          return;
        }
        if (dual && !c.ready) {
          // 照合開始後は 1 回の応答で車体の起動を待つ。登録要求を重ねて送らない。
          if (c.challenge || Date.now()<c.nextHello) return;
          c.nextHello=Date.now()+300;
        }
        // ログ取得中は各 ATT 操作の間に step が通信確認を送る。
        // 前の PING が 150 ms を超えても、次の PING だけで回線を占有しない。
        if (dual && c.ready && (c.busy || c.motionWaiting || c.audioWaiting || c.logAbort)) {
          c.pingDue=true;
          return;
        }
        void write(c, c.ready ? "PING#" : "?#");
      }, dual ? 150 : 300); // 統合版の syncMs は 150、通信期限は 750 ms。
      c.nextHello=Date.now()+300;
      void write(c, "?#");
    } catch (e) {
      if (!stillHere()) return;
      record("error",c.stage+" "+errorKind(e));
      if (dual && c.wasPaired && c.device?.id && networkError(e)) return lost(c,"BT 接続失敗");
      if (c.stage === "device_selected" && c.wasPaired && e.name === "NetworkError" && (dual || openSettings)) {
        if (dual) return close("BT 接続失敗。SD 再作成後は Windows の BT 登録を確認してください");
        return close("接続失敗。「PC環境」で登録を確認してください",
          "車体の電源と距離を確認してください。SDを書き直した後は、Windowsで対象の AiDiy PieCar BT の古い登録を削除して再登録します。" + addDeviceHelp);
      }
      if (c.stage === "gatt_connected" && e.name === "TimeoutError") return close(e.message);
      close(e.name === "NotFoundError" ? (c.device ? "PieCar の通信サービスが見つかりません" : "機器の選択を終了しました") : `接続できませんでした：${e.message}`);
    }
  }
  // ペアリングの名前照合が失敗しても、いつもの接続ボタンで機器を選べる。
  if (!dual) connect.addEventListener("click", connectDevice);

  function command(dir) {
    const c = connection;
    if (!c?.ready || !driveReady(c) || !manualAvailable()) return false;
    if (!drive.start(dir)) return false;
    if (!panel) {
      if (get("activity")) get("activity").textContent=directionLabel[dir];
      for (const b of buttons) b.classList?.toggle("pressed",directionOf(b)===dir);
    }
    redraw();
    return true;
  }
  for (const button of buttons) {
    if (directionOf(button) === "0") {
      if (!dual) button.addEventListener("click",stop);
    } else held.pointer(button,directionOf(button));
  }
  for (const button of speedButtons) button.addEventListener("click", () => {
    if (!active()) return;
    if (driving()) stop();
    speed = button.dataset.speed;
    redraw();
  });
  events?.addEventListener("keydown", event => {
    if (get("select")?.open || powerDialog?.open || event.isComposing || event.defaultPrevented) return;
    const editable = event.target?.closest?.("input,textarea,select,[contenteditable]");
    if (event.code === "Escape" || (event.code === "Space" && !editable &&
        !event.target?.closest?.("button:not([data-dir]),a"))) {
      if (connection?.recovering && !event.repeat) {
        event.preventDefault();
        return close("再接続を中止しました");
      }
      if (!connection?.ready) return;
      event.preventDefault();
      if (!event.repeat) stop();
      return;
    }
    if (editable || event.ctrlKey || event.altKey || event.metaKey || !connection?.ready || !manualAvailable()) return;
    if (!Object.hasOwn(driveKeys,event.code)) return;
    event.preventDefault();
    if (!event.repeat) held.press("key:"+event.code,driveKeys[event.code]);
  });
  for (const button of panButtons) button.addEventListener("click", async () => {
    const c = connection;
    if (!canPan(c) || c.panning || driving()) return;
    c.panning=true;
    redraw();
    try {
      c.photo?.abort();
      const deadline=Date.now()+1250;
      while (c===connection && c.photo && !driving()) {
        if (Date.now()>deadline) throw Error("撮影の終了待ち");
        await pause(15);
      }
      await cameraGatt(c,null,()=>{
        if (!canPan(c) || driving()) return;
        return c.camera.pan.writeValueWithResponse(new TextEncoder().encode(button.dataset.cameraPan));
      });
    } catch {
      if (c===connection) photoStatus.textContent="カメラの向きを変えられませんでした";
    } finally {
      c.panning=false;
      if (c===connection && !c.live) schedulePhoto();
      redraw();
    }
  });
  if (!dual) events?.addEventListener("blur", () => {
    redraw();
    stop();
  });
  function canAcquire(c) {
    return cameraSelected() && !doc.hidden && c?.ready && !c.resetting && !c.readingLog && c.camera && !c.photo && !c.live &&
      !c.cameraHeld && !(c.liveFailures >= 2) && (!driving() || c.canLive);
  }

  function schedulePhoto(delay = 0) {
    clearTimeout(nextFrame);
    if (canAcquire(connection)) {
      nextFrame = setTimeout(connection.canLive ? startLive : takePhoto, delay);
    }
  }

  function endLive(c) {
    if (!c?.live) return;
    const live = c.live;
    clearTimeout(live.timer);
    c.live = null;
    if (live.requested) {
      c.endLive = true;
      settleGatt(c);
    }
    clearPhoto();
    redraw();
  }

  function failLive(c) {
    if (connection !== c || !c.live) return;
    record("camera","live_failed");
    endLive(c);
    c.liveFailures=(c.liveFailures||0)+1;
    if (c.liveFailures>=2) {
      if (pauseVideo) {
        paused=true;
        pauseVideo.textContent="映像を再開";
        photoStatus.textContent="連続映像の取得失敗";
      } else {
        // 統合リモコンに一時停止ボタンはない。操縦や外部カメラに影響させない。
        photoStatus.textContent="映像取得失敗・車載カメラで再試行";
      }
      redraw();
      return;
    }
    photoStatus.textContent = "映像の再接続を待っています";
    schedulePhoto(retryMs);
  }

  async function startLive() {
    const c = connection;
    if (!canAcquire(c)) return;
    if (c.busy || c.endLive || c.pendingStop || c.motionWaiting) { schedulePhoto(35); return; }
    const live = c.live = {start:performance.now(), count:0, color:!!color?.checked};
    const active = () => c === connection && c.live === live && cameraSelected() && !doc.hidden;
    photoStatus.textContent = "Bluetooth 映像を開始中…";
    redraw();
    live.timer = setTimeout(() => failLive(c), 8500);
    try {
      live.receiver = await liveReceiver(async (image,number,at) => {
        if (!active()) return;
        const url = URL.createObjectURL(new Blob([image], {type:"image/jpeg"}));
        let retained = false;
        try {
          const decoded = new Image();
          decoded.src = url;
          await decoded.decode();
          const now = performance.now(), age = now-at;
          if (!active() || age >= 1100 || number <= (live.number || 0)) return;
          const firstDisplay=!photoUrl || photoFrozen;
          displayPhoto(url);
          retained = true;
          live.number = number;
          c.liveFailures=0;
          const interval = Math.round(now-(live.last || live.start));
          live.last = now;
          if (live.count++ % 20 === 0) record("camera",
            `live bytes=${image.length} receive_ms=${Math.round(age)} interval_ms=${interval}`);
          photoStatus.textContent = `BT · ${live.color ? "カラー" : "白黒"} · ${decoded.naturalWidth}×${decoded.naturalHeight} · ${interval} ms`;
          clearTimeout(live.timer);
          live.timer = setTimeout(() => {
            if (!active()) return;
            live.number = 0;
            clearPhoto();
            record("camera","live_stale");
            photoStatus.textContent = "次の画像を待っています";
            redraw();
            live.timer = setTimeout(() => failLive(c), 6000);
          }, staleMs);
          if (firstDisplay) redraw();
        } finally {
          if (!retained) URL.revokeObjectURL(url);
        }
      }, () => { if (active()) record("camera","live_frame_invalid"); }, live.color);
      if (!active()) return;
      if (c.busy || c.pendingStop || c.motionWaiting) {
        clearTimeout(live.timer);
        c.live = null;
        schedulePhoto(35);
        return;
      }
      record("camera","live_start");
      live.requested = true;
      await write(c, live.receiver.request);
    } catch { if (active()) failLive(c); }
    finally { live.receiver?.request.fill(0); }
  }

  async function takePhoto() {
    const c = connection;
    if (!canAcquire(c)) return;
    if (c.panning) { schedulePhoto(frameGapMs); return; }
    c.photo = new AbortController();
    const signal = c.photo.signal;
    const active = () => c === connection && cameraSelected() && !signal.aborted;
    const timer = setTimeout(() => c.photo?.abort(), 185000);
    let delay = frameGapMs, stage = "capture";
    const cameraResult = result => {
      if (c.lastCameraResult !== result) record("camera",result);
      c.lastCameraResult = result;
    };
    redraw();
    try {
      photoStatus.textContent = "撮影中…";
      const image = await readPhoto(c.camera, {
        signal,
        gatt:(operation,cleanup) => cameraGatt(c,signal,operation,cleanup),
        wait:ms=>cameraWait(signal,ms),
        canRelease:()=>c===connection,
        progress(received,total) {
          stage="transfer";
          if (active()) photoStatus.textContent=`受信中：${Math.floor(100 * received / total)}%`;
        },
      });
      if (!active()) return;
      cameraResult("received");
      displayPhoto(URL.createObjectURL(new Blob([image], {type: "image/jpeg"})));
      photoStatus.textContent = "Bluetooth · カラーJPEG";
      expirePhoto(c);
    } catch (error) {
      if (active()) {
        cameraResult(stage+" "+errorKind(error));
        photoStatus.textContent = `撮影できませんでした：${error.message}`;
        delay = retryMs;
      }
    } finally {
      clearTimeout(timer);
      if (c === connection) {
        c.photo = null;
        if (c.motionWaiting) settleGatt(c);
        redraw();
        schedulePhoto(delay);
        void syncExternal();
      }
    }
  }

  for (const radio of [mono,color]) radio?.addEventListener("change", () => {
    const c=connection;
    if (!active() || !radio.checked || radio.disabled || !c?.ready || !c.canLive || !cameraSelected()) return;
    if (c.live?.color === !!color.checked) return;
    // 旧方式で受信・デコード中の画像は表示しない。BT の制御接続と速度は維持する。
    c.liveFailures=0;
    endLive(c);
    photoStatus.textContent="映像を切替中…";
    schedulePhoto();
  });

  function selectTab(tab) {
    if (!active()) return;
    if (tab === "camera" && !paused && connection?.liveFailures >= 2) {
      connection.liveFailures=0;
      if (selected === tab) schedulePhoto();
    }
    if (selected === tab) {
      if (tab === "pc") void syncExternal();
      return;
    }
    const previous = selected;
    selected = tab;
    for (const [name,button] of [["camera",cameraTab],["pc",pcTab]]) {
      if (!button) continue;
      button.setAttribute("aria-pressed", String(tab === name));
      get(`${name}-panel`).hidden = tab !== name;
    }
    for (const [id, belongsTo] of [
      ["photo-status","camera"], ["onboard-label","camera"], ["onboard-source","camera"],
      ["pc-status","pc"], ["pc-label","pc"], ["pc-device","pc"]
    ]) {
      const element = get(id);
      if (element) element.hidden = tab !== belongsTo;
    }
    if (previous === "camera") {
      endLive(connection);
      clearTimeout(nextFrame);
      connection?.photo?.abort();
      clearPhoto();
    }
    if (previous === "pc") closeExternal("外部カメラ待機中");
    if (paused || (tab==="camera" && dual?.camera?.()===false)) {
      endLive(connection);
      if (tab === "camera") photoStatus.textContent = "映像を停止中";
      else pcStatus.textContent = "映像を停止中";
    } else if (tab === "camera" && connection?.ready && connection.camera) {
      photoStatus.textContent = "画像待ち…";
      schedulePhoto();
    } else if (tab === "pc") {
      if (!connection) pcStatus.textContent = "Bluetooth未接続";
      void syncExternal();
    }
    redraw();
  }
  cameraTab?.addEventListener("click", () => selectTab("camera"));
  pauseVideo?.addEventListener("click", () => {
    paused = !paused;
    pauseVideo.textContent = paused ? "映像を再開" : "映像を停止";
    if (paused) {
      endLive(connection);
      clearTimeout(nextFrame);
      connection?.photo?.abort();
      clearPhoto();
      closeExternal("映像を停止中");
      photoStatus.textContent = "映像を停止中";
    } else {
      const c = connection;
      if (c) c.liveFailures=0;
      photoStatus.textContent = !c ? "Bluetooth未接続" : c.camera
        ? "画像待ち…" : "車載カメラ無効";
      if (pcStatus) pcStatus.textContent = c ? "外部カメラ待機中" : "Bluetooth未接続";
      schedulePhoto();
      void syncExternal();
    }
    redraw();
  });
  pcTab?.addEventListener("click", () => selectTab("pc"));
  pcDevice?.addEventListener("change", () => {
    if (!active()) return;
    closeExternal("外部カメラ待機中");
    void syncExternal();
  });
  disconnect.addEventListener("click", () => close());
  pcCheck?.addEventListener("click", () => {
    stop();
    pcReport.showModal();
    if (!connection) void inspectAdapter();
  });
  get("pcStop")?.addEventListener("click", stop);
  get("pcClose")?.addEventListener("click", () => pcReport.close());
  get("pcRetry")?.addEventListener("click", inspectAdapter);
  if (openSettings && get("btSettings")) {
    get("btSettings").hidden = false;
    get("btSettings").addEventListener("click", showSettings);
  }
  events?.addEventListener("focus", () => {
    if (!settingsOpened && !needsPairing()) return;
    settingsOpened = false;
    return inspectAdapter();
  });
  get("saveLog")?.addEventListener("click", async () => {
    show("logResult","保存先を選んでください。");
    try {
      const result = await saveLog();
      show("logResult",result === "saved" ? "診断ログを保存しました。" :
        result === "cancelled" ? "保存をキャンセルしました。" : "保存できません。保存先を確認してください。");
    } catch { show("logResult","保存できません。リモコンを開き直してください。"); }
  });
  readLog?.addEventListener("click", async () => {
    const c = connection;
    if (!pcReport.open || readLog.disabled || !c?.ready || driving() || c.photo || c.ending) return;
    c.readingLog = true;
    redraw();
    show("logResult","Pi の起動結果を読み取り中…");
    try {
      // 停止指示を優先し、GATT が空いてから読む。長引いた場合も通常の通信監視を維持。
      for (let n=0; n<25 && c.busy && c===connection; n++) await pause(20);
      if (c !== connection) return;
      if (c.busy || c.photo || driving()) throw new Error("Busy");
      c.busy = true;
      let data;
      try {
        const characteristic = await c.service.getCharacteristic(piecarUUID(4));
        if (c !== connection) return;
        data = await characteristic.readValue();
      } finally {
        c.busy = false;
        settleGatt(c);
      }
      if (c !== connection) return;
      const boot = describeBoot(new TextDecoder().decode(data));
      for (const row of boot.rows) record("pi",row);
      show("bootResult",boot.label);
      show("logResult","Pi の起動結果を取得しました。「ログを保存」で PC の記録と一緒に保存できます。");
    } catch (error) {
      if (c === connection) {
        record("error","read_log "+errorKind(error));
        show("logResult",error.name === "NotFoundError" ? "Pi のログを取得できません。接続を切り、SD カードのプログラムを確認してください。" :
          "取得できません。映像を停止して再試行するか、カードの PIECAR.LOG を確認してください。");
      }
    } finally {
      c.readingLog = false;
      if (!connection) show("logResult","Pi との接続が切れました。");
      redraw();
    }
  });
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden && connection) close("画面を離れたため切断しました");
  });
  if (!bluetooth) {
    status("Bluetooth 利用不可");
    connect.title = "OS の Bluetooth 設定を確認してください。";
  } else if (checkBluetooth) {
    void inspectAdapter();
    bluetooth.addEventListener?.("availabilitychanged", inspectAdapter);
  }
  redraw();
  function stop() {
    held.clear();
    const moving = !!drive.active;
    drive.cancel();
    if (moving) idle();
    const c = connection;
    if (!c?.ready) return;
    c.motionWaiting=false;
    c.reduced=false;
    c.point=null;
    if (c.busy) c.pendingStop = true;
    else void write(c,"STOP#");
  }
  function available(c) {
    return dual && active() && c===connection && c?.ready && c.features && !driving() &&
      !c.readingLog && !c.resetting && !c.point && !c.sonar?.角度変更中 && !c.ending;
  }
  function cancelLogs() {
    connection?.logAbort?.abort();
  }
  function finishLogTransfer(c,result) {
    const transfer=c.logTransfer;
    if(!transfer) return;
    c.logTransfer=null;
    const gap=Math.min(99999,Math.max(transfer.gap,Date.now()-(c.lastPing??Date.now())));
    record("btlogs",[result,transfer.step,transfer.page,gap].join("/"));
  }
  async function getLogs() {
    const c=connection;
    if (!available(c)) throw Error("BT ログを取得できません。");
    c.readingLog=true;
    const {signal}=c.logAbort=new AbortController();
    const transfer=c.logTransfer={step:"service",page:0,gap:0};
    try {
      // ログと映像通知が同じ BLE 回線を占有しないようにする。手動の映像停止は維持する。
      clearTimeout(nextFrame);
      c.photo?.abort();
      endLive(c);
      if (c.camera && cameraSelected()) photoStatus.textContent="ログ取得中・映像一時停止";
      redraw();
      // ATT の処理中は定期確認を送れない。ページ選択と読み出しの間にも停止・通信確認を通す。
      const step=async operation=>{
        const data=await cameraGatt(c,signal,operation);
        // 遅れて届いたセンサー通知で送信時刻は更新しない。タイマーより先に ATT が完了しても
        // 次の長い読み取りを始める前に、期限に達した通信確認を一度だけ通す。
        const now=Date.now();
        if (c===connection && !c.pendingStop && !c.ending &&
            (c.pingDue || now-c.lastPing>=150 || now-c.lastRx>165)) {
          transfer.step="ping";
          await write(c,"PING#");
        }
        signal.throwIfAborted();
        if (c!==connection) throw Error("BT 切断");
        return data;
      };
      const logs=typeof module==="undefined" ? RoboLogs : require("../../protocol/robo_logs.js");
      const service=await step(()=>c.service.getCharacteristic(piecarUUID(4))).catch(error=>{
        if (error.name==="NotFoundError") throw logs.unsupported();
        throw error;
      });
      c.logTicket=(c.logTicket||0)%99+1;
      const rows=await logs.gatt({
        writeValueWithResponse(bytes) {
          transfer.step="select";
          return service.writeValueWithResponse(bytes);
        },
        readValue() {
          transfer.step="read";
          return service.readValue();
        }
      },operation=>{
        if (c!==connection || !c.ready || driving()) throw Error("BT 切断");
        return step(operation);
      },page=>{
        transfer.page=page;
        return new TextEncoder().encode(logs.request(c.logTicket,page));
      });
      finishLogTransfer(c,"complete");
      return rows;
    } finally {
      finishLogTransfer(c,signal.aborted ? "cancelled" : "interrupted");
      c.readingLog=false;
      c.logAbort=null;
      if(c===connection) { settleGatt(c); redraw(); schedulePhoto(); }
    }
  }
  async function initialize() {
    const c=connection;
    if(!available(c) || c.resetFailed) return;
    c.resetting=true;
    status("機器を初期化中…");
    clearTimeout(nextFrame);
    c.photo?.abort();
    endLive(c);
    clearPhoto();
    redraw();
    let timer;
    try {
      const answer=new Promise(resolve=>{
        c.resetReply=resolve;
        timer=setTimeout(()=>resolve(false),2500);
      });
      await cameraGatt(c,null,()=>c.rx.writeValueWithResponse(controlBytes("INIT#")));
      const confirmed=await answer;
      if(c!==connection) return;
      if(!confirmed) throw Error("未確認");
      c.sampled=false;
      speed="1";
      c.reduced=false;
      status("車体リセット完了");
    } catch {
      if(c!==connection) return;
      c.resetFailed=true;
      status("初期化を確認できません。再接続してください");
    } finally {
      clearTimeout(timer);
      c.resetReply=null;
      c.resetting=false;
      if(c===connection) { redraw(); schedulePhoto(); }
    }
  }
  function setCamera(enabled) {
    const c=connection;
    if(!dual || !active() || !c?.ready || c.ending || c.resetting || c.readingLog) return false;
    if(driving()) stop();
    if(enabled) {
      c.liveFailures=0;
      photoStatus.textContent=c.camera ? "画像待ち…" : "車載カメラ無効";
      schedulePhoto();
    } else {
      clearTimeout(nextFrame);
      c.photo?.abort();
      endLive(c);
      clearPhoto();
      photoStatus.textContent="車載カメラ オフ";
    }
    redraw();
    return true;
  }
  async function testSpeaker() {
    const c=connection;
    const idle=()=>available(c) && !c.resetFailed && !c.pendingStop && !c.motionWaiting &&
      !c.speakerReply && !c.echoReply && (!c.echoState || c.echoState==="OFF");
    for(let i=0;i<25 && idle() && c.busy;i++) await pause(10);
    if(!idle() || c.busy) return false;
    let timer;
    const result=new Promise(resolve=>{
      c.speakerReply=ok=>resolve(ok && c===connection);
      timer=setTimeout(()=>resolve(false),11000);
    });
    try {
      void write(c,"SPK,1233:1719,30#");
      return await result;
    } finally {
      clearTimeout(timer);
      c.speakerReply=null;
    }
  }
  async function setOption(kind,enabled) {
    const c=connection;
    if(!dual || !active() || !c?.ready || c.audioWaiting || c.micReply || c.echoReply || c.wheelReply ||
       typeof enabled!=="boolean") return false;
    const mic=kind==="MIC", wheel=kind==="WHEEL", key=wheel ? "wheelReply" : mic ? "micReply" : "echoReply";
    if(mic && !c.hasMic) return true;
    if(!wheel && !mic && !c.echoState) return false;
    if(mic && driving()) stop();
    const command=wheel ? vehicleBT.btWheels(enabled) : kind+(enabled ? ",ON#" : ",OFF#");
    const report=state=>record(wheel ? "write" : "audio",kind.toLowerCase()+"_"+state);
    // 150 ms より遅い PING が連続しても、次の空きに設定を一件だけ送る。
    // 停止と押下中の操縦が優先。応答待ちには ATT の送信枠を使わない。
    let timer,result,step="busy";
    c.audioWaiting=true;
    try {
      await cameraGatt(c,null,()=>{
        c.audioWaiting=false;
        step="cancelled";
        if(!c.ready || c.ending || c.resetting || c.readingLog || (!wheel && driving()) ||
           (enabled && !manualAvailable())) throw Error();
        result=new Promise(resolve=>{
          c[key]=reply=>{
            if(!reply || c!==connection) return resolve("cancelled");
            if(reply==="NG" || reply==="MIC,NG#" || reply==="WHEEL,NG#") return resolve("rejected");
            if(mic || wheel ? reply===command : (reply!=="OFF")===enabled) resolve("confirmed");
          };
          timer=setTimeout(()=>resolve("timeout"),2500);
        });
        step="write_failed";
        report(enabled ? "on" : "off");
        return c.rx.writeValueWithResponse(controlBytes(command));
      });
      const status=await result;
      if(c!==connection) return false;
      report(status);
      if(wheel && status==="confirmed") c.wheels=enabled;
      return status==="confirmed";
    } catch {
      if(c===connection) report(step);
      return false;
    } finally {
      clearTimeout(timer);
      c[key]=null;
      c.audioWaiting=false;
      settleGatt(c);
    }
  }
  const setMicrophone=enabled=>setOption("MIC",enabled);
  const setEcho=enabled=>setOption("ECHO",enabled);
  const setWheels=enabled=>setOption("WHEEL",enabled);
  return {connect:preset=>connectDevice(null,preset),close,stop,redraw,report:status,getLogs,cancelLogs,initialize,setEcho,setMicrophone,setWheels,setCamera,testSpeaker};
}

function setupProductPreview(photo, illustration) {
  const update = () => {
    const available = photo.complete && photo.naturalWidth > 0;
    photo.hidden = !available;
    illustration.hidden = available;
  };
  photo.addEventListener("load", update);
  photo.addEventListener("error", update);
  update();
}

return {parseFrame, setupPage, readPhoto, checksum32, liveReceiver, controlBytes, setupProductPreview, describeBoot, errorKind};
})();
if (typeof module !== "undefined") module.exports = PieCarBluetooth;
