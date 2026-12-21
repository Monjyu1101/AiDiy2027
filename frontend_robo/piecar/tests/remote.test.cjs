const assert = require("node:assert/strict");
const {test} = require("node:test");
const {parseFrame, setupPage, setupProductPreview} = require("../aidiy_piecar/remote/remote.js");

test("only PieCar identity and valid sensor frames are recognized", () => {
  assert.equal(parseFrame("TB9#"), null);
  assert.deepEqual(parseFrame("PC1#"), {type: "hello"});
  assert.deepEqual(parseFrame("S2.00,01-01#"), {type: "sample", distance: "2.00", lines: "01-01"});
  assert.equal(parseFrame("S--,-----#").distance, "--");
  assert.equal(parseFrame("S2.00,black#"), null);
  assert.equal(parseFrame("XO#").label, "停止：前方2cm以下");
});

test("UI cannot issue movement before handshake; clears on screen exit", async () => {
  const connect = new Element(), disconnect = new Element(), status = new Element(), pause = new Element();
  const range = new Element(), lines = new Element(), forward = new Element();
  const events = new Element(), turn = new Element(), rotate = new Element(), chooser = {open:false};
  turn.dataset = {command:"PU1#",turn:""};
  rotate.dataset = {command:"PR1#"};
  forward.dataset = {command: "PF1#"};
  const doc = new Element();
  doc.querySelectorAll = () => [forward,turn,rotate];
  doc.getElementById = id => ({connect, disconnect, status, range, lines, select:chooser, "pause-video": pause, "photo-status": new Element()})[id];
  const tx = new Element();
  tx.startNotifications = async () => {};
  const written = [];
  const rx = {writeValueWithResponse: async bytes => {written.push(new TextDecoder().decode(bytes));}};
  const service = {getCharacteristic: async uuid => uuid.startsWith("6e400002") ? rx : tx};
  const device = new Element();
  device.gatt = {connect: async () => ({getPrimaryService: async () => service}), disconnect() {}};
  const page = setupPage(doc, {requestDevice: async ({filters}) => {
    assert.deepEqual(filters, [{name: "AiDiy PieCar"}]);
    return device;
  }},{events});
  const key = (code, extra={}) => events.fire("keydown",{code,preventDefault(){},...extra});
  const frame = value => tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode(value)}});
  try {
    assert.equal(forward.disabled, true);
    await forward.fire("click");
    await connect.fire("click");
    assert.deepEqual(written, ["?#"]);
    assert.equal(forward.disabled, true);
    await tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode("PC1#")}});
    assert.equal(forward.disabled, true);
    await pause.fire("click");
    assert.equal(forward.disabled, false);
    await forward.fire("click");
    assert.deepEqual(written, ["?#", "PF1#"]);
    assert.equal(turn.disabled,true); // An older Pi still supports the existing spins.
    await turn.fire("click");
    await key("ArrowRight");
    assert.deepEqual(written, ["?#","PF1#"]);
    await key("KeyE");
    assert.equal(written.at(-1),"PR1#");
    await frame("C2#");
    assert.equal(turn.disabled,false);
    await turn.fire("click");
    assert.equal(written.at(-1),"PU1#");
    await key("ArrowLeft");
    assert.equal(written.at(-1),"PT1#");
    await key("KeyQ");
    assert.equal(written.at(-1),"PL1#");
    const sent = written.length;
    await key("KeyE",{repeat:true});
    await key("KeyE",{target:{closest:()=>true}});
    chooser.open = true;
    await key("KeyE");
    chooser.open = false;
    assert.equal(written.length,sent);
    await key("Space");
    assert.equal(written.at(-1),"0#");
    await key("KeyE");
    await events.fire("blur");
    assert.equal(written.at(-1),"0#");
    await pause.fire("click");
    await key("KeyE");
    assert.equal(written.at(-1),"0#");
    assert.equal(rotate.disabled,true);
    await tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode("S2.00,01-01#")}});
    assert.equal(range.textContent, "2.00 cm");
    doc.hidden = true;
    await doc.fire("visibilitychange");
    assert.equal(forward.disabled, true);
    assert.equal(range.textContent, "未取得");
  } finally {
    page.close();
  }
});

function Element() {
  const events = new Map();
  this.addEventListener = (name, fn) => events.set(name, fn);
  this.removeEventListener = name => events.delete(name);
  this.fire = (name, event) => events.get(name)?.(event);
}

