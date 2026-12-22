const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

function remote(mediaDevices, power) {
 const root=path.resolve(__dirname,"../aidiy_piecar_direct/remote");
 const areas=new Map(), sent=[], timers=new Map(), win=new EventTarget();
 const make=id=>Object.assign(new EventTarget(),{id,dataset:{},disabled:false,
   classList:{toggle(name,value){this[name]=value;}}, setAttribute(k,v){this[k]=v;}, removeAttribute(){}});
 const get=id=>{if(!areas.has(id)) areas.set(id,make(id));return areas.get(id);};
 const forward=Object.assign(get("forward"),{dataset:{dir:"A"}});
 const document=Object.assign(new EventTarget(),{hidden:false,getElementById:get,createElement:make,
   querySelector:s=>get(s),querySelectorAll:s=>s.startsWith(".pad")?[forward]:[],hasFocus:()=>true});
 let clock=0, next=0, frames=true, callback;
 const shown=[];
 Object.assign(get("pc-device"), {value:"",options:[{value:""}],append(option){this.options.push(option);}});
 Object.assign(get("pc-image"), {readyState:4,play:async()=>{},
   requestVideoFrameCallback(fn){callback=fn;return 1;},cancelVideoFrameCallback(){callback=null;}});
 const flush=()=>new Promise(setImmediate);
 Object.assign(win,{リモコン:{停止(){}},piecar:{
   connect:async()=>({hold:true,power}),status:async()=>({connected:true,replySeq:0}),
   frame:async(n)=>frames?{id:n+1,jpeg:"/9j/2Q=="}:null,
   shown:async id=>shown.push(id),disconnect:async()=>{},
   command:async value=>{sent.push(value);return true;},
 }});
 const context=vm.createContext({document,window:win,Blob,URL,atob,navigator:{mediaDevices},
    Image:class {decode(){return Promise.resolve();}},performance:{now:()=>clock},setupRoboTitle(){},
    setTimeout(fn,ms){timers.set(++next,{fn,due:clock+ms});return next;},
    clearTimeout(id){timers.delete(id);},
 });
 for(const file of ["../../../desktop/drive-hold.js","external-camera.js","page.js"]) {
   vm.runInContext(fs.readFileSync(path.resolve(root,file),"utf8"),context,{filename:file});
 }
 const step=async(ms)=>{
   const end=clock+ms;
   for(;;){
     const first=[...timers.entries()].sort((a,b)=>a[1].due-b[1].due)[0];
     if(!first || first[1].due>end) break;
     timers.delete(first[0]);clock=first[1].due;first[1].fn();await flush();
   }
   clock=end;
 };
 const emit=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),props));
 return {get,win,document,emit,step,forward,sent,shown,flush,sendFrames(value){frames=value;},
   cameraFrame:(age=0)=>callback(clock,{captureTime:clock-age}),getCallback:()=>callback};
}

test("Direct window sends start, repeated on, and off; lost video disarms a held key", async()=>{
 const {get,win,emit,step,forward,sent,flush,sendFrames}=remote();
 await get("connect").onclick();await flush();
 emit(forward,"pointerdown",{button:0,pointerId:3});await flush();
 await step(2050);
 emit(win,"pointerup",{pointerId:3});await flush();
 assert.deepEqual(sent,["GA1#","R#","R#","stop"]);
 await step(1200);
 assert.equal(sent.length,4);
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.equal(sent.at(-1),"GA1#");
 sendFrames(false);
 await step(1200);
 assert.equal(sent.at(-1),"stop");
 const stopped=sent.length;
 sendFrames(true);await step(1100);
 emit(win,"keydown",{code:"ArrowUp",repeat:true});await flush();
 assert.equal(sent.length,stopped);
 emit(win,"keyup",{code:"ArrowUp"});
 emit(win,"keydown",{code:"ArrowUp"});await flush();
 assert.equal(sent.at(-1),"GA1#");
 emit(win,"keyup",{code:"ArrowUp"});await flush();
 assert.equal(sent.at(-1),"stop");
});

test("Direct sends numeric power only after negotiation, and never repeats the start on release",async()=>{
 const {get,win,emit,forward,sent,flush}=remote(undefined,["24","27","30"]);
 await get("connect").onclick();await flush();
 assert.deepEqual(sent,[]);
 emit(forward,"pointerdown",{button:0,pointerId:4});await flush();
 emit(win,"pointerup",{pointerId:4});await flush();
 assert.deepEqual(sent,["GA24#","stop"]);
});

function mockCameras() {
  const tracks=[], requests=[];
  const media = Object.assign(new EventTarget(), {
    async getUserMedia(request) {
      requests.push(request);
      const track=Object.assign(new EventTarget(),{readyState:"live",muted:false,stop(){this.readyState="ended";}});
      tracks.push(track);
      return {getTracks:()=>[track], getVideoTracks:()=>[track]};
    },
    async enumerateDevices() {
      return [{kind:"videoinput",deviceId:"usb",label:"USB Camera"},{kind:"audioinput",deviceId:"mic"}];
    },
  });
  return {tracks,requests,media};
}

