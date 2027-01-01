"use strict";
// 接続前でも残る PC ローカルの記録。OS の文、機器名、接続先、チャットや生のデータは書かない。
const fs=require("node:fs/promises");
const os=require("node:os");
const path=require("node:path");
const {performance}=require("node:perf_hooks");
const {roboLocalTime}=require("../protocol/robo_time.js");

function localTimestamp() {
  const {unixMs,offsetMinutes}=roboLocalTime(), offset=Math.abs(offsetMinutes);
  const digits=n=>String(n).padStart(2,"0");
  return new Date(unixMs+offsetMinutes*60000).toISOString().slice(0,-1)+(offsetMinutes<0?"-":"+")+
    digits(Math.floor(offset/60))+":"+digits(offset%60);
}

// 機器名・OS のエラー本文・ペイロードは扱わず、接続の節目だけを記録する。
const bt={
  select:["BT","機器選択"], device_selected:["BT","機器選択済み","機器選択"],
  checking:["GATT","BT登録確認開始"], paired:["GATT","BT登録確認","BT登録確認"], registered:["GATT","BT登録済み","BT登録確認"],
  gatt_connected:["GATT","GATT接続","GATT接続"], service_found:["GATT","サービス確認","サービス確認"],
  characteristics_found:["GATT","入出力確認","入出力確認"], notifications_enabled:["BT","通知開始","通知開始"],
  hello_accepted:["BT","登録要求送信","書込完了"], PC1:["V4","規約応答待ち","PC1受信"],
  challenge:["BT","登録照合要求受信","照合要求受信"], proof_sent:["BT","登録照合応答送信","照合応答送信"],
  TB9:["V4","規約応答待ち","TB9・VO1受信"], version_ok:["V4","操縦規約確認","V4受信"],
  stopped:["V4","停止確認","停止応答"], display_check:["BT","表示規約確認開始"],
  display_version:["BT","表示規約確認","表示版3確認"],
  ready:["READY","制御接続"],
};
const readyAt={piecar:"V4受信",tinybit:"XK受信",esp32dsp:"表示版3確認"};
function btDiagnostic(stage,value) {
  if(typeof value!=="string" || value.length>64) return null;
  switch(stage) {
    case "connect":
    case "disconnect":
      return /^(select|device_selected|gatt_connected|service_found|characteristics_found|notifications_enabled|version_ok|stopped|display_check|display_version|ready|established|gatt_disconnected)$/.test(value) ? value : null;
    case "pairing": return /^(checking|paired|registered|failed|timeout|mismatch|cancelled|unavailable|unknown|busy|denied|rejected|authentication)$/.test(value) ? value : null;
    case "write": return ["hello_accepted","proof_sent"].includes(value) || /^wheel_(on|off|confirmed|busy|cancelled|write_failed|rejected|timeout)$/.test(value) ? value : null;
    case "audio": return /^(mic|echo)_(on|off|confirmed|busy|cancelled|write_failed|rejected|timeout)$/.test(value) ? value : null;
    case "btlogs": return /^(complete|cancelled|interrupted)\/(service|select|read|ping)\/([0-9]|[1-5][0-9]|6[0-4])\/[0-9]{1,5}$/.test(value) ? value : null;
    case "notify": return ["PC1","TB9","challenge"].includes(value) ? value : null;
    case "retry": return ["4","8","16"].includes(value) ? value : null;
    case "error":
      if(/^(V4_timeout|heartbeat_timeout|hello_no_reply|hello_rejected|write_timeout|prepare_timeout|proof_failed|protocol_mismatch|stop_timeout|wheel_timeout|wheel_rejected|indicator_timeout|log_timeout|display_timeout|device_stop|drive_failed|speed_invalid)$/.test(value)) return value;
      if(/^(early_gatt_disconnect|registration_disconnected|registration_or_prepare_failed|registration_timeout|control_busy|prepare_failed)$/.test(value)) return value;
      return /^(?:write(_hello|_proof|_heartbeat|_start)?|select|device_selected|gatt_connected|service_found|characteristics_found|notifications_enabled|ready|display_check|display_version|logs|display) (TimeoutError|NotFoundError|authentication|not_permitted|disconnected|busy|NetworkError|InvalidStateError|NotSupportedError|SecurityError|OperationError|UnknownError|AbortError|Error)$/.test(value) ? value : "通信エラー";
    default: return null;
  }
}

