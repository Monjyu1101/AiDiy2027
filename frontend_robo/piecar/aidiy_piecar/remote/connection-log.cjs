"use strict";
const {performance}=require("node:perf_hooks");
const {createConnectionJournal,btDiagnostic,localTimestamp}=require("../../../desktop/connection-log.cjs");

// キーは固定イベント、値は次に待っている処理、イベント名、確認できたこと。
const wifi={
  prepared:["PC","接続準備完了"], prepareRadio:["PC","Windows無線準備開始"],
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
  "WFD_PREPARE_TIMEOUT","WFD_DISCOVERY_TIMEOUT","WFD_CONNECT_TIMEOUT","WFD_PAIRING_HANDLER","WFD_CHANNEL_UNSTABLE","WFD_NOT_PAIRABLE","WFD_LINK_TIMEOUT","WFD_LINK_EMPTY",
  "WFD_NOT_FOUND","WFD_SCAN_TIMEOUT","WFD_WATCH_FAILED","WFD_PAIRING_TIMEOUT","WFD_PAIRING_BUSY","WFD_PAIRING_REJECTED",
  "WFD_PAIRING_CANCELED","WFD_MULTIPLE_MATCHES","WFD_NO_VIRTUAL_ADAPTER","WFD_PEER_CHANGED","WFD_NO_IP",
  "WFD_MULTIPLE_ENDPOINTS","WFD_REGISTRATION_FAILED","WFD_TIMEOUT","WFD_ORDER","WFD_EXIT",
  "WFD_AUTHENTICATION_TIMEOUT","WFD_AUTHENTICATION_FAILURE","ECONNREFUSED","EHOSTUNREACH","ENETUNREACH",
  "ETIMEDOUT","EADDRNOTAVAIL","ECONNABORTED","ECONNRESET","EPIPE","TLS_TIMEOUT","AUTH_CLOSED","CONTROL_TIMEOUT",
  "SYNC_REJECTED","PROGRAM_REJECTED","PROTOCOL_REJECTED","LINK_LOST",
]);
const repeatReasons=new Set([
  "通信復旧待ち","音声停止","再開取消",
  "チェック解除","指令変更","音声指令","停止操作","手動操作","画面操作","画面離脱","切断","接続変更","操縦切替","解析切替","機器休止","初期化",
  "判定失敗","無音","停止判定","実行未確認","実行条件","車体準備中","保護停止","自律操縦待ち","操作権限なし",
  "観測待ちタイムアウト","認証未確認","探索準備待ち","対象外","指令不一致","応答期限切れ","車体応答未確認","確認待ち","処理失敗",
]);
const operations=new Set(["左回転","右回転","前進","後退","左折","右折","停止","状態確認","測距","Codex"]);
const audioPhases=new Set(["音声認識中","音声指示を確認中","車体を確認中","音声合成中","車体再生"]);
const duration=ms=>Number.isSafeInteger(ms) && ms>=0 && ms<=120000 ? ms : undefined;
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
      if(!ended && (key==="linkRadio" && code==="GO" ||
          key==="sessionRadio" && !["PC","SCAN","RADIO","PAIR","GO"].includes(code))) {
        const n=data.channel;
        if(Number.isInteger(n) && n>=-2 && n<=233)
          record(key==="linkRadio"?"参加中の通常Wi-Fi変化":"IP応答後の通常Wi-Fi変化",n>0 ? {観測チャンネル:n} :
            {観測状態:n===0?"未接続":n===-2?"変化中":"取得不可"});
        return;
      }
      if(!Object.hasOwn(wifi,key) || ended) return;
      const [next,event,confirmed]=wifi[key];
      if(next!==code || key==="pairing" || key==="prepareRadio") since=clock();
      code=next;
      if(confirmed) last=confirmed;
      const fields={};
      if(key==="link" && typeof data.saved==="boolean") fields.参加条件=data.saved?"Windows保存済み":"クライアント指定";
      if(key==="search") {
        channel=radioState=last=undefined;
        if(typeof data.watch==="boolean") fields.検索方法=data.watch?"DeviceWatcher":"FindAllAsync";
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
    // アプリ層の音声・制御・反復と通信断を同じ時系列で追う。
    // 接続段階、直前確認、通信期限は変更しない。自由文・音声・画像は保存しない。
    function pilot(event,data={}) {
      if(ended || code!=="READY") return;
      if(event==="判定" && (operations.has(data.操作) || ["無音","対象外","会話","見守り"].includes(data.操作)) &&
          ["音声","テキスト","反復"].includes(data.入力方法)) {
        record("AI判定",{操作:data.操作,入力方法:data.入力方法,所要ms:duration(data.所要ms),
          ...(["指令不一致","判定対象外","操作と発話の不一致"].includes(data.確認理由) ? {確認理由:data.確認理由} : {}),
          ...(Number.isInteger(data.指定速度) && data.指定速度>=1 && data.指定速度<=100 ? {指定速度:data.指定速度} : {}),
          ...(Number.isFinite(data.操縦秒数) && data.操縦秒数>=.5 && data.操縦秒数<=1 ? {操縦秒数:data.操縦秒数} : {}),
          ...([data.左輪推力,data.右輪推力].every(n=>Number.isFinite(n) && Math.abs(n)<=1) ?
            {左輪推力:data.左輪推力,右輪推力:data.右輪推力} : {}),
          ...(["high","persistent"].includes(data.推論レベル) ? {推論レベル:data.推論レベル} : {}),
          画像添付:data.画像添付===true,履歴あり:data.履歴あり===true,...(data.途中依頼===true ? {途中依頼:true} : {})});
      }
      if(["音声合成","探索のひとこと"].includes(event) && typeof data.受理==="boolean") record(event,{受理:data.受理});
      if(event==="測距結果" && Number.isInteger(data.測距点数) && data.測距点数>=1 && data.測距点数<=19 &&
          Number.isInteger(data.有効点数) && data.有効点数>=0 && data.有効点数<=data.測距点数)
        record(event,{測距点数:data.測距点数,有効点数:data.有効点数});
      if(event==="表情" && typeof data.受理==="boolean" && typeof data.表情==="string" &&
         /^[⭕Xxー➡⬅⬆⬇v^><]{2}$/u.test(data.表情)) record(event,{表情:data.表情,受理:data.受理});
      if(event==="操作結果" && operations.has(data.操作) && typeof data.確認済み==="boolean")
        record("AI操作結果",{操作:data.操作,確認済み:data.確認済み,理由:repeatReasons.has(data.理由)?data.理由:undefined});
      if(event==="車体応答" && ["停止","前進","後退","左回転","右回転","左折","右折"].includes(data.方向))
        record("AI操縦応答",{方向:data.方向,
          ...(typeof data.車輪有効==="boolean" ? {車輪有効:data.車輪有効} : {}),
          ...([data.左輪,data.右輪].every(n=>Number.isFinite(n) && Math.abs(n)<=100) ?
            {左輪出力率:data.左輪,右輪出力率:data.右輪} : {})});
      const n=data.番号;
      if(Number.isInteger(n) && n>0 && n<=0xffffffff) {
        if(event==="音声割込" && Number.isInteger(data.音声番号) && data.音声番号>0 && data.音声番号<=0xffffffff)
          record(event,{発話番号:n,音声番号:data.音声番号,音声ms:duration(data.音声ms),送信後ms:duration(data.送信後ms)});
        if((event==="音声解析開始" || event==="短音除外") && data.送信先==="OpenAI")
          record(event,{発話番号:n,送信先:data.送信先,音声ms:duration(data.音声ms),...(data.途中依頼===true ? {途中依頼:true} : {})});
        if(event==="音声解析終了" && ["応答なし","処理失敗","次の発話"].includes(data.理由))
          record(event,{発話番号:n,処理:audioPhases.has(data.段階)?data.段階:"詳細不明",理由:data.理由});
        if(event==="音声再生結果" && ["AI自律","通知","切替案内","音声合成"].includes(data.種別) && typeof data.完了==="boolean")
          record(event,{音声番号:n,種別:data.種別,音声ms:duration(data.音声ms),完了:data.完了});
      }
      if(event==="反復継続" && typeof data.有効==="boolean") record(event,{有効:data.有効});
      if(event==="反復開始") record(event);
      if(["反復再観測","反復保留"].includes(event) && repeatReasons.has(data.理由)) record(event,{理由:data.理由});
      if(event==="反復割込" && operations.has(data.操作)) record(event,{操作:data.操作});
      if(event==="反復依頼" && (operations.has(data.操作) || ["会話","見守り"].includes(data.操作)))
        record(event,{操作:data.操作});
      if(event==="反復待機") record(event,{理由:repeatReasons.has(data.理由)?data.理由:"詳細不明"});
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
    return {step,pilot,failure,end,reset,connectionDeadline};
  }
  return {start,flush};
}

module.exports={createConnectionLog,btDiagnostic,failureCode};