test("one exposure, automatic page reads, CRC check, and release", async () => {
  const {readPhoto, checksum32} = require("../aidiy_piecar/remote/remote.js");
  const original = new Uint8Array(4001);
  original[0] = 255;
  original[1] = 216;
  original[3999] = 255;
  original[4000] = 217;
  for (let i = 2; i < 3999; i++) original[i] = i % 251;
  const meta = new DataView(new ArrayBuffer(16));
  meta.setUint8(0, 2);
  meta.setUint8(1, 2);
  meta.setUint32(2, 5, true);
  meta.setUint32(6, original.length, true);
  meta.setUint32(10, checksum32(original), true);
  meta.setUint16(14, 480, true);
  let captures = 0, releases = 0, page = [0, 0];
  const camera = {
    control: {async writeValueWithResponse(value) {
      const view = value instanceof DataView ? value : new DataView(value.buffer);
      if (view.getUint8(0) === 1) captures++;
      if (view.getUint8(0) === 3) releases++;
      if (view.getUint8(0) === 2) page = [view.getUint32(5, true), view.getUint16(9, true)];
    }},
    meta: {readValue: async () => meta},
    data: {async readValue() {
      const [offset, amount] = page;
      // Emulate a platform limiting a returned page to a 22-byte ATT response.
      const payload = original.subarray(offset, offset + Math.min(amount, 14));
      const data = new Uint8Array(8 + payload.length);
      const value = new DataView(data.buffer);
      value.setUint32(0, 5, true);
      value.setUint32(4, offset, true);
      data.set(payload, 8);
      return value;
    }},
  };
  assert.deepEqual(await readPhoto(camera), original);
  assert.equal(captures, 1);
  assert.equal(releases, 1);
  meta.setUint32(10, 1, true);
  await assert.rejects(readPhoto(camera), /照合/);
  assert.equal(releases, 2);
});

