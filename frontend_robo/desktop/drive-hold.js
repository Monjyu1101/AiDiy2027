"use strict";

// One deliberate input owns movement until release. OS key repeat never renews it.
function createRoboHold({events, stop, start}) {
  let owner = null;
  function clear() { owner = null; }
  function press(id, direction) {
    if (owner !== null) return false;
    owner = id;
    if (start(direction) !== false && owner === id) return true;
    clear();
    return false;
  }
  function release(id) {
    if (owner !== id) return;
    clear(); // Releasing capture can dispatch another event.
    stop();
  }
  function pointerEnd(event) { release("pointer:" + event.pointerId); }
  events?.addEventListener("pointerup",pointerEnd,true);
  events?.addEventListener("pointercancel",pointerEnd,true);
  events?.addEventListener("pointermove",event=>{
    if (event.pointerType==="mouse" && (event.buttons & 1)===0) pointerEnd(event);
  },true);
  events?.addEventListener("keyup",event=>release("key:" + event.code),true);
  return {
    clear, press,
    pointer(button,direction) {
      button.addEventListener("pointerdown",event=>{
        if (event.button !== 0 || event.isPrimary === false || button.disabled) return;
        if (press("pointer:" + event.pointerId,direction)) {
          try { button.setPointerCapture?.(event.pointerId); } catch { pointerEnd(event); }
        }
      });
      button.addEventListener("lostpointercapture",pointerEnd);
      button.addEventListener("contextmenu",event=>event.preventDefault());
    },
  };
}

if (typeof module !== "undefined") module.exports = {createRoboHold};

// At most one outstanding write. A late timer must never replay an old operation.
function createRoboMotionTimer({send, onFailure, period=1000, clock=()=>performance.now(),
  directions=new Set("ABCDEF"), defer=setTimeout, clear=clearTimeout}) {
  let run=null, timer;
  function cancel() { run=null; clear(timer); }
  function fail(current) {
    if (run!==current) return;
    onFailure();
    if (run===current) cancel();
  }
  async function pulse(current, due) {
    if (run!==current) return;
    try {
      if (clock()-due > 150) return fail(current);
      const result=await send(current.direction,current.first);
      if (run!==current) return;
      if (result===false) return fail(current);
      if (result==="busy") {
        timer=defer(()=>void pulse(current,due),25);
        return;
      }
    } catch { return fail(current); }
    current.first=false;
    const interval=typeof period==="function" ? period() : period;
    const next=clock()+interval;
    timer=defer(()=>void pulse(current,next),interval);
  }
  return {
    cancel,
    get active() { return run?.direction; },
    start(direction) {
      if (run || !directions.has(direction)) return false;
      run={direction,first:true};
      void pulse(run,clock());
      return true;
    }
  };
}
if (typeof module !== "undefined") module.exports.createRoboMotionTimer = createRoboMotionTimer;
