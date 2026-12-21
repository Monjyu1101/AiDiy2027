"use strict";

const piecarUUID = n => `6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`;
const piecarName = "AiDiy PieCar";
const stepFactory = typeof module === "undefined" ? createPieCarSteps : require("./steps.js").createPieCarSteps;
const directionLabel = {A:"前進",B:"後退",C:"左折",D:"右折",E:"左回転",F:"右回転"};
const standardDirection = {PF1:"A",PB1:"B",PT1:"C",PU1:"D",PL1:"E",PR1:"F"};
const driveKeys = {
  ArrowUp: "PF1#", ArrowDown: "PB1#", ArrowLeft: "PT1#", ArrowRight: "PU1#",
  KeyW: "PF1#", KeyS: "PB1#", KeyA: "PT1#", KeyD: "PU1#", KeyQ: "PL1#", KeyE: "PR1#",
};
const stopLabels = {
  XL: "停止：黒い停止線", XO: "停止：前方2cm以下", XT: "停止：操作時間終了",
  XB: "走行中・休止中のため操作を見送りました", XC: "停止：接続確認切れ", XE: "停止：不明なコマンド",
};

function parseFrame(frame) {
  if (frame === "PC1#") return {type: "hello"};
  if (frame === "C2#") return {type: "turns"};
  if (frame === "C3#") return {type: "standard-capable"};
  if (frame === "V3#") return {type: "standard-ready"};
  if (frame === "OK#") return {type: "ok"};
  const sample = /^S(--|\d+\.\d{2}),([01-]{5})#$/.exec(frame);
  if (sample) return {type: "sample", distance: sample[1], lines: sample[2]};
  const stop = /^(X[LOTBCE])#$/.exec(frame);
  if (stop) return {type: "status", label: stopLabels[stop[1]], code: stop[1], expired: stop[1] === "XC"};
  return null;
}

const photoUUID = n => `d859100${n}-ec99-40ec-bd32-6940b3d6dbb6`;
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function checksum32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function readPhoto(camera, {signal, progress = () => {}, wait = pause, canRelease = () => !signal?.aborted} = {}) {
  const check = () => signal?.throwIfAborted();
  try {
    check();
    await camera.control.writeValueWithResponse(Uint8Array.of(1)); // only one exposure request
    const start = Date.now();
    let meta;
    for (let attempt = 0; attempt < 40 && Date.now() - start < 8500; attempt++) {
      check();
      meta = await camera.meta.readValue();
      if (meta.byteLength !== 16 || meta.getUint8(0) !== 2) throw new Error("カメラの通信仕様が一致しません");
      if (meta.getUint8(1) === 2) break;
      if (meta.getUint8(1) !== 1) throw new Error("カメラから画像を取得できません");
      await wait(200);
    }
    if (!meta || meta.getUint8(1) !== 2) throw new Error("カメラの応答がありません");
    const id = meta.getUint32(2, true), size = meta.getUint32(6, true);
    const expected = meta.getUint32(10, true);
    if (size < 4 || size > 96 * 1024 || !id) throw new Error("画像のサイズ情報が無効です");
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
      await camera.control.writeValueWithResponse(request);
      const page = await camera.data.readValue();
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
    if (canRelease()) await camera.control.writeValueWithResponse(Uint8Array.of(3)).catch(() => {});
  }
}