async function until(check, timeout = 2000) {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("state not reached");
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

for (const ending of ["switch", "disconnect", "hide"]) test(`camera tab streams, expires stale frame, and stops on ${ending}`, async () => {
  const {checksum32} = require("../aidiy_piecar/remote/remote.js");
  const jpeg = Uint8Array.of(255, 216, 10, 20, 255, 217);
  const fields = Object.fromEntries(
    ["connect", "disconnect", "status", "range", "lines", "pause-video", "camera-tab", "camera-panel", "photo-placeholder", "photo-image", "photo-status"]
      .map(key => [key, new Element()]),
  );
  for (const id of ["camera-tab"]) fields[id].setAttribute = (key, value) => {fields[id][key] = value;};
  fields["photo-image"].hidden = true;
  fields["photo-image"].removeAttribute = key => { delete fields["photo-image"][key]; };
  const doc = new Element();
  doc.querySelectorAll = () => [];
  doc.getElementById = key => fields[key];
  const tx = new Element(), device = new Element();
  let captures = 0, disconnects = 0, releases = 0;
  let finishRead;
  const secondFrameGate = new Promise(resolve => {finishRead = resolve;});
  const notify = frame => tx.fire("characteristicvaluechanged", {target: {value: new TextEncoder().encode(frame)}});
  tx.startNotifications = async () => {};
  const rx = {async writeValueWithResponse(data) {
    if (new TextDecoder().decode(data) === "?#") await notify("PC1#");
  }};
  const control = {async writeValueWithResponse(val) {
    const cmd = val instanceof DataView ? val.getUint8(0) : val[0];
    if (cmd === 3) releases++;
    if (cmd === 1) {
      captures++;
      await notify("XC#"); // Pi's driving lease lapses while the photo owns GATT.
    }
  }};
  const meta = {async readValue() {
    const m = new DataView(new ArrayBuffer(16));
    m.setUint8(0, 2);
    m.setUint8(1, 2);
    m.setUint32(2, 1, true);
    m.setUint32(6, jpeg.length, true);
    m.setUint32(10, checksum32(jpeg), true);
    m.setUint16(14, 480, true);
    return m;
  }};
  const data = {async readValue() {
    if (captures > 1) await secondFrameGate;
    const b = new Uint8Array(8 + jpeg.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, 1, true);
    b.set(jpeg, 8);
    return v;
  }};
  device.gatt = {
    disconnect() { disconnects++; },
    connect: async () => ({
      getPrimaryService: async uuid => ({
        getCharacteristic: async ch => uuid.startsWith("6e4")
          ? (ch.startsWith("6e400002") ? rx : tx)
          : ch.startsWith("d8591003") ? control : ch.startsWith("d8591004") ? meta : data,
      }),
    }),
  };
  const useDefaultExpiry = ending === "switch";
  const page = setupPage(doc, {requestDevice: async () => device},
    {staleMs: useDefaultExpiry ? undefined : 80, frameGapMs: 10});
  try {
    // Default selection starts the camera only after the common Bluetooth connection.
    assert.equal(captures, 0);
    await fields.connect.fire("click");
    await until(() => !fields["photo-image"].hidden);
    const shownAt = Date.now();
    assert.match(fields["photo-image"].src, /^blob:/);
    assert.equal(fields["photo-placeholder"].hidden, true);
    await until(() => captures === 2);
    assert.equal(disconnects, 0);
    assert.equal(fields["photo-image"].hidden, false);
    await until(() => fields["photo-image"].hidden, useDefaultExpiry ? 4300 : 2000);
    if (useDefaultExpiry) assert.ok(Date.now() - shownAt >= 3450, "default grace period is 3.5s");
    assert.equal(fields["photo-image"].src, undefined);
    assert.equal(fields["photo-placeholder"].hidden, false);
    if (ending === "switch") await fields["pause-video"].fire("click");
    if (ending === "disconnect") await fields.disconnect.fire("click");
    if (ending === "hide") {
      doc.hidden = true;
      await doc.fire("visibilitychange");
    }
    finishRead();
    if (ending === "switch") {
      await until(() => releases === 2);
      assert.equal(fields["pause-video"].textContent,"映像を再開");
      assert.equal(fields["photo-status"].textContent,"映像を停止中");
      assert.equal(disconnects, 0);
    } else {
      assert.equal(disconnects, 1);
    }
    await new Promise(resolve => setTimeout(resolve, 45));
    assert.equal(captures, 2);
    assert.equal(fields["photo-image"].hidden, true);
    if (ending === "switch") {
      await fields["pause-video"].fire("click");
      await until(() => captures >= 3 && !fields["photo-image"].hidden);
    }
  } finally {
    page.close();
    finishRead();
  }
});

test("external camera follows tab and BLE; slow or stale frames cannot leak into another tab", async () => {
  const ids = ["connect","disconnect","status","range","lines","pause-video","camera-tab","pc-tab","camera-panel","pc-panel","pc-status","pc-placeholder","pc-image","pc-device","photo-status"];
  const fields = Object.fromEntries(ids.map(id=>[id,new Element()]));
  for (const id of ["camera-tab","pc-tab"]) fields[id].setAttribute = () => {};
  const doc = new Element(), tx = new Element(), device = new Element();
  doc.getElementById = id => fields[id];
  doc.querySelectorAll = () => [];
  tx.startNotifications = async () => {};
  let opened=0, stopped=0, pending, callback;
  const video = fields["pc-image"];
  Object.assign(video,{dataset:{},readyState:4,play:async()=>{},
    requestVideoFrameCallback(fn){callback=fn;return 0;},
    cancelVideoFrameCallback(){callback=null;}});
  fields["pc-device"].value = "";
  fields["pc-device"].options = [{value:""}];
  const track = {readyState:"live",addEventListener(){},stop(){stopped++;}};
  const stream = {getTracks:()=>[track],getVideoTracks:()=>[track]};
  const media = {getUserMedia({audio}) {
    assert.equal(audio,false);
    if (++opened === 1) return new Promise(resolve=>{pending=resolve;});
    return Promise.resolve(stream);
  }};
  const rx = {async writeValueWithResponse(data){
    if(new TextDecoder().decode(data)==="?#")
      await tx.fire("characteristicvaluechanged",{target:{value:new TextEncoder().encode("PC1#")}});
  }};
  device.gatt={disconnect(){},connect:async()=>({getPrimaryService:async uuid=>{
    if(!uuid.startsWith("6e4")) throw Error("no onboard camera");
    return {getCharacteristic:async char=>char.startsWith("6e400002")?rx:tx};
  }})};
  const page = setupPage(doc,{requestDevice:async()=>device},{staleMs:60,media});
  try {
    await fields["pc-tab"].fire("click");
    assert.equal(opened,0);
    await fields.connect.fire("click");
    await until(()=>opened===1);
    await fields["camera-tab"].fire("click");
    pending(stream);
    await until(()=>stopped===1);
    assert.equal(video.srcObject,null);
    await fields["pc-tab"].fire("click");
    await until(()=>callback);
    callback(100,{captureTime:100});
    assert.equal(fields["pc-placeholder"].hidden,true);
    await until(()=>!fields["pc-placeholder"].hidden);
    assert.equal(video.srcObject,stream);
    callback(450,{captureTime:450});
    assert.equal(fields["pc-placeholder"].hidden,true);
    await fields.disconnect.fire("click");
    assert.equal(stopped,2);
    assert.equal(video.srcObject,null);
    assert.equal(fields["pc-placeholder"].hidden,false);
  } finally { page.close(); }
});

test("product photo only replaces the offline illustration after it loads", () => {
  const listeners = {};
  const photo = {complete: false, naturalWidth: 0, addEventListener: (event, fn) => { listeners[event] = fn; }};
  const illustration = {};
  setupProductPreview(photo, illustration);
  assert.equal(photo.hidden, true);
  assert.equal(illustration.hidden, false);
  photo.complete = true;
  listeners.error();
  assert.equal(photo.hidden, true);
  assert.equal(illustration.hidden, false);
  photo.naturalWidth = 360;
  listeners.load();
  assert.equal(photo.hidden, false);
  assert.equal(illustration.hidden, true);
  const cached = {};
  setupProductPreview(photo, cached);
  assert.equal(cached.hidden, true);
});
