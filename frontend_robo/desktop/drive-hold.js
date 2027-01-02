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
  function pointerDown(event,direction,button=event.currentTarget) {
    if (event.button !== 0 || event.isPrimary === false || button.disabled) return;
    if (press("pointer:" + event.pointerId,direction)) {
      try { button.setPointerCapture?.(event.pointerId); } catch { pointerEnd(event); }
    }
  }
  const listeners=[];
  function listen(target,type,fn,capture=false) {
    if (!target) return;
    target.addEventListener(type,fn,capture);
    listeners.push(()=>target.removeEventListener?.(type,fn,capture));
  }
  listen(events,"pointerup",pointerEnd,true);
  listen(events,"pointercancel",pointerEnd,true);
  listen(events,"pointermove",event=>{
    if (event.pointerType==="mouse" && (event.buttons & 1)===0) pointerEnd(event);
  },true);
  listen(events,"keyup",event=>release("key:" + event.code),true);
  return {
    clear, press, pointerDown, pointerEnd,
    pointer(button,direction) {
      listen(button,"pointerdown",event=>pointerDown(event,direction,button));
      listen(button,"lostpointercapture",pointerEnd);
      listen(button,"contextmenu",event=>event.preventDefault());
    },
    dispose() {
      clear();
      for (const remove of listeners.splice(0)) remove();
    },
  };
}

if (typeof module !== "undefined") module.exports = {createRoboHold};

// At most one outstanding write. A late timer must never replay an old operation.
function createRoboMotionTimer({send, onFailure, period=1000, clock=()=>performance.now(),
  directions, defer=setTimeout, clear=clearTimeout}) {
  let run=null, timer;
  function cancel() { run=null; clear(timer); }
  function fail(current) {
    if (run!==current) return;
    onFailure();
    if (run===current) cancel();
  }
  async function pulse(current, due, until=due+(current.first ? 350 : 450)) {
    if (run!==current) return;
    const attempt=clock();
    try {
      // 予定時刻に動けた上での短い BT 書き込み待ちと、画面のスリープを区別する。
      if (attempt-due > 150 || attempt > until) return fail(current);
      const result=await send(current.direction,current.first);
      if (run!==current) return;
      if (result===false) return fail(current);
      if (result==="busy") {
        const now=clock();
        if (now>=until) return fail(current);
        const retry=Math.min(now+25,until);
        // 通信完了とタイマーのうち先に来た方だけが同じ押下・同じ期限で再確認する。
        const retryOnce=()=>{
          if (run!==current || current.retry!==retryOnce) return;
          current.retry=null;
          clear(timer);
          void pulse(current,retry,until);
        };
        current.retry=retryOnce;
        timer=defer(retryOnce,retry-now);
        return;
      }
    } catch { return fail(current); }
    current.first=false;
    const interval=typeof period==="function" ? period() : period;
    // 送信開始を基準にし、応答待ちで継続の間隔が伸びるのを防ぐ。
    const next=attempt+interval;
    timer=defer(()=>void pulse(current,next),Math.max(0,next-clock()));
  }
  return {
    cancel,
    retryIfWaiting() { run?.retry?.(); },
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