function setupPage(doc, bluetooth, {requestDevice = options => bluetooth.requestDevice(options), staleMs = 3500, frameGapMs = 300, retryMs = 1500, media = globalThis.navigator?.mediaDevices, events = doc.defaultView} = {}) {
  const get = id => doc.getElementById(id);
  const buttons = [...doc.querySelectorAll("[data-command]")];
  const settingButtons = selector => [...doc.querySelectorAll(selector)].filter(button =>
    selector === "[data-speed]" ? button.dataset?.speed : button.dataset?.count);
  const speedButtons = settingButtons("[data-speed]"), countButtons = settingButtons("[data-count]");
  let speed = "1", count = 1;
  const connect = get("connect"), disconnect = get("disconnect");
  const pauseVideo = get("pause-video"), cameraTab = get("camera-tab");
  const photoImage = get("photo-image"), photoStatus = get("photo-status"), placeholder = get("photo-placeholder");
  const panPanel = get("camera-pan");
  const panButtons = [...(panPanel?.querySelectorAll("button") ?? [])];
  const pcTab = get("pc-tab"), pcVideo = get("pc-image"), pcStatus = get("pc-status");
  const pcPlaceholder = get("pc-placeholder"), pcDevice = get("pc-device");
  let selected = "camera", paused = false, external = null;
  const cameraSelected = () => selected === "camera" && !paused;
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
  let photoUrl = null, staleTimer = null, nextFrame = null;
  function clearPhoto() {
    clearTimeout(staleTimer);
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = null;
    if (photoImage) {
      photoImage.removeAttribute("src");
      photoImage.hidden = true;
    }
    if (placeholder) placeholder.hidden = false;
    if (panPanel) panPanel.hidden = true;
  }
  let connection = null;
  const status = label => { get("status").textContent = label; };
  // Tiny:bit と同様、折り畳み中・別ウィンドウ・非表示では走行を受け付けない。
  const manualAvailable = () => paused && !doc.hidden && doc.hasFocus?.() !== false &&
    !doc.querySelector?.("main")?.inert && !get("select")?.open;
  const canChooseSettings = () => !connection?.ready || !!connection.standard;
  const steps = stepFactory({
    send(frame) {
      const c = connection;
      if (!c?.ready || !c.standard || !manualAvailable() || c.photo || c.busy || c.pendingStop) return false;
      void write(c,frame);
      return true;
    },
    state(plan) {
      const activity = get("activity");
      const dir = plan?.frame[1];
      const resting = plan?.phase === "rest";
      if (activity) activity.textContent = plan
        ? `${resting ? "休止" : directionLabel[dir]} ${plan.done}/${plan.count}`
        : connection?.ready ? "停止中" : "待機中";
      for (const button of buttons) button.classList?.toggle("pressed", !!dir && !resting && button.dataset.dir === dir);
      redraw();
    },
    halt(reason) {
      stop();
      status(reason);
    },
  });
  const canPan = c => c === connection && !!c?.camera?.pan && cameraSelected() && !!photoUrl &&
    !doc.hidden && doc.hasFocus?.() !== false && !doc.querySelector?.("main")?.inert && !get("select")?.open;
  const redraw = () => {
    if (panPanel) panPanel.hidden = !(connection?.camera?.pan && cameraSelected() && photoUrl);
    for (const button of panButtons) button.disabled = !!(connection?.panPending || connection?.panning);
    connect.disabled = !!connection || !bluetooth;
    disconnect.disabled = !connection;
    disconnect.textContent = connection && !connection.device ? "接続を中止" : "Bluetooth を切断";
    for (const button of [...speedButtons,...countButtons]) {
      const selectable = canChooseSettings();
      button.disabled = !selectable;
      const selected = button.dataset.speed ? button.dataset.speed === (selectable ? speed : "1")
        : Number(button.dataset.count) === (selectable ? count : 1);
      button.setAttribute("aria-pressed",String(selected));
    }
    for (const button of buttons) {
      const isTurn = button.dataset.turn !== undefined;
      button.disabled = !!connection?.photo || !paused || !connection?.ready || (isTurn && !connection.turns) || (steps.active && button.dataset.command !== "0#");
      if (isTurn) button.title = connection?.ready && !connection.turns ? "Pi側を更新すると左折・右折が使えます" : "";
    }
  };

  function close(label = "未接続") {
    const c = connection;
    connection = null;
    steps.cancel();
    clearTimeout(nextFrame);
    closeExternal("Bluetooth未接続");
    if (c) {
      c.cancelPicker?.();
      clearInterval(c.timer);
      c.photo?.abort();
      c.tx?.removeEventListener("characteristicvaluechanged", c.onFrame);
      c.device?.removeEventListener("gattserverdisconnected", c.onDisconnect);
      c.device?.gatt.disconnect();
    }
    get("range").textContent = "未取得";
    get("lines").textContent = "-----";
    clearPhoto();
    if (photoStatus) photoStatus.textContent = "Bluetooth未接続";
    status(label);
    redraw();
  }

  async function write(c, command) {
    if (!c.rx || c.busy || c !== connection) return;
    c.busy = true;
    try {
      await c.rx.writeValueWithResponse(new TextEncoder().encode(command));
    } catch (e) {
      if ((c.ready || c.switching) && c === connection) close(`通信を終了しました：${e.message}`);
    } finally {
      c.busy = false;
      if (c === connection && c.pendingStop) {
        c.pendingStop = false;
        void write(c, "0#");
      }
      if (c === connection && c.switching) c.negotiate?.();
    }
  }

  connect.addEventListener("click", async () => {
    if (connection || !bluetooth) return;
    const c = {ready: false};
    connection = c;
    status("接続中…");
    redraw();
    const stillHere = () => c === connection;
    try {
      const result = requestDevice({filters: [{name: piecarName}], optionalServices: [piecarUUID(1), photoUUID(1)]});
      c.cancelPicker = result.cancel;
      c.device = await result;
      c.cancelPicker = null;
      if (!stillHere()) return;
      redraw();
      const gatt = await c.device.gatt.connect();
      if (!stillHere()) {
        c.device.gatt.disconnect();
        return;
      }
      c.onDisconnect = () => { if (stillHere()) close("Bluetoothが切断されました"); };
      c.device.addEventListener("gattserverdisconnected", c.onDisconnect);
      const service = await gatt.getPrimaryService(piecarUUID(1));
      c.rx = await service.getCharacteristic(piecarUUID(2));
      c.tx = await service.getCharacteristic(piecarUUID(3));
      if (cameraTab) {
        try {
          const pictures = await gatt.getPrimaryService(photoUUID(1));
          c.camera = {
            control: await pictures.getCharacteristic(photoUUID(3)),
            meta: await pictures.getCharacteristic(photoUUID(4)),
            data: await pictures.getCharacteristic(photoUUID(2)),
          };
          try { c.camera.pan = await pictures.getCharacteristic(photoUUID(5)); }
          catch { /* Old software and fixed cameras can still show JPEGs. */ }
        } catch {
          c.camera = null; // This Pi may have been started without --camera.
        }
        if (stillHere() && !paused) photoStatus.textContent = c.camera ? "カメラ待機中" : "Pi側のカメラ機能が無効です";
      }
      if (!stillHere()) return;
      function connected() {
        c.ready = true;
        c.lastRx = Date.now();
        status(c.standard ? "接続済み · 速度・ステップ対応" : "接続済み · 旧Pi（低速・1ステップ）");
        steps.cancel(); // Refresh the connected, stationary state after negotiation.
        const delay = c.resumeDelay ?? 0;
        c.resumeDelay = undefined;
        if (!c.photo) { schedulePhoto(delay); void syncExternal(); }
      }
      function negotiate() {
        if (!stillHere() || !c.switching || c.v3Sent || c.busy) return;
        c.v3Sent = true;
        void write(c,"V3#");
      }
      c.negotiate = negotiate;
      c.onFrame = event => {
        if (!stillHere()) return;
        const frame = parseFrame(new TextDecoder().decode(event.target.value));
        if (frame?.type === "turns") {
          c.turns = true;
          redraw();
        } else if (frame?.type === "standard-capable") {
          if (!c.ready) c.canStandard = true;
        } else if (frame?.type === "hello") {
          if (c.ready || c.switching) return;
          if (c.canStandard) {
            c.switching = Date.now();
            c.v3Sent = false;
            queueMicrotask(negotiate);
          } else connected();
        } else if (frame?.type === "standard-ready" && c.switching && c.v3Sent) {
          c.switching = 0;
          c.standard = c.turns = true;
          connected();
        } else if (frame?.type === "ok") {
          steps.report("OK");
        } else if (frame?.type === "sample") {
          c.lastRx = Date.now();
          get("range").textContent = frame.distance === "--" ? "未取得" : `${frame.distance} cm`;
          get("lines").textContent = frame.lines;
        } else if (frame?.type === "status") {
          if (frame.expired) {
            // While receiving a picture, the driving lease is intentionally not renewed.
            if (!c.photo) close(frame.label);
          } else if (steps.active && frame.code === "XT") {
            steps.report("XT");
          } else {
            if (steps.active) stop();
            status(frame.label);
          }
        }
      };
      c.tx.addEventListener("characteristicvaluechanged", c.onFrame);
      await c.tx.startNotifications();
      if (!stillHere()) return;
      const started = Date.now();
      c.timer = setInterval(() => {
        if (c.photo) return; // GATT operations from the photo and controls must not overlap.
        if (c.switching) {
          if (Date.now()-c.switching > 1000) close("速度・ステップ設定の接続確認ができませんでした");
          else negotiate();
          return;
        }
        if (Date.now() - (c.lastRx || started) > (c.ready ? 1400 : 4500)) {
          close(c.ready ? "応答が途絶えました" : "応答なし：ペアリングとPi側の信頼設定を確認してください");
          return;
        }
        void write(c, c.ready ? "H#" : "?#");
      }, 300);
      void write(c, "?#");
    } catch (e) {
      if (stillHere()) close(e.name === "NotFoundError" ? "機器の選択を終了しました" : `接続できませんでした：${e.message}`);
    }
  });

  function command(frame) {
    const c = connection;
    if (frame === "0#") { stop(); return; }
    if (!c?.ready || c.photo || !manualAvailable()) return;
    if ((frame === "PT1#" || frame === "PU1#") && !c.turns) return;
    if (c.standard) steps.start(standardDirection[frame.slice(0,-1)],speed,count);
    else void write(c, frame);
  }
  for (const button of buttons) button.addEventListener("click", () => command(button.dataset.command));
  for (const button of [...speedButtons,...countButtons]) button.addEventListener("click", () => {
    if (!canChooseSettings()) return;
    if (steps.active) stop();
    if (button.dataset.speed) speed = button.dataset.speed;
    else count = Number(button.dataset.count);
    redraw();
  });
  events?.addEventListener("keydown", event => {
    if (get("select")?.open || event.isComposing || event.defaultPrevented) return;
    const editable = event.target?.closest?.("input,textarea,select,[contenteditable]");
    if (event.code === "Escape" || (event.code === "Space" && !editable &&
        !event.target?.closest?.("button:not([data-command]),a"))) {
      if (!connection?.ready) return;
      event.preventDefault();
      if (!event.repeat) stop();
      return;
    }
    if (editable || event.ctrlKey || event.altKey || event.metaKey || !connection?.ready || !manualAvailable()) return;
    if (!Object.hasOwn(driveKeys,event.code)) return;
    event.preventDefault();
    if (!event.repeat) command(driveKeys[event.code]);
  });
  for (const button of panButtons) button.addEventListener("click", () => {
    const c = connection;
    if (!canPan(c) || c.panPending || c.panning) return;
    c.panPending = button.dataset.cameraPan;
    redraw();
    if (!c.photo) schedulePhoto();
  });
  events?.addEventListener("blur", () => {
    if (connection) connection.panPending = null;
    redraw();
    stop();
  });
  function schedulePhoto(delay = 0) {
    clearTimeout(nextFrame);
    if (cameraSelected() && !doc.hidden && connection?.ready && connection.camera && !connection.photo) {
      nextFrame = setTimeout(takePhoto, delay);
    }
  }

  async function takePhoto() {
    const c = connection;
    if (!cameraSelected() || doc.hidden || !c?.ready || c.photo || !c.camera) return;
    c.photo = new AbortController();
    const signal = c.photo.signal;
    const active = () => c === connection && cameraSelected() && !signal.aborted;
    const timer = setTimeout(() => { if (c === connection) close("画像転送の時間を超えたため切断しました"); }, 185000);
    let delay = frameGapMs, panFailed = false;
    redraw();
    try {
      photoStatus.textContent = "撮影中…";
      const deadline = Date.now() + 1500;
      while (c.busy && Date.now() < deadline) {
        await pause(30);
        signal.throwIfAborted();
      }
      signal.throwIfAborted();
      if (c.busy) throw new Error("操作チャネルが使用中です");
      await c.rx.writeValueWithResponse(new TextEncoder().encode("0#"));
      if (c.panPending) {
        const direction = c.panPending;
        c.panPending = null;
        if (canPan(c) && !signal.aborted) {
          c.panning = true;
          redraw();
          try { await c.camera.pan.writeValueWithResponse(new TextEncoder().encode(direction)); }
          catch { panFailed = true; }
        }
      }
      signal.throwIfAborted();
      const image = await readPhoto(c.camera, {signal, canRelease: () => c === connection, progress(received, total) {
        if (active()) photoStatus.textContent = `受信中：${Math.floor(100 * received / total)}%`;
      }});
      if (!active()) return;
      clearPhoto();
      photoUrl = URL.createObjectURL(new Blob([image], {type: "image/jpeg"}));
      photoImage.src = photoUrl;
      photoImage.hidden = false;
      if (placeholder) placeholder.hidden = true;
      photoStatus.textContent = panFailed ? "カメラの向きを変えられませんでした" : "640×400 カラーJPEG";
      staleTimer = setTimeout(() => {
        if (connection === c) c.panPending = null;
        clearPhoto();
        redraw();
      }, staleMs);
    } catch (error) {
      if (active()) {
        photoStatus.textContent = `撮影できませんでした：${error.message}`;
        delay = retryMs;
      }
    } finally {
      clearTimeout(timer);
      if (c === connection) {
        c.ready = c.standard = false;
        c.resumeDelay = delay;
        c.lastRx = Date.now();
        // Keep the camera lock through the control handshake; only this frame schedules its successor.
        await write(c, "?#");
        c.photo = null;
        c.panning = false;
        if (c === connection) {
          redraw();
          schedulePhoto(delay);
          void syncExternal();
        }
      }
    }
  }

  function selectTab(tab) {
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
      if (connection) connection.panPending = null;
      clearTimeout(nextFrame);
      connection?.photo?.abort();
      clearPhoto();
    }
    if (previous === "pc") closeExternal("外部カメラ待機中");
    if (paused) {
      if (tab === "camera") photoStatus.textContent = "映像を停止中";
      else pcStatus.textContent = "映像を停止中";
    } else if (tab === "camera" && connection?.ready && connection.camera) {
      photoStatus.textContent = "画像待ち…";
      schedulePhoto();
    } else if (tab === "pc") {
      const c = connection;
      if (c?.ready && !c.photo) {
        if (c.busy) c.pendingStop = true;
        else void write(c,"0#");
      }
      if (!c) pcStatus.textContent = "Bluetooth未接続";
      void syncExternal();
    }
    redraw();
  }
  cameraTab?.addEventListener("click", () => selectTab("camera"));
  pauseVideo?.addEventListener("click", () => {
    paused = !paused;
    pauseVideo.textContent = paused ? "映像を再開" : "映像を停止";
    if (paused) {
      if (connection) connection.panPending = null;
      clearTimeout(nextFrame);
      connection?.photo?.abort();
      clearPhoto();
      closeExternal("映像を停止中");
      photoStatus.textContent = "映像を停止中";
    } else {
      stop();
      const c = connection;
      photoStatus.textContent = !c ? "Bluetooth未接続" : c.camera
        ? "画像待ち…" : "Pi側のカメラ機能が無効です";
      if (pcStatus) pcStatus.textContent = c ? "外部カメラ待機中" : "Bluetooth未接続";
      schedulePhoto();
      void syncExternal();
    }
    redraw();
  });
  pcTab?.addEventListener("click", () => selectTab("pc"));
  pcDevice?.addEventListener("change", () => {
    closeExternal("外部カメラ待機中");
    void syncExternal();
  });
  disconnect.addEventListener("click", () => close());
  doc.addEventListener("visibilitychange", () => {
    if (doc.hidden && connection) close("画面を離れたため切断しました");
  });
  if (!bluetooth) {
    status("Bluetooth 利用不可");
    connect.title = "OS の Bluetooth 設定を確認してください。";
  }
  redraw();
  function stop() {
    if (steps.active) steps.cancel();
    const c = connection;
    if (!c?.ready || c.photo) return; // Capture already owns GATT and has sent a stop.
    if (c.busy) c.pendingStop = true;
    else void write(c,"0#");
  }
  return {close,stop,report:status};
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

if (typeof module !== "undefined") module.exports = {parseFrame, setupPage, readPhoto, checksum32, setupProductPreview};
if (typeof document !== "undefined") {
  setupProductPreview(document.getElementById("product-photo"), document.getElementById("product-illustration"));
  const api = window.リモコン;
  const pick = setupRoboPicker(document,api);
  window.piecarPage = setupPage(document,navigator.bluetooth,{
    requestDevice: options => pick(navigator.bluetooth,options)
  });
  api.停止(() => window.piecarPage.stop());
  api.終了前(() => window.piecarPage.close());
  window.addEventListener("pagehide",()=>window.piecarPage.close());
  document.querySelectorAll("[data-window]").forEach(button =>
    button.onclick = () => { window.piecarPage.stop(); api.窓(button.dataset.window); });
}
