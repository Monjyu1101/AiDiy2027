const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createRoboHold,createRoboMotionTimer}=require("./drive-hold.js");
const flush=()=>new Promise(setImmediate);

test("mouse capture and key release stop only the owner; secondary input can't restart",()=>{
 const dom=new EventTarget(), button=new EventTarget(), sent=[];
 const hold=createRoboHold({events:dom, start:dir=>sent.push(dir), stop:()=>sent.push("stop")});
 const emit=(target,name,props)=>target.dispatchEvent(Object.assign(new Event(name),props));
 button.setPointerCapture=id=>sent.push(id);
 hold.pointer(button,"F");
 emit(button,"pointerdown",{button:2,pointerId:5});
 assert.deepEqual(sent,[]);
 emit(button,"pointerdown",{button:0,pointerId:5});
 assert.deepEqual(sent,["F",5]);
 assert.equal(hold.press("key:ArrowRight","R"),false);
 emit(dom,"keyup",{code:"ArrowRight"});
 assert.deepEqual(sent,["F",5]);
 emit(dom,"pointerup",{pointerId:5});
 emit(button,"lostpointercapture",{pointerId:5});
 assert.deepEqual(sent,["F",5,"stop"]);
 hold.press("key:ArrowRight","R");
 emit(dom,"keyup",{code:"ArrowRight"});
 assert.deepEqual(sent,["F",5,"stop","R","stop"]);
});
test("start, approximately one-second renewals, then cancel; late timer and pending IPC don't replay",async()=>{
 let now=0, timer=null, release;
 const sent=[];
 const drive=createRoboMotionTimer({clock:()=>now,directions:new Set(["F","SR"]),
   defer:(fn,ms)=>{assert.equal(ms,1000);timer=fn;return 1;},clear:()=>{timer=null;},
   send:(dir,first)=>{sent.push([dir,first,now]);return first||new Promise(resolve=>{release=resolve;});},
   onFailure:()=>sent.push("stop"),
 });
 assert.equal(drive.start("A"),false);
 drive.start("F");
 await flush();
 now=1000;timer();await flush();
 drive.cancel();
 release(true);await flush();
 assert.equal(timer,null);
 assert.deepEqual(sent,[["F",true,0],["F",false,1000]]);
 drive.start("SR");await flush();
 now=2250;timer();await flush();
 assert.deepEqual(sent.slice(-2),[["SR",true,1000],"stop"]);
 assert.equal(drive.active,undefined);
});

function timedDrive(send) {
  let now=0, queued=null;
  const failures=[];
  const drive=createRoboMotionTimer({
    clock:()=>now, directions:new Set(["F"]),
    defer(fn,ms){assert.equal(queued,null);queued={fn,at:now+ms};return queued;},
    clear(timer){if (timer===queued) queued=null;},
    send:(_,first)=>send(first,now),
    onFailure:()=>failures.push(now),
  });
  async function tick() {
    const {at,fn}=queued;
    now=at;
    queued=null;
    fn();
    await flush();
  }
  return {drive,failures,tick,pending:()=>queued};
}

test("通信待ちと停止直後の押し直しは、長押し中だけ短い間隔で再確認する",async()=>{
  const writes=[];
  const {drive,failures,tick,pending}=timedDrive((first,now)=>{
    if(now<(first?200:1500)) return "busy";
    writes.push([first,now]);
  });
  drive.start("F");
  await flush();
  for(let n=0;n<8;n++) await tick();
  assert.deepEqual(writes,[[true,200]]);
  assert.equal(pending().at,1200);
  for(let n=0;n<13;n++) await tick();
  assert.deepEqual(writes,[[true,200],[false,1500]]);
  assert.equal(pending().at,2500);
  assert.deepEqual(failures,[]);
  drive.cancel();
  assert.equal(pending(),null);
});

test("BT 通信完了とタイマーが重なっても継続は一度だけ。解放後は再送しない",async()=>{
  const writes=[];
  let busy=false;
  const {drive,failures,tick,pending}=timedDrive((first,now)=>{
    if (busy) return "busy";
    writes.push([first,now]);
  });
  drive.start("F");
  await flush();
  busy=true;
  await tick();
  const late=pending().fn;
  assert.equal(pending().at,1025);
  busy=false;
  drive.retryIfWaiting();
  drive.retryIfWaiting();
  late();
  await flush();
  assert.deepEqual(writes,[[true,0],[false,1000]]);
  assert.equal(pending().at,2000);
  busy=true;
  await tick();
  const cancelled=pending().fn;
  drive.cancel();
  busy=false;
  drive.retryIfWaiting();
  cancelled();
  await flush();
  assert.equal(pending(),null);
  assert.deepEqual(writes,[[true,0],[false,1000]]);
  assert.deepEqual(failures,[]);
});

test("開始と継続それぞれで待機期限を超えたら一度だけ停止し、解放済みの操作は再実行しない",async()=>{
  for (const busyFromStart of [true,false]) {
    for (const release of [true,false]) {
      const attempts=[];
      const {drive,failures,tick,pending}=timedDrive((first,now)=>{
        attempts.push(now);
        return busyFromStart || !first ? "busy" : true;
      });
      drive.start("F");
      await flush();
      await tick();
      if (release) {
        const late=pending().fn;
        drive.cancel();
        late();
        await flush();
        assert.equal(attempts.length,2);
        assert.deepEqual(failures,[]);
      } else {
        for(let i=0;pending() && i<20;i++) await tick();
        assert.deepEqual(failures,[busyFromStart?350:1450]);
      }
      assert.equal(pending(),null);
      assert.equal(drive.active,undefined);
    }
  }
});
