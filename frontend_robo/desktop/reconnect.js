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
  function schedule(run,afterLimitMs=0) {
    if(waiting) return null;
    if(since!==null && now()-since>=stableMs) count=0;
    since=null;
    // 通常は回数上限で終了。反復の目的と登録先を保持できた呼び出しだけ、間隔を空けて待ち直す。
    const extended=count>=delays.length;
    if(extended && !(Number.isSafeInteger(afterLimitMs) && afterLimitMs>0)) return null;
    const delay=extended ? afterLimitMs : delays[count++];
    const ticket=waiting={};
    ticket.id=defer(()=>{
      if(ticket!==waiting) return;
      waiting=null;
      run();
    },delay);
    return {attempt:count,limit:delays.length,seconds:Math.ceil(delay/1000),...(extended ? {extended:true} : {})};
  }
  return {
    schedule,cancel,
    connected(){since=now();},
    get pending(){return !!waiting;},
  };
}

// Bluetooth の自動復旧は直前に利用者が選んだ機器に限定する。
// 待ち時間中に選択が変わった場合も、検索・ペアリングからやり直さない。
function createRoboBluetoothReconnect({hidden=()=>document.hidden,...timing}={}) {
  const retries=createRoboReconnect(timing);
  let selected,id;
  function cancel() {
    retries.cancel();
    selected=id=null;
  }
  function select(device) {
    cancel();
    selected=device;
    id=device.id;
  }
  function schedule(device,run,stop) {
    const allowed=()=>device===selected && !!id && device.id===id && !hidden();
    if(!allowed()) return null;
    return retries.schedule(()=>allowed() ? run(device) : stop());
  }
  return {select,cancel,schedule,connected:retries.connected,get pending(){return retries.pending;}};
}

// Windows の登録失敗を同じ診断コード・案内に揃える。未定義の値はそのまま表示しない。
function roboBluetoothPairingFailure(result) {
  const errors={
    cancelled:'Bluetooth 登録を中止しました。',
    busy:'Windows で登録処理が進行中です。確認画面を閉じ、完了後に接続し直してください。',
    denied:'Windows が Bluetooth 登録を許可しませんでした。',
    rejected:'本体が Bluetooth 接続を拒否しました。他の端末との接続を確認してください。',
    authentication:'本体の Bluetooth 認証に失敗しました。Windows と本体の登録を確認してください。',
    timeout:'Bluetooth 登録が時間切れになりました。Windows の確認画面を確認してください。',
    mismatch:'選んだ本体と Windows の機器情報が一致しません。本体を選び直してください。',
    unavailable:'この本体は現在登録できません。他の端末との接続を切ってください。',
    unknown:'Windows で本体を確認できませんでした。電源と Bluetooth の状態を確認してください。',
    failed:'Bluetooth 登録に失敗しました。本体の電源と Windows の登録状態を確認してください。'
  }
  const reason=Object.hasOwn(errors,result)?result:'failed'
  return {reason,message:errors[reason]}
}

function roboBluetoothError(error) {
  const message=error?.message || "";
  if(/authenti|authori[sz]|pairing|not paired|encryption|認証|ペアリング|暗号化/i.test(message)) return "authentication";
  if(["SecurityError","NotAllowedError"].includes(error?.name) ||
      /permission|not permitted|denied|not allowed|アクセス拒否|権限/i.test(message)) return "not_permitted";
  if(/not connected|disconnect/i.test(message)) return "disconnected";
  if(/in progress/i.test(message)) return "busy";
  return /^[a-zA-Z]{1,32}Error$/.test(error?.name) ? error.name : "Error";
}
function roboTransientBluetooth(error) {
  if(!error) return false;
  const kind=roboBluetoothError(error);
  if(["authentication","not_permitted"].includes(kind)) return false;
  return ["NetworkError","TimeoutError"].includes(error.name) ||
    (["InvalidStateError","Error"].includes(error.name) && kind==="disconnected");
}

if(typeof module!=="undefined") module.exports={
  createRoboReconnect,createRoboBluetoothReconnect,roboBluetoothError,roboTransientBluetooth
};