test("外部映像は接続前に確認でき、接続後は車載の小窓と両方が新鮮な間だけ走行できる",async()=>{
  const {tracks,requests,media}=mockCameras();
  const {get,win,emit,step,forward,sent,shown,flush,cameraFrame,sendFrames}=remote(media);
  const press=()=>emit(forward,"pointerdown",{button:0,pointerId:8});
  assert.equal(requests.length,0);
  get("pc-tab").onclick();await flush();
  assert.equal(requests.length,1);
  assert.equal(requests[0].audio,false);
  assert.equal(get("pc-device").options.length,2);
  assert.equal(get("pc-device").options[1].value,"usb");
  cameraFrame();
  assert.equal(get("pc-placeholder").hidden,true);
  assert.equal(get("camera-panel").hidden,true);
  press();await flush();assert.equal(sent.length,0);
  await get("connect").onclick();await flush();
  assert.equal(requests.length,1);
  assert.equal(get("camera-panel").hidden,false);
  assert.equal(get("camera-panel").classList["onboard-inset"],true);
  assert.equal(get("photo-image").hidden,false);
  press();await flush();
  assert.equal(sent.at(-1),"GA1#");
  await step(600);cameraFrame();
  await step(450);
  assert.equal(sent.at(-1),"R#");
  assert.ok(shown.length>15);
  await step(510);
  assert.equal(sent.at(-1),"stop");
  assert.equal(forward.disabled,true);
  cameraFrame(1050);
  assert.equal(forward.disabled,true);
  cameraFrame();
  assert.equal(forward.disabled,false);
  assert.equal(sent.at(-1),"stop");
  press();await flush();
  sendFrames(false);
  await step(600);cameraFrame();
  await step(500);
  assert.equal(sent.at(-1),"stop");
  assert.equal(get("camera-panel").hidden,true);
  assert.equal(forward.disabled,true);
  sendFrames(true);
  await step(100);cameraFrame();
  press();await flush();
  assert.equal(sent.at(-1),"GA1#");
  get("pc-device").value="usb";
  get("pc-device").onchange();await flush();
  assert.equal(requests[1].video.deviceId.exact,"usb");
  assert.equal(tracks[0].readyState,"ended");
  assert.equal(sent.at(-1),"stop");
  assert.equal(forward.disabled,true);
  cameraFrame();press();await flush();
  assert.equal(sent.at(-1),"GA1#");
  emit(tracks[1],"mute",{});
  assert.equal(sent.at(-1),"stop");
  assert.equal(forward.disabled,true);
  cameraFrame();press();await flush();
  get("camera-tab").onclick();await flush();
  assert.equal(sent.at(-1),"stop");
  assert.equal(tracks[1].readyState,"ended");
  assert.equal(get("pc-panel").hidden,true);
  assert.equal(get("camera-panel").classList["onboard-inset"],false);
  assert.equal(get("pc-image").srcObject,null);
});

test("外部カメラの拒否・遅い応答・抜き差し・切断で古いカメラに戻らない",async()=>{
  const {tracks,media}=mockCameras();
  const start=media.getUserMedia.bind(media);
  let resume;
  media.getUserMedia=()=>new Promise(resolve=>{resume=resolve;});
  const {get,win,emit,forward,flush,cameraFrame,getCallback,sent}=remote(media);
  await get("connect").onclick();await flush();
  get("pc-tab").onclick();
  get("camera-tab").onclick();
  resume(await start({}));await flush();
  assert.equal(tracks[0].readyState,"ended");
  assert.equal(get("pc-image").srcObject,null);
  media.getUserMedia=async()=>{throw Object.assign(Error(),{name:"NotAllowedError"});};
  get("pc-tab").onclick();await flush();
  assert.equal(forward.disabled,true);
  assert.match(get("pc-hint").textContent,/許可/);
  media.getUserMedia=start;
  get("pc-tab").onclick();await flush();
  const late=getCallback();
  cameraFrame();
  emit(win,"keydown",{code:"ArrowUp"});await flush();
  assert.equal(sent.at(-1),"GA1#");
  emit(tracks[1],"ended",{});
  assert.equal(sent.at(-1),"stop");
  late(10,{});
  assert.equal(forward.disabled,true);
  assert.equal(get("pc-image").srcObject,null);
  get("pc-tab").onclick();await flush();
  cameraFrame();
  await get("disconnect").onclick();
  assert.equal(tracks[2].readyState,"ended");
  assert.equal(get("pc-image").srcObject,null);
  assert.equal(forward.disabled,true);
});
