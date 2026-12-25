"use strict";

// 外部映像はPC内でのみ表示する。カメラを開けても、映像が届くまで走行を許可しない。
function createExternalCamera({video, device, status, hint, placeholder, changed, timeout,
    media = globalThis.navigator?.mediaDevices}) {
  let current;
  function fresh() {
    return current?.last != null && performance.now() - current.last < timeout &&
      current.track.readyState === "live" && !current.track.muted && video.readyState >= 2;
  }
  function waiting(message, detail) {
    status.textContent = message;
    hint.textContent = detail;
    placeholder.hidden = false;
    video.dataset.waiting = "";
    changed();
  }
  function release(stream) {
    for (const track of stream?.getTracks() ?? []) track.stop();
  }
  function close(message = "外部カメラ停止中", detail = "「外部カメラ」を押すと再開します") {
    const old = current;
    current = null;
    if (old) {
      clearTimeout(old.timer);
      if (old.frame != null) video.cancelVideoFrameCallback(old.frame);
      media.removeEventListener?.("devicechange", old.devices);
      release(old.stream);
    }
    video.srcObject = null;
    video.hidden = true;
    waiting(message, detail);
  }
  async function open() {
    if (current || document.hidden) return;
    if (!media?.getUserMedia || !video.requestVideoFrameCallback) {
      waiting("カメラ非対応", "この環境では外部カメラを利用できません");
      return;
    }
    const id = device.value;
    const session = current = {};
    const active = () => current === session;
    waiting("接続中…", "外部カメラを開いています");
    session.devices = async () => {
      if (!media.enumerateDevices) return;
      let devices;
      try { devices = await media.enumerateDevices(); }
      catch { return; }
      if (!active()) return;
      device.options.length = 1;
      for (const input of devices.filter(item => item.kind === "videoinput" && item.deviceId && item.deviceId !== "default")) {
        const option = document.createElement("option");
        option.value = input.deviceId;
        option.textContent = input.label || "カメラ " + device.options.length;
        device.append(option);
      }
      if ([...device.options].some(option => option.value === id)) device.value = id;
    };
    try {
      const stream = await media.getUserMedia({
        video:{width:{ideal:1280}, height:{ideal:720}, ...(id && {deviceId:{exact:id}})}, audio:false,
      });
      if (!active()) { release(stream); return; }
      session.stream = stream;
      const track = session.track = stream.getVideoTracks()[0];
      if (!track || track.readyState === "ended") throw Error("no camera");
      const lost = () => {
        if (!active()) return;
        clearTimeout(session.timer);
        session.last = null;
        waiting("映像待ち", "外部カメラの映像を待っています");
      };
      track.addEventListener("ended", () => {
        if (active()) close("カメラ切断", "カメラを接続し直して「外部カメラ」を押してください");
      }, {once:true});
      track.addEventListener("mute", lost);
      media.addEventListener?.("devicechange", session.devices);
      void session.devices();
      video.srcObject = stream;
      video.hidden = false;
      lost();
      await video.play();
      if (!active()) return;
      const frame = (now, metadata) => {
        if (!active()) return;
        session.frame = video.requestVideoFrameCallback(frame);
        const captured = metadata.captureTime > 0 ? Math.min(now, metadata.captureTime) : now;
        const age = performance.now() - captured;
        if (track.readyState !== "live" || track.muted || video.readyState < 2 || age >= timeout) {
          if (session.last != null) lost();
          return;
        }
        // タイマーより先に遅延後のフレームが来ても、以前の長押しを引き継がない。
        if (session.last != null && !fresh()) lost();
        const first = session.last == null;
        session.last = captured;
        clearTimeout(session.timer);
        session.timer = setTimeout(lost, timeout - age);
        if (first) {
          delete video.dataset.waiting;
          placeholder.hidden = true;
          status.textContent = "映像受信中";
          changed();
        }
      };
      session.frame = video.requestVideoFrameCallback(frame);
    } catch (error) {
      if (!active()) return;
      close("カメラ未接続", error.name === "NotAllowedError"
        ? "Windowsの設定でカメラの使用を許可してください"
        : "カメラを確認し、入力を選び直すか「外部カメラ」を押してください");
    }
  }
  return {open, close, fresh};
}
