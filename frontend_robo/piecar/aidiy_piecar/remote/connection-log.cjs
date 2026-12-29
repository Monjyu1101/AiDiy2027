"use strict";
const {performance}=require("node:perf_hooks");
const {createConnectionJournal,btDiagnostic,localTimestamp}=require("../../../desktop/connection-log.cjs");

// キーは固定イベント、値は次に待っている処理、イベント名、確認できたこと。
const wifi={
  search:["SCAN","車体検索"], settle:["RADIO","無線安定待ち","車体検出"], roaming:["RADIO","通常Wi-Fi変化"],
  radio:["RADIO","通常Wi-Fi確認"], pairing:["PAIR","Windows登録開始"], peer:["PAIR","登録照合済み","登録照合"],
  link:["GO","グループ参加開始"], ip:["IP","アドレス取得開始","グループ参加"],
  "IP取得":["TCP","IP取得","IP取得"], "TCP接続待ち":["TCP","TCP接続待ち"],
  "TCP接続":["TLS","TCP接続","TCP接続"], "TLS接続":["AUTH","TLS接続","TLS接続"],
  sync:["SYNC","更新照合開始","制御応答"], upload:["SYNC","制御プログラム転送開始"],
  load:["LOAD","機器準備待ち","更新照合"], app:["LOAD","アプリ転送開始","アプリ転送要求"],
  devices:["LOAD","機器一覧取得開始","制御認証"], video:["VIDEO","映像接続開始","機器一覧取得"],
  "制御接続":["READY","制御接続","制御接続"],
  "映像表示":["READY","映像表示","映像表示"], "更新確定確認":["READY","更新確定確認","更新確定確認"],
};
// 表示文や OS エラーをそのまま残さず、切断の発生箇所を識別する。
const disconnectReasons=new Map([
  ["PCの定期送信が遅延・停止","PC_SYNC_DELAYED"], ["制御の応答なし・停止","CONTROL_TIMEOUT"],
  ["制御の応答が不正・停止","CONTROL_INVALID"], ["通信確認または車体の応答が不正・停止","CONTROL_INVALID"],
  ["制御の通信エラー・停止","CONTROL_ERROR"], ["制御の接続終了・停止","CONTROL_CLOSED"],
  ["映像の応答なし・停止","VIDEO_TIMEOUT"], ["映像データが不正・停止","VIDEO_INVALID"],
  ["映像の通信エラー・停止","VIDEO_ERROR"], ["映像の接続終了・停止","VIDEO_CLOSED"],
  ["Wi-Fi Direct終了・停止","WFD_EXIT"],
]);
const reasons=new Set([
  "WFD_DISCOVERY_TIMEOUT","WFD_CONNECT_TIMEOUT","WFD_PAIRING_HANDLER","WFD_CHANNEL_UNSTABLE","WFD_NOT_PAIRABLE","WFD_LINK_TIMEOUT","WFD_LINK_EMPTY",
  "WFD_NOT_FOUND","WFD_SCAN_TIMEOUT","WFD_PAIRING_TIMEOUT","WFD_PAIRING_BUSY","WFD_PAIRING_REJECTED",
  "WFD_PAIRING_CANCELED","WFD_MULTIPLE_MATCHES","WFD_NO_VIRTUAL_ADAPTER","WFD_PEER_CHANGED","WFD_NO_IP",
  "WFD_MULTIPLE_ENDPOINTS","WFD_REGISTRATION_FAILED","WFD_TIMEOUT","WFD_ORDER","WFD_EXIT",
  "WFD_AUTHENTICATION_TIMEOUT","WFD_AUTHENTICATION_FAILURE","ECONNREFUSED","EHOSTUNREACH","ENETUNREACH",
  "ETIMEDOUT","EADDRNOTAVAIL","ECONNRESET","EPIPE","TLS_TIMEOUT","AUTH_CLOSED","CONTROL_TIMEOUT",
  "SYNC_REJECTED","PROGRAM_REJECTED","PROTOCOL_REJECTED","LINK_LOST",
]);
function failureCode(error) {
  const code=error?.diagnosis ?? error?.code;
  if(typeof code!=="string" || code.length>80) return "詳細不明";
  if(reasons.has(code) || /^WFD_(?:LINK_FAILED|HRESULT)_[0-9A-F]{8}$/.test(code)) return code;
  if(/^WFD_PAIRING_RESULT_(Failed|RemoteDeviceHasAssociation|TooManyConnections|NotReadyToPair|AccessDenied|AuthenticationNotAllowed|HardwareFailure|NoSupportedProfiles|ProtectionLevelCouldNotBeMet|InvalidCeremonyData|RequiredHandlerNotRegistered)$/.test(code)) return code;
  if(/^(ERR_TLS_CERT_|CERT_|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_(VERIFY_LEAF_SIGNATURE|GET_ISSUER_CERT))/.test(code)) return "証明書照合失敗";
  return "詳細不明";
}

