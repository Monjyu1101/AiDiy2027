"use strict";

// 連続する通信断には上限を設け、短い接続成功だけで最初から繰り返さない。
// ここでは機器の選択・接続・命令の保存を行わない。再接続先は呼び出し元が固定する。
function createRoboReconnect({delays=[4000,8000,16000], stableMs=15000,
    now=()=>performance.now(), defer=(fn,ms)=>setTimeout(fn,ms), clear=id=>clearTimeout(id)}={}) {
  let count=0, since=null, waiting=null;
  function cancel() {
    if(waiting) clear(waiting.id);
    waiting=null;
    since=null;
    count=0;
  }
  function schedule(run) {
    if(waiting) return null;
    if(since!==null && now()-since>=stableMs) count=0;
    since=null;
    if(count>=delays.length) return null;
    const delay=delays[count++];
    const ticket=waiting={};
    ticket.id=defer(()=>{
      if(ticket!==waiting) return;
      waiting=null;
      run();
    },delay);
    return {attempt:count,limit:delays.length,seconds:Math.ceil(delay/1000)};
  }
  return {
    schedule,cancel,
    connected(){since=now();},
    get pending(){return !!waiting;},
  };
}

function roboTransientBluetooth(error) {
  if(!error || /authenti|authoriz|not paired|encryption|permission|not permitted|denied|認証|ペアリング|アクセス拒否/i.test(error.message||"")) return false;
  return ["NetworkError","TimeoutError"].includes(error.name) ||
    (error.name==="InvalidStateError" && /disconnect|not connected/i.test(error.message));
}

if(typeof module!=="undefined") module.exports={createRoboReconnect,roboTransientBluetooth};