function createConnectionJournal(kind,{directory=path.join(os.homedir(),".aidiy","frontend_robo"),
                              limit=256*1024,clock=()=>performance.now()}={}) {
  if(!Object.hasOwn(readyAt,kind)) throw Error("機種が不正です");
  const file=path.join(directory,kind+"-connection.jsonl");
  let writes=Promise.resolve(), warned=false;
  function append(entry) {
    // 書き込みで応答期限を消費しない。並列の通知でもローテーションは直列化する。
    const line=JSON.stringify(entry)+"\n";
    writes=writes.then(async()=>{
      await fs.mkdir(directory,{recursive:true,mode:0o700});
      const stat=await fs.lstat(file).catch(e=>{if(e.code!=="ENOENT") throw e;});
      if(stat && (!stat.isFile() || stat.nlink!==1)) throw Error();
      if(stat && stat.size+Buffer.byteLength(line)>limit)
        await fs.rename(file,path.join(directory,kind+"-connection.prev.jsonl"));
      await fs.appendFile(file,line,{mode:0o600});
    }).catch(()=>{
      if(!warned) console.warn("接続ログを保存できません。");
      warned=true;
    });
  }
  function startBluetooth() {
    const start=clock();
    let code="BT",last,since=start,ended=false;
    function record(イベント,detail={},warning=false) {
      if(ended) return;
      const now=clock();
      append({時刻:localTimestamp(),レベル:warning?"WARNING":"INFO",機器名:"PC",イベント,通信:"BT",
        段階:code,経過ms:Math.round(now-start),
        ...(warning?{失敗箇所:code,直前確認:last,段階ms:Math.round(now-since)}:{}),...detail});
    }
    function step(key) {
      if(!Object.hasOwn(bt,key) || ended) return;
      const [next,event,confirmed]=bt[key];
      if(next!==code) since=clock();
      code=next;
      if(key==="ready") last=kind==="piecar" && last==="タイヤ設定応答" ? last : readyAt[kind];
      else if(confirmed) last=confirmed;
      record(event);
    }
    function bluetooth(stage,value) {
      const detail=btDiagnostic(stage,value);
      if(!detail || ended) return;
      if(["cancelled","select NotFoundError","select AbortError"].includes(detail)) record("選択中止");
      else if(stage==="pairing" && ["failed","timeout","mismatch","unavailable","unknown","busy","denied","rejected","authentication"].includes(detail))
        record("BT登録失敗",{理由:detail},true);
      else if(stage==="retry") record("再接続待ち",{再試行までms:Number(detail)*1000});
      else if(stage==="write" && detail.startsWith("wheel_") && kind!=="esp32dsp") {
        const failed=!/^wheel_(on|off|confirmed)$/.test(detail);
        if(detail==="wheel_confirmed" && code!=="READY") last="タイヤ設定応答";
        record(failed ? "BTタイヤ設定失敗" : "BTタイヤ設定",{結果:detail},failed);
      }
      else if(stage==="audio" && kind==="piecar") {
        const failed=!/_(on|off|confirmed)$/.test(detail);
        record(failed ? "BT音声設定失敗" : "BT音声設定",{結果:detail},failed);
      }
      else if(stage==="btlogs" && kind==="piecar" && code==="READY") {
        const [result,action,page,gap]=detail.split("/");
        const 処理={service:"特性取得",select:"ページ指定",read:"読み出し",ping:"通信確認"}[action];
        const イベント={complete:"BTログ取得完了",cancelled:"BTログ取得取消",interrupted:"BTログ取得中断"}[result];
        record(イベント,{処理,ページ:Number(page),最大確認間隔ms:Number(gap)},result==="interrupted");
      }
      else if(stage==="error" || detail==="gatt_disconnected") record("BT通信失敗",{理由:detail},true);
      else if(stage!=="disconnect") step(detail);
    }
    function end() {
      record(code==="READY"?"切断":"接続終了");
      ended=true;
    }
    record("接続開始");
    return {step,bluetooth,end};
  }
  return {append,startBluetooth,flush:()=>writes};
}

// 操作画面が選べるのは定型イベントだけ。ファイル名と対象機種はメイン側で確定する。
function installBluetoothLog({kind,win,ipcMain,trusted},journal=createConnectionJournal(kind)) {
  let trace;
  function close() { trace?.end(); trace=null; }
  ipcMain.on("BT記録",(event,stage,value)=>{
    if(!trusted(event)) return;
    if(stage==="end") return close();
    if(!btDiagnostic(stage,value)) return;
    if(stage==="connect" && (value==="select" || value==="device_selected"))
      trace ??= journal.startBluetooth();
    trace?.bluetooth(stage,value);
  });
  win.on("closed",close);
}
module.exports={createConnectionJournal,btDiagnostic,installBluetoothLog,localTimestamp};