function createConnectionLog({clock=()=>performance.now(),...options}={}) {
  const {append,startBluetooth,flush}=createConnectionJournal("piecar",{clock,...options});
  function start(通信) {
    if(通信==="BT") return startBluetooth();
    if(通信!=="Wi-Fi") throw Error("接続方式が不正です");
    const start=clock();
    let code="PC", last, since=start, channel, radioState, ended=false, deadline;
    function record(イベント,detail={},warning=false) {
      if(ended) return;
      const now=clock();
      append({時刻:localTimestamp(),レベル:warning?"WARNING":"INFO",機器名:"PC",イベント,通信,
        段階:code,経過ms:Math.round(now-start),通常WiFiチャンネル:channel,通常WiFi:radioState,
        接続残りms:deadline===undefined ? undefined : Math.max(0,Math.floor(deadline-now)),
        ...(warning?{失敗箇所:code,直前確認:last,段階ms:Math.round(now-since)}:{}),...detail});
    }
    function step(key,data={}) {
      if(!Object.hasOwn(wifi,key) || ended) return;
      const [next,event,confirmed]=wifi[key];
      if(next!==code || key==="pairing") since=clock();
      code=next;
      if(confirmed) last=confirmed;
      const fields={};
      if(key==="search") {
        channel=radioState=last=undefined;
        if(Number.isInteger(data.attempt) && data.attempt>=1 && data.attempt<=10) fields.検索回=data.attempt;
      }
      if(key==="radio" || key==="roaming") {
        channel=radioState=undefined;
        if(Number.isInteger(data.channel) && data.channel>0 && data.channel<=233) channel=data.channel;
        else radioState=data.channel===0?"未接続":data.channel===-2?"変化中":"取得不可";
      }
      if(key==="制御接続" || key==="更新確定確認") {
        if(["testing","same","current","skipped","rollback","updated"].includes(data.版)) fields.版=data.版;
        for(const k of ["アプリ","制御"]) {
          if(typeof data[k]==="string" && /^[0-9a-f]{8}$/.test(data[k])) fields[k]=data[k];
        }
      }
      if(key==="TCP接続待ち") {
        fields.理由=failureCode({code:data.結果});
        if(Number.isSafeInteger(data.所要ms) && data.所要ms>=0) fields.所要ms=data.所要ms;
        if(Number.isInteger(data.再試行までms) && data.再試行までms>0 && data.再試行までms<=2000) fields.再試行までms=data.再試行までms;
        if(Number.isInteger(data.試行) && data.試行>=1 && data.試行<=6) fields.試行=data.試行;
      }
      record(event,fields);
      if(next==="READY") deadline=undefined;
    }
    function failure(error,waitMs) {
      const retry=[6000,17000].includes(waitMs);
      const 理由=failureCode(error);
      if(理由==="WFD_DISCOVERY_TIMEOUT") code="SCAN";
      else if(理由==="WFD_NOT_PAIRABLE") {code="PAIR";last="車体検出";}
      else if(理由==="SYNC_REJECTED") code="SYNC";
      else if(理由==="PROGRAM_REJECTED") code="LOAD";
      record("接続失敗",{理由,...(retry?{再検索までms:waitMs}:{})},true);
      ended=!retry;
    }
    function end(lost=false,timing) {
      const fields={};
      if(code==="READY" && timing) {
        for(const k of ["同期経過ms","最大同期間隔ms","応答経過ms","最大応答間隔ms"]) {
          if(Number.isSafeInteger(timing[k]) && timing[k]>=0) fields[k]=timing[k];
        }
        if(typeof timing.ログ取得中==="boolean") fields.ログ取得中=timing.ログ取得中;
      }
      if(lost) record("通信切断",{理由:disconnectReasons.get(lost) ?? "LINK_LOST",...fields},true);
      else record(code==="READY"?"切断":"接続終了",fields);
      ended=true;
    }
    function reset(restart=false) {
      channel=radioState=last=undefined;
      code="SCAN";
      since=clock();
      record(restart?"更新受領後の再検索":"登録先の再検索");
    }
    record("接続開始");
    function connectionDeadline(value) {
      if(deadline===undefined && Number.isFinite(value)) deadline=value;
    }
    return {step,failure,end,reset,connectionDeadline};
  }
  return {start,flush};
}

module.exports={createConnectionLog,btDiagnostic,failureCode};
