const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createRoboHold,createRoboMotionTimer}=require("./drive-hold.js");
const flush=()=>new Promise(setImmediate);

test("mouse capture and key release stop only the owner; secondary input can't restart",()=>{
 const dom=new EventTarget(), button=new EventTarget(), sent=[];
 const hold=createRoboHold({events:dom, start:dir=>sent.push(dir), stop:()=>sent.push("stop")});
 const emit=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name),props));
 button.setPointerCapture=id=>sent.push(id);
 hold.pointer(button,"A");
 emit(button,"pointerdown",{button:2,pointerId:5});
 assert.deepEqual(sent,[]);
 emit(button,"pointerdown",{button:0,pointerId:5});
 assert.deepEqual(sent,["A",5]);
 assert.equal(hold.press("key:ArrowRight","D"),false);
 emit(dom,"keyup",{code:"ArrowRight"});
 assert.deepEqual(sent,["A",5]);
 emit(dom,"pointerup",{pointerId:5});
 emit(button,"lostpointercapture",{pointerId:5});
 assert.deepEqual(sent,["A",5,"stop"]);
 hold.press("key:ArrowRight","D");
 emit(dom,"keyup",{code:"ArrowRight"});
 assert.deepEqual(sent,["A",5,"stop","D","stop"]);
});
test("start, approximately one-second renewals, then cancel; late timer and pending IPC don't replay",async()=>{
 let now=0, timer=null, release;
 const sent=[];
 const drive=createRoboMotionTimer({clock:()=>now,
   defer:(fn,ms)=>{assert.equal(ms,1000);timer=fn;return 1;},clear:()=>{timer=null;},
   send:(dir,first)=>{sent.push([dir,first,now]);return first||new Promise(resolve=>{release=resolve;});},
   onFailure:()=>sent.push("stop"),
 });
 drive.start("A");
 await flush();
 now=1000;timer();await flush();
 drive.cancel();
 release(true);await flush();
 assert.equal(timer,null);
 assert.deepEqual(sent,[["A",true,0],["A",false,1000]]);
 drive.start("F");await flush();
 now=2250;timer();await flush();
 assert.deepEqual(sent.slice(-2),[["F",true,1000],"stop"]);
 assert.equal(drive.active,undefined);
});
