// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { 操作表示を作成 } from './操作表示.mjs'
import { ログを作成 } from '../ログ/ログ状態.mjs'
import { テキスト操作を作成 } from '../テキスト入力/テキスト状態.mjs'
import { 機器操作を作成 } from '../機器更新/機器更新状態.mjs'

export function 初期状態() {
  return {
    接続: {
      BT: false, 完了: false, 設定非表示: true, 初期化不可: true, ログ不可: true,
      案内: '接続方式を選び、接続を押してください', 切断表示: '切断', 方向不可: true,
      速度: 1, 速度不可: true, 速度一覧: [],
    },
    機能: {}, 自律: { 開始非表示: true }, 追跡: { 枠非表示: true },
    指令: { 本文: '', 返答: '', 送信不可: true },
    機器: { 表示中: false, 処理中: false, 非表示: true, 一覧: [] },
    // ログパネルの初回描画は機器ドライバーを初期化する onMounted より前。
    ログ: { 行: [] }, 制限中: false,
  }
}

export function リモコンを作成(画面, {
  PieCarSonar, PieCarWheels, RoboLogs, Bluetooth, 機器を選ぶ, 入力欄, 選択, reviewDialog,
}, host = globalThis) {
  const { window, document, navigator, performance, Image, setTimeout, clearTimeout, createPieCarSpeaker,
    drawPieCarAudio, createExternalCamera, createRoboReconnect, createRoboMotionTimer, createRoboHold } = host
  const { 接続, 機能, 自律, 追跡, 指令, 機器, ログ } = 画面
  const 購読解除 = []
  const 監視 = (対象, 名前, 処理) => {
    対象.addEventListener(名前, 処理)
    購読解除.push(() => 対象.removeEventListener(名前, 処理))
  }
  let 終了済み = false

  // カメラ・ソナー・操縦ボタンは同一機種の Bluetooth と Wi-Fi で切り替えて使う。
  // Bluetooth ドライバーが保持する要素は、切替や再接続で作り直さない。
  const api=window.piecar;
  const desktop=window.リモコン;
  const get=id=>document.getElementById(id);
  const { 速度表示, 接続解除, BT表示 } = 操作表示を作成(接続, 機能, PieCarWheels);
  let connected=false, busy=false, frame=0, accepted=0, url, timer, generation=0, speed=1, stale=false;
  const videoTimeout = 950;
  const wifiRecovery=createRoboReconnect();
  let recovering=false;
  let external = false;
  let btMode=false, bt, readingLog=false, btEcho="";
  const echoNames={OFF:"オフ",START:"準備中",ON:"待機中",REC:"録音中",PLAY:"再生中",ERROR:"利用不可"};
  const echoState=()=>btMode ? echoNames[btEcho] : audioState?.echo;
  const echoOn=()=>!!echoState() && !["オフ","未接続"].includes(echoState());
  let echoEnabled=false,echoChanging=false,echoPending=false,echoFailed=false,echoObserved=false,echoEpoch=0;
  // 入力の初期状態は接続方式に関係なく共通。機器の選択だけをこのPCに保存する。
  const mediaPrefs={"車載カメラ":true,"マイク":true};
  let mediaChanging=false,btConnected=false;
  // 通常起動はオン。実車試験用の --wheels-off はこの起動だけ両方式でオフから始める。
  let wheels=window.location?.search!=="?wheels=off",wheelChanging=false,wheelEpoch=0;
  async function changeWheels(event) {
    if(!event.isTrusted || 機能.車輪変更不可 || document.hidden || !document.hasFocus()) return mediaUi();
    wheels=機能.車輪;
    if(!connected && !btConnected) return mediaUi();
    const bluetooth=btMode,epoch=++wheelEpoch;
    wheelChanging=true;
    mediaUi();
    try {
      if(!await (bluetooth ? bt.setWheels(wheels) : api.wheels(wheels))) throw Error();
    } catch {
      if(epoch!==wheelEpoch) return;
      // オフ未確認のまま操縦を続けない。次の接続でもオフの応答を待つ。
      wheels=false;
      const reason="車輪の切り替えを確認できず切断しました。車体の停止を確認してください";
      if(bluetooth) bt.close(reason);
      else await reset(reason);
    } finally {
      if(epoch===wheelEpoch) {
        wheelChanging=false;
        mediaUi();
        if(bluetooth) bt.redraw();
        else render();
      }
    }
  }
  for(const device of Object.keys(mediaPrefs)) {
    try { mediaPrefs[device]=window.localStorage?.getItem("piecar."+device)!=="off"; } catch {}
  }
  function mediaUi() {
    機能.車輪=wheels;
    機能.車輪変更不可=busy || wheelChanging || changing || mediaChanging || echoChanging || 機器.表示中 ||
      initializing || testing || readingLog || (btMode && !btConnected) || locked;
    機能.車載カメラ = mediaPrefs.車載カメラ;
    機能.マイク = mediaPrefs.マイク;
    const disabled = busy || changing || mediaChanging || audioModeChanging || echoChanging ||
      readingLog || 機器.表示中 || initializing || testing || btMode && !btConnected;
    機能.カメラ変更不可 = disabled || locked && !mediaPrefs.車載カメラ;
    機能.マイク変更不可 = disabled || locked && !mediaPrefs.マイク;
  }
  async function switchMedia(event,device) {
    const next=機能[device],previous=mediaPrefs[device];
    const disabled = device === "車載カメラ" ? 機能.カメラ変更不可 : 機能.マイク変更不可;
    if(!event.isTrusted || disabled || document.hidden || !document.hasFocus()) return mediaUi();
    const session=generation,bluetooth=btMode,camera=device==="車載カメラ";
    if(!next) pauseRepeat();
    mediaChanging=true;
    mediaPrefs[device]=next;
    mediaUi();
    if(!next && camera && !bluetooth) {clear();accepted=0;stale=false;}
    if(!next && !camera) {speaker.close();speakerUi();}
    try {
      if(bluetooth) {
        if(camera && !bt.setCamera(next)) throw Error();
        if(!camera && !await bt.setMicrophone(next)) throw Error();
      } else if(connected) {
        if(drive.active) {held.clear();drive.cancel();reduced=false;}
        if(!await api.media(device,next)) throw Error();
      }
      if(session!==generation || bluetooth!==btMode) return;
      // 標準の機器休止・再開時には全動作が停止する。操縦は再開せず音声の設定だけを戻す。
      if(!camera || !bluetooth) echoPending=echoEnabled;
      if(camera && !next) pilotOnConnect=false;
      try { window.localStorage?.setItem("piecar."+device,next ? "on" : "off"); } catch {}
      featureMessage="";
    } catch {
      if(session!==generation || bluetooth!==btMode) return;
      mediaPrefs[device]=previous;
      featureMessage=device+"の切り替えを確認できません";
      if(bluetooth && !next) bt.close();
      else if(connected && !next) await reset(featureMessage);
    } finally {
      mediaChanging=false;
      mediaUi();
      if(btMode) {speakerUi();trackingUi();} else render();
      if(btMode && !camera) syncEcho();
    }
  }
  const speaker=createPieCarSpeaker();
  let audioState, graphEmpty=false;
  function speakerUi() {
    const bluetooth=btMode || !!接続.BT;
    機能.再生不可=bluetooth || !mediaPrefs.マイク || (connected && !audioState?.mic);
    機能.PC再生=!bluetooth && mediaPrefs.マイク && speaker.enabled;
    機能.再生注意=!!audioState?.mic && (audioState.failed || (speaker.enabled && speaker.failed));
    機能.再生表示=connected && !audioState?.mic ? "—" : "";
    const audio=bluetooth ? null : audioState;
    const empty=!audio?.inputBars && !audio?.outputBars;
    if(!empty || !graphEmpty) drawPieCarAudio(get("audio-graph"),audio);
    graphEmpty=empty;
    機能.再生説明=bluetooth ? "PC再生は Wi-Fi Direct 接続で利用できます" :
      !mediaPrefs.マイク ? "車載マイクはオフです" :
      !connected ? "Wi-Fi 接続時に車載マイクの音をPCで再生します" :
      audioState?.closed ? "音声接続が終了しました。車体を再接続してください" :
      !audioState?.mic ? "車載USBマイクが未接続または準備中です" :
      speaker.enabled && speaker.failed ? "PCで再生できません。OFFにしてからONに戻してください" :
      "車載マイクのPC再生を切り替えます。"+(audioState.failed ? "音声の返送に失敗しました" :
        audioState.speaker ? "PC再生をオフにしても音声解析とグラフ表示は続きます" : "車載USBスピーカーは未接続です");
  }
  function toggleSpeaker(event) {
    if(event.isTrusted && !機能.再生不可) {
      speaker.toggle();
      if(connected && !btMode) void changePreference("PC再生",speaker.enabled);
    }
    speakerUi();
  }
  購読解除.push(api.音声受信((pcm,at)=>{
    if(connected && !btMode && !initializing && mediaPrefs.マイク) speaker.play(pcm,at);
  }));
  function showBluetoothSettings() {
    接続.設定非表示=!desktop.Bluetooth設定 || !接続.BT || 接続.方式固定;
  }
  function bluetoothSettings(event) {
    if(event.isTrusted && !接続.設定非表示) desktop.Bluetooth設定();
  }
  function connectionState(ready, waiting, resetReady, logReady) {
    btConnected=btMode && ready;
    mediaUi();
    接続.方式固定=ready||waiting;
    showBluetoothSettings();
    接続.完了=ready;
    接続.初期化不可=!ready || !resetReady || readingLog;
    接続.ログ不可=!ready || !logReady || readingLog;
    接続.ログ説明=!ready ? "接続後、車体の停止中に取得できます" :
      btMode ? "Bluetooth で起動と接続の履歴を取得" : "Wi-Fi Direct で測定の詳細を含む履歴を取得";
  }
  function selectTransport(bluetooth) {
    if (connected || busy || btMode) return;
    接続.BT=bluetooth;
    showBluetoothSettings();
    if(bluetooth) pauseRepeat();
    speakerUi();
    trackingUi();
    機能.通信方式=bluetooth ? "Bluetooth LE" : "Wi-Fi Direct";
    接続.案内=bluetooth ? "接続を押して AiDiy PieCar BT を選んでください" :
      "接続を押すと登録済みの車体を検索します";
  }
  function sessionMessage(text) {
    接続.状態=text;
  }
  function releaseBluetooth() {
    ++wheelEpoch;
    wheelChanging=false;
    desktop.PieCarBT終了?.();
    btMode=btConnected=false;
    btEcho="";
    resetEcho();
    cancelLogRead();
    接続.BT使用中=false;
    接続解除();
    render();
  }
  function connectBluetooth() {
    if (connected || busy || btMode) return;
    if (!navigator.bluetooth) {
      接続.案内="Bluetooth を利用できません";
      return;
    }
    const preset={speed,external};
    selectCamera(false);
    btMode=true;
    resetEcho();
    trackingUi();
    接続.BT使用中=true;
    機能.通信方式="Bluetooth LE";
    get("photo-status").textContent="BT 接続中";
    try {
      // requestDevice はクリックの中で呼ぶ。選択中から切断まで Wi-Fi 操作を受け付けない。
      if (!bt) {
        bt=Bluetooth().setupPage(document,navigator.bluetooth,{
          dual:{panel:BT表示, active:()=>btMode,camera:()=>mediaPrefs.車載カメラ,released:releaseBluetooth,lost:()=>{btEcho="";resetEcho();cancelLogRead();trackingUi();},proof:api.btProof,report:sessionMessage,
            reconnected:()=>logPanel.再接続(),
            microphone:()=>mediaPrefs.マイク,wheels:()=>wheels,
            echoState:state=>{if(btMode) {btEcho=state;trackingUi();syncEcho();}},
            state:({ready,available,busy,failed})=>{
              const changed=btConnected!==ready;
              if(btConnected && !ready) speed=1;
              connectionState(ready,true,available&&!busy&&!failed,available&&!busy);
              if(changed) {trackingUi();if(ready) syncEcho();}
              if (ready) sessionMessage(接続.案内);
            }},
          record:api.btLog,readMotorPower:desktop.PieCar速度,pairSelected:desktop.PieCar認証,
          cancelPairing:desktop.PieCar認証中止,
          requestDevice:options=>機器を選ぶ(navigator.bluetooth,options),
        });
      }
      return bt.connect(preset);
    } catch {
      接続.案内="Bluetooth を開始できません";
      releaseBluetooth();
    }
  }
  const pcCamera = createExternalCamera({
    video:get("pc-image"), device:get("pc-device"), status:get("pc-status"),
    hint:get("pc-hint"), placeholder:get("pc-placeholder"), timeout:videoTimeout,
    changed() {
      if (drive.active && !videoReady()) stop();
      else render();
    },
  });
  const onboardReady = () => mediaPrefs.車載カメラ && !!url && !stale && performance.now()-accepted < videoTimeout;
  const videoReady = () => mediaPrefs.車載カメラ && !!url && (!external || pcCamera.fresh());
  const motionKeys={ArrowUp:"前進",ArrowDown:"後退",ArrowLeft:"左折",ArrowRight:"右折",
    KeyW:"前進",KeyS:"後退",KeyA:"左折",KeyD:"右折",KeyQ:"左回転",KeyE:"右回転"};
  const programs={testing:"車体アプリ確認中・停止",updated:"車体アプリ更新済み",same:"車体アプリ一致",
    current:"車体アプリ",rollback:"更新失敗・確定済みの内容に復旧",skipped:"更新保留"};
  let testing=false, driveMode=false, sensorWait=false, warning="", warningUntil=0, appNote="";
  let initAvailable=false, initializing=false, initReport="";
  const 機器操作 = 機器操作を作成(機器, { render, stop }, host);
  let sonarState, pointing=false, reduced=false;
  let tracking=null, changing=false, point=0, featureEpoch=0, featureMessage="";
  let pilotOnConnect=false;
  let followFaces=true, analyzeGestures=true, gestureChanging=false;
  // 画面の選択と操縦開始は別。機器の準備中や再接続でも、選択だけを保持する。
  let audioMode="AI自律", audioModeChanging=false;
  let autonomyReady=null, autonomyTimer;
  const repeatDisconnected="接続が切れたため反復を停止しました。再接続後は自律操縦を有効にして、新しい指令を送ってください。";
  const repeatRecovering="反復の目的を保持しています。同じ車体への再接続後、停止と最新の観測を確認して続けます。";
  let repeatEnabled=false, repeatActive=false, repeatChanging=false, repeatReason="";
  let extendedRecovery=false;
  const repeatSelected=()=>repeatEnabled && audioMode==="AI自律" && !btMode && !接続.BT;
  const waitingForRepeat=()=>repeatSelected() && repeatReason==="通信復旧待ち";
  function pauseRepeat(localSelection=false) {
    // 接続後はメイン側で停止操作と同時に取り消す。接続前の調査中も次の依頼を止められる。
    if((!connected || localSelection) && (repeatEnabled || repeatChanging)) void api.pauseRepeat().catch(()=>{});
  }
  購読解除.push(api.反復状態((on,active,reason)=>{
    repeatEnabled=on===true;
    repeatActive=repeatEnabled && active===true;
    repeatReason=repeatEnabled && reason || "";
    if(extendedRecovery && !waitingForRepeat()) void reset("反復の再接続を中止しました");
    if(repeatReason==="切断" && repeatSelected()) showAnswer(repeatDisconnected);
    if(repeatReason==="通信復旧待ち" && repeatSelected()) showAnswer(repeatRecovering);
    if(repeatReason==="再開取消") {pilotOnConnect=false;showAnswer("反復の自動再開を取り消しました。");}
    trackingUi();
  }));
  async function changeRepeat(event) {
    const next=自律.反復;
    if(!event.isTrusted || 自律.反復不可 || document.hidden || !document.hasFocus()) return trackingUi();
    repeatChanging=true;
    trackingUi();
    try {
      if(!await api.repeat(next)) showAnswer("反復継続を切り替えられません。");
    } catch { showAnswer("反復継続の状態を確認できません。"); }
    finally { repeatChanging=false;trackingUi(); }
  }
  const テキスト = テキスト操作を作成(指令, { 入力欄, 選択, reviewDialog,
    判定() {
      const bluetooth = btMode || 接続.BT;
      const autonomous = audioMode === "AI自律";
      const 送信可 = !bluetooth && autonomyReady && !busy && !changing && !audioModeChanging &&
        !mediaChanging && !initializing && !locked && !機器.表示中 && !testing;
      return {
        generation, bluetooth, connected, autonomous, autonomyReady, repeat: repeatSelected(), repeatActive,
        mic: mediaPrefs.マイク, 送信可,
        例文可: 送信可 && !repeatChanging && !repeatActive && connected && autonomous &&
          automatic() && tracking.voiceOnly && !tracking.holding && voiceReady() && !external && videoReady(),
        確認不可: bluetooth || busy || !!drive.active || pointing || 機器.表示中,
        保存不可: automatic() || !!drive.active || !!sonarState?.角度変更中,
      };
    },
  }, host);
  const showAnswer = テキスト.返答;

  function voiceIssue() {
    if(!mediaPrefs.車載カメラ) return "車載カメラがオフ";
    if(autonomyReady===null) return "共有ログインを確認中";
    if(!autonomyReady) return "共有ログイン・音声環境を確認";
    if(connected) {
      if(audioState?.closed) return "音声切断・再接続が必要";
      if(mediaPrefs.マイク && !audioState?.mic) return "車載マイクを確認";
      if(!audioState?.speaker) return "スピーカーを確認";
    }
    return "";
  }
  const voiceReady=()=>!voiceIssue();
  const pilotHelp="顔追従中だけ顔を検出します。顔へ約60 cmまで接近し、見失うと左右を探索して低速巡回します。ジェスチャー操作中は左右の指差しで距離計が向きを変え、2 秒で正面に戻ります。上で微速後退、下で微速前進です。後方センサーはありません。停止で解除します";
  const automatic=()=>tracking?.automatic===true;
  const pilotGuard=()=>audioMode==="AI自律" ? tracking?.voice : tracking;
  // 測距の各点で「指令待ち」に戻さない。車体の駆動音除外（停止後400ms）に
  // 合わせた声掛けの目安で、操作やマイクの有効・無効には使わない。
  let micWaitUntil=0;
  function micPause() {
    if(tracking?.voice?.scanning) return "測距中";
    return performance.now()<micWaitUntil ? "駆動音を除外中" : "";
  }
  function micHint() {
    if(audioState?.buffering) return "音を検出・聞き取り中";
    if(audioState?.shortInterruption) return "短い音で再生停止・指令なし";
    const pause=micPause();
    if(pause) return pause+(pause==="測距中" ? "・声かけは正面に戻ってから" : "・少しお待ちください");
    return audioState?.playing ? "再生中は「ねえ、ちょっと聞いて」から" : "";
  }
  function aiMessage() {
    if(!automatic() || audioMode==="オフ") return "";
    if(!mediaPrefs.マイク) return tracking?.holding ? "" : "テキスト操作";
    if(audioMode==="AI自律" && !autonomyReady) return "AI自律・OAuthを確認";
    if(!audioState?.mic || !audioState.speaker || audioState.closed) return audioMode+"利用不可";
    if(repeatEnabled && audioMode==="AI自律") {
      if(audioState.failed) return "OpenAIの音声処理に失敗しました";
      return "OpenAI・"+(audioState.playing ? "車体で再生中" : audioState.phase || (audioState.buffering ? "受信中" : micPause() || "音声指令待ち"));
    }
    if(audioState.phase) return audioMode+"・"+audioState.phase;
    if(audioState.playing) return audioMode+"・車体で再生中";
    if(audioState.buffering) return audioMode+"・受信中";
    if(audioState.failed) return audioState.operationResult ? audioState.operationResult+"音声返送に失敗" : audioMode+"に失敗しました";
    return "";
  }
  async function checkAutonomy() {
    try {autonomyReady=await api.autonomyAvailable()===true;} catch {autonomyReady=false;}
    if(終了済み) return;
    if(!btMode) trackingUi();
    autonomyTimer=setTimeout(checkAutonomy,10000);
  }
  function removeBox() {
    追跡.枠=null;
    point=0;
  }
  function overlay(data) {
    removeBox();
    if(external) return;
    if(automatic() && !tracking.holding && !tracking.voiceOnly && analyzeGestures) point=data.point;
    if(!tracking?.enabled || !data.box) return;
    const {x,y,w,h}=data.box;
    // viewBox と object-fit:contain の余白・倍率を一致させる。
    追跡.枠 = { x:x*640, y:y*400, width:w*640, height:h*400 };
  }
  function trackingUi() {
    テキスト.更新();
    const on=!!tracking?.enabled && connected && !external && !btMode;
    const auto=connected && !btMode && automatic();
    const canUse=connected && !external && !btMode && tracking && !busy && !changing && !initializing && !testing &&
      !drive.active && !readingLog && !logPanel.表示中 && !locked && !機器.表示中 && videoReady();
    // 明示指令は表示済み画像で受け付ける。顔追従の開始には最新の判定が必要。
    const bluetooth=btMode || !!接続.BT;
    const manualVoice=!bluetooth && audioMode==="AI自律";
    const issue=voiceIssue();
    const canPilot=canUse && (manualVoice ? !issue : onboardReady() && (!on || tracking.ready));
    追跡.非表示=external || bluetooth;
    if(!btMode) {
      get("bt-colors").hidden=external || !bluetooth;
      get("bt-mono").disabled=get("bt-color").disabled=!mediaPrefs.車載カメラ || mediaChanging;
    }
    追跡.検出=on;
    const guard=pilotGuard();
    echoUi();
    // 復旧待ちの選択表示だけでは開始しない。同一車体を確認した接続結果で初めて開始を予約する。
    const selected=(pilotOnConnect || !connected && waitingForRepeat()) && !bluetooth;
    const switching=busy || mediaChanging || echoChanging || audioModeChanging || gestureChanging || changing;
    自律.開始不可=bluetooth || switching || !canPilot || tracking?.pending ||
      (guard?.blocked && !guard.canHold) || pointing || sensorWait || sonarState?.方向!=="停止" || sonarState?.角度変更中;
    自律.開始非表示=!connected || !selected || manualVoice;
    自律.変更不可=bluetooth || (connected && switching) || (!auto && !selected && (external ||
      (connected && 自律.開始不可)));
    自律.有効=auto || selected;
    自律.反復表示=manualVoice;
    自律.反復=repeatEnabled;
    自律.反復不可=!manualVoice || repeatChanging || !repeatEnabled && (!!issue || busy || changing ||
      mediaChanging || audioModeChanging || locked || 機器.表示中 || readingLog || initializing || testing || !!tracking?.holding);
    自律.状態非表示=!auto && !selected && !(manualVoice && repeatEnabled);
    自律.状態 =
      waitingForRepeat() ? "復旧待ち" :
      selected ? (!connected ? "接続待ち" : manualVoice ? "準備待ち" : "開始待ち") :
      auto && tracking.holding || repeatActive && repeatReason==="操縦保留" ? "操縦保留" : manualVoice && repeatEnabled ? (repeatActive ? "反復中" : "指令待ち") :
      auto ? (tracking.voiceOnly ? (mediaPrefs.マイク ? "音声操作" : "テキスト操作") : "操縦中") : "";
    自律.状態説明=manualVoice && repeatReason ? "反復の待機理由　"+repeatReason : 自律.状態;
    const imageDisabled=bluetooth || !mediaPrefs.車載カメラ || mediaChanging || manualVoice || external || changing || gestureChanging || audioModeChanging || (connected && !tracking);
    自律.顔追従=!bluetooth && mediaPrefs.車載カメラ && !manualVoice && followFaces;
    自律.ジェスチャー=!bluetooth && mediaPrefs.車載カメラ && !manualVoice && analyzeGestures;
    自律.画像変更不可=imageDisabled;
    自律.音声=bluetooth ? "オフ" : audioMode;
    自律.音声変更不可=bluetooth || mediaChanging || changing || echoChanging || audioModeChanging;
    自律.AI変更不可=自律.音声変更不可 || (auto && !!issue);
    自律.音声案内=manualVoice && issue ? issue :
      auto && tracking.holding ? "再開は有効をオフ→オン" :
      manualVoice && !mediaPrefs.マイク ? "マイクがオフ・テキストで操作" :
      manualVoice && auto ? micHint() : "";
    自律.音声説明=bluetooth ? "音声解析は Wi-Fi Direct で利用できます" :
      issue ? "自律操縦の開始前に確認してください　"+issue :
      !mediaPrefs.マイク ? "テキスト指令と車載映像・センサー値を使います。音声入力は休止中です。停止ボタンかEscで停止します。" :
      repeatSelected() ? "反復中の声もWAVでOpenAIに送ります。新しい操縦は前の一手を取り消して優先します。反復を終えるときは「停止」かチェック解除を使ってください。" :
      "音声またはテキスト、この接続の会話履歴、車載画像1枚、センサー値をOpenAIに送ります。車体操作のほか、必要に応じてCodexで設定調査・変更や機器の改造を行います";
    自律.説明=bluetooth ? "自律操縦は Wi-Fi Direct で利用できます" :
      auto ? "自律操縦とAIへの音声入力を停止します" :
      !connected ? "接続前に選択できます。接続後、AI自律は指令待ち、画像解析は開始待ちになります" :
      selected ? "接続前の選択を解除します" : manualVoice && issue ? issue :
      guard?.canHold ? "正面が近いため操縦を保留します。正面が空いても自動で発進しません" :
      manualVoice && !mediaPrefs.マイク ? "テキストの指令を待ちます。緊急時は停止ボタンかEsc。" :
      manualVoice && repeatEnabled ? "音声・テキストの指令を待ちます。緊急時は停止ボタンかEsc。" :
      manualVoice ? "音声・テキストの指令を待ちます。指示ごとに一度だけ操作します" :
      !followFaces ? (analyzeGestures ? "指差しの合図を待ちます。顔追従・巡回は行いません" : "顔や指差しで操縦しません") : pilotHelp;
    追跡.枠非表示=(!on && !auto) || !onboardReady();
    mediaUi();
    if(stale || !on && (!auto || manualVoice || !analyzeGestures || tracking.holding)) removeBox();
    else if(!on) 追跡.枠=null;
    追跡.自律=auto;
    const hand=!auto || manualVoice || !analyzeGestures || gestureChanging ? "" :
      point===-2 ? "↑ 後退の合図" : point===2 ? "↓ 前進の合図" :
      point===1 ? "右を指差し →" : point===-1 ? "← 左を指差し" :
      tracking?.hands==="loading" ? "指差し準備中" : tracking?.hands==="unavailable" ? "指差し利用不可" : "";
    const audio=aiMessage();
    追跡.状態=[auto?"自律操縦 ON":"",tracking?.voiceOnly && audio ? "" : tracking?.label,audio,hand].filter(Boolean).join(" · ");
  }
  async function changePilot(enable) {
    pilotOnConnect=false;
    const holdOnly=enable && !!pilotGuard()?.canHold;
    const seq=++featureEpoch;
    changing=true;
    featureMessage=!enable ? "自律操縦の停止・登録解除中" :
      audioMode==="AI自律" ? "AI自律を準備中" : holdOnly ? "自律操縦を準備中・操縦保留" : "自律操縦の転送・試験中";
    if(!enable) removeBox();
    render();
    try {
      const ok=await api.pilot(enable,holdOnly,analyzeGestures,audioMode,followFaces);
      if(seq!==featureEpoch) return;
      featureMessage=ok ? "" : enable ? "自律操縦を開始できません。機器と映像を確認してください" :
        "自律操縦の停止を確認できません";
      const status=await api.status();
      if(seq===featureEpoch) tracking=status.faces;
    } catch {
      if(seq===featureEpoch) {
        featureMessage="画像機能の切り替えを確認できません";
        stop("全体停止");
      }
    } finally {
      if(seq===featureEpoch) { changing=false;render(); }
    }
  }
  async function changeAudio(event) {
    const next = 自律.音声;
    if(!event.isTrusted || (next === "AI自律" ? 自律.AI変更不可 : 自律.音声変更不可)) return trackingUi();
    // 未接続時は次の接続に含める。接続後は機器の準備中でも選択を掲示する。
    if(!connected) {
      if(next!=="AI自律") pauseRepeat(true);
      audioMode=next;
      return trackingUi();
    }
    const session=generation;
    audioModeChanging=true;
    trackingUi();
    try {
      const changed=await api.audioMode(next,!automatic() && (!mediaPrefs.マイク || !voiceReady()));
      if(session===generation) {
        if(changed) audioMode=next;
        else featureMessage="音声解析を切り替えられません";
      }
    } catch {
      if(session===generation) featureMessage="音声解析を切り替えられません";
    } finally {
      audioModeChanging=false;
      trackingUi();
    }
  }
  async function changeVision(event, option) {
    if(!event.isTrusted || 自律.画像変更不可) return trackingUi();
    const next=option==="follow" ? !followFaces : !analyzeGestures;
    function applyOption() {
      if(option==="follow") followFaces=next;
      else analyzeGestures=next;
    }
    point=0;
    if(!connected) {
      applyOption();
      return trackingUi();
    }
    const session=generation;
    gestureChanging=true;
    trackingUi();
    try {
      const ok=await api[option](next);
      if(session===generation) {
        if(ok) applyOption();
        else featureMessage="自律操縦の設定を切り替えられません";
      }
    } catch {
      if(session===generation) featureMessage="自律操縦の設定を切り替えられません";
    } finally {
      gestureChanging=false;
      trackingUi();
    }
  }
  // チェックは利用者の希望。録音・再生の表示には車体の通知だけを使う。
  function resetEcho() {
    ++echoEpoch;
    echoChanging=echoObserved=echoFailed=false;
    echoPending=echoEnabled;
  }
  function echoAvailable() {
    if(btMode) return btConnected && !!btEcho;
    return !connected || !!(audioState?.mic && audioState.speaker && !audioState.closed && echoState()!=="未接続");
  }
  function echoUi() {
    const available=echoAvailable(), live=btMode ? btConnected : connected;
    機能.反響=echoEnabled;
    機能.反響変更不可=!mediaPrefs.マイク || mediaChanging || echoChanging || changing || busy || initializing || testing ||
      locked || readingLog || 機器.表示中 || btMode && !btConnected || !available && !echoEnabled;
    const state=echoState();
    const text=echoFailed ? "設定失敗" : !live ? "" : echoChanging ? "切替中" :
      !echoEnabled ? "" : !mediaPrefs.マイク ? "休止中" : !available ? "未接続" :
      echoPending || !state || state==="オフ" && !echoObserved ? "準備中" : state;
    機能.反響状態=text;
    機能.反響注意=["設定失敗","利用不可","未接続","オフ"].includes(text);
    機能.反響説明=!mediaPrefs.マイク ? "マイクをオンにすると使えます" :
      !available ? "車体のUSBマイクとスピーカーを確認してください" :
      "1秒以上の発話を、話し終えて約2秒後に車体で再生します。AIの音声認識と同じ判定で、自律操縦は不要です";
  }
  function syncEcho() {
    if(!(btMode ? btConnected : connected) || echoChanging || !echoEnabled) return;
    if(echoOn()) {
      echoObserved=true;
      echoPending=echoFailed=false;
      return;
    }
    // 機器の start・stop や操縦モジュールの更新でオフへ遷移したときだけ再設定。
    // 設定直後の古い「オフ」や、失敗時の定期通知では要求を繰り返さない。
    if(echoState()!=="オフ") return;
    if(echoObserved) {echoObserved=false;echoPending=true;}
    if(!echoPending || !mediaPrefs.マイク || !echoAvailable() || mediaChanging || audioModeChanging ||
      changing || busy || initializing || testing || locked || 機器.表示中 || readingLog || tracking?.pending ||
      audioState?.playing || !document.hasFocus() || document.hidden || logPanel.表示中) return;
    return changeEcho(true);
  }
  async function changeEcho(enabled) {
    const ticket=++echoEpoch;
    echoChanging=true;
    echoPending=echoFailed=false;
    trackingUi();
    try {
      const ok=await (btMode ? bt.setEcho(enabled) : api.echo(enabled));
      if(ticket!==echoEpoch) return;
      if(!ok) throw Error();
      echoEnabled=enabled;
      echoObserved=enabled && echoOn();
    } catch {
      if(ticket===echoEpoch) echoFailed=true;
    } finally {
      if(ticket===echoEpoch) {
        echoChanging=false;
        trackingUi();
      }
    }
  }
  function toggleEcho(event) {
    if(!event.isTrusted || 機能.反響変更不可 || !document.hasFocus() || document.hidden) return trackingUi();
    const enabled=機能.反響;
    // まだ車体に届いていない事前設定は、未接続の機器にオフを要求せず取り消す。
    const unsent=!echoOn() && (echoPending || echoFailed);
    if((btMode ? btConnected : connected) && (enabled || !unsent)) return changeEcho(enabled);
    echoEnabled=enabled;
    resetEcho();
    trackingUi();
  }
  function togglePilot(e) {
    if(!e.isTrusted || 自律.変更不可 || !document.hasFocus() || document.hidden) return trackingUi();
    if(!connected && waitingForRepeat()) {
      pilotOnConnect=false;
      pauseRepeat(true);
      return trackingUi();
    }
    if(!connected || pilotOnConnect) {
      pilotOnConnect=!pilotOnConnect;
      if(!pilotOnConnect && repeatReason==="通信復旧待ち") pauseRepeat(true);
      return trackingUi();
    }
    自律.有効=automatic();
    return changePilot(!automatic());
  }
  function startPilot(e) {
    if(e.isTrusted && pilotOnConnect && connected && !自律.開始不可 &&
        !自律.開始非表示 && document.hasFocus() && !document.hidden) return changePilot(true);
  }
  function clearTracking() {
    featureEpoch++;
    tracking=null;
    changing=false;
    featureMessage="";
    removeBox();
    追跡.枠非表示=true;
  }
  const needsSlow=()=>!!sonarState && PieCarWheels.needsCrawl(sonarState);
  const driveReady=()=>!pointing && PieCarSonar.canDrive(sonarState);
  const canPoint=()=>!btMode && connected && !tracking?.holding && !busy && !changing && !logPanel.表示中 && !readingLog && !drive.active && !pointing &&
    !initializing && !機器.表示中 && !locked && !testing && videoReady() &&
    sonarState?.方向==="停止" && !sonarState.角度変更中;
  PieCarSonar.bind(document,()=>canPoint() ? sonarState : null,async input=>{
    const seq=generation;
    pointing=true;
    機能.距離="未取得";
    render();
    try {
      if(!await api.command(input)) throw Error("angle");
    } catch {
      if(seq===generation) {
        warning="センサー角度を変更できませんでした";
        warningUntil=performance.now()+2200;
      }
    } finally {
      if(seq===generation) {
        pointing=false;
        sonarState=undefined;
        sensorWait=true;
        render();
      }
    }
  });
  const canDrive=()=>connected && !mediaChanging && !tracking?.holding && !changing && !logPanel.表示中 && !readingLog && driveReady() && !sensorWait && !initializing && !機器.表示中 && !locked && !testing && !document.hidden && document.hasFocus() && !画面.制限中 && !document.querySelector("main").inert &&
    videoReady();
  let seenReply=0, power, renewMs, mock=false, locked=false;
  const drive=createRoboMotionTimer({
    directions:new Set(Object.values(motionKeys)),
    period:()=>renewMs,
    send:(dir,first)=>{
      return canDrive() && api.command(first ?
        PieCarWheels.preset(dir,PieCarWheels.buttonPower(dir,power,speed,needsSlow())) : {method:"renewAction"});
    },
    onFailure:()=>stop(),
  });
  const held=createRoboHold({events:window, start:dir=>{
    if(automatic()) { stop(); return false; }
    return canDrive() && drive.start(dir);
  }, stop});
  function stop(scope) {
    if(connected || scope==="全体停止" || scope==="強制停止") pilotOnConnect=false;
    pauseRepeat();
    機器操作.取消();
    if (btMode) return bt?.stop();
    held.clear();
    drive.cancel();
    reduced=false;
    if(connected) {
      const 命令=scope==="全体停止" || scope==="強制停止" ? scope :
        (pointing || (sonarState?.角度変更中 && !sonarState.操縦連動) ? "全体停止" : "停止");
      if(命令==="強制停止") locked=true;
      if(命令!=="停止") {echoEnabled=false;resetEcho();}
      void api.command({命令}).catch(()=>{});
    }
    render();
  }
  function clear() {
    removeBox();
    if(url) URL.revokeObjectURL(url);
    url=null;get("photo-image").removeAttribute("src");get("photo-image").hidden=true;get("photo-placeholder").hidden=false;
  }
  function selectCamera(useExternal) {
    if (btMode) return;
    if (external !== useExternal) {
      if (drive.active || automatic()) stop();
      if (connected && useExternal && (tracking?.enabled || changing)) {
        clearTracking();
        void api.pilot(false).catch(()=>{});
      }
      if(useExternal) pilotOnConnect=false;
      external = useExternal;
      get("camera-tab").setAttribute("aria-pressed", String(!external));
      get("pc-tab").setAttribute("aria-pressed", String(external));
      for (const id of ["onboard-label","onboard-source","photo-status"]) get(id).hidden = external;
      for (const id of ["pc-panel","pc-label","pc-device","pc-status","inset-label"]) get(id).hidden = !external;
      get("camera-panel").classList.toggle("onboard-inset", external);
      if (!external) pcCamera.close();
      render();
    }
    if (external) void pcCamera.open();
  }
  function changeExternalCamera() {
    if (!external) return;
    pcCamera.close();
    void pcCamera.open();
  }
  function render() {
    if (btMode) return;
    speakerUi();
    trackingUi();
    const moving=pointing || sonarState?.角度変更中;
    PieCarSonar.render(document,sonarState?.角度,moving,canPoint());
    const ready = connected && !mediaChanging && !changing && driveReady() && !sensorWait && !initializing && !機器.表示中 && !locked && !testing && videoReady();
    get("camera-panel").hidden = external && !url;
    接続.接続不可 = connected || busy;
    接続.切断表示 = busy && !connected ? "中止" : "切断";
    const idle=!moving && !initializing && !機器.表示中 && !testing && !drive.active && !changing && !automatic() && !tracking?.pending;
    connectionState(connected,busy,idle && initAvailable && !locked,idle);
    機器操作.更新(connected, moving || initializing || 機器.処理中 || locked || testing || changing ||
      automatic() || tracking?.pending === true, locked || testing || !onboardReady());
    接続.方向不可 = !ready || !!tracking?.holding;
    接続.方向 = drive.active;
    接続.速度不可 = busy || initializing || testing || 機器.表示中;
    接続.速度 = speed;
    const age=performance.now()-accepted;
    const limit=sonarState?.映像確認===false ? PieCarWheels.crawlPercent : PieCarWheels.videoLimit(age);
    const delay=url && limit<100 ? "映像遅延・"+(limit===PieCarWheels.crawlPercent ? "微速" : "低速")+limit+"％以下" : "";
    const cameraText = !mediaPrefs.車載カメラ ? "車載カメラ オフ" : !connected ? "未接続" : delay || (url ? "映像受信中" : "映像待ち");
    if (get("photo-status").textContent !== cameraText) get("photo-status").textContent = cameraText;
    接続.動作 = connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中";
    接続.操縦注意 = connected && (!wheels || locked || sensorWait || needsSlow() || reduced || !!warning || !!appNote);
    const message=warning || featureMessage || (initializing ? "車体を初期化中・停止" : initReport) || appNote;
    接続.操縦案内 = !connected ? "接続後、映像とセンサーを確認してください" :
      wheelChanging ? "車輪設定を確認中" : !wheels && !locked && !warning ? "車輪オフ・操縦指令のみ" :
      locked ? (initReport ? initReport+"。操縦停止中。周囲を確認し、再開時は切断して再接続してください" :
        "強制停止中。周囲を確認し、再開時は切断して再接続してください") :
      testing ? "車体アプリの動作と映像を確認中・操縦停止" :
      mediaChanging ? "入力を切り替え中・停止" :
      !mediaPrefs.車載カメラ ? "車載カメラ オフ・Wi-Fi操縦は映像確認後に操作できます" :
      changing && featureMessage ? featureMessage :
      機器.表示中 ? (warning || (機器.処理中 ? "機器を更新中・操縦停止" : "機器の確認中・操縦停止")) :
      sonarState?.操縦連動 ? reduced || needsSlow() ? PieCarWheels.crawlLabel : PieCarSonar.followHint(!!drive.active || sonarState.方向!=="停止") :
      moving ? "センサーの向きを変更中・操縦停止" :
      !driveReady() ? automatic() ? "センサー測距中・自動で正面に戻ります" : "操縦するにはセンサーを 0° に戻してください" :
      warning ? warning :
      sensorWait ? "車体の状態を受信中・操縦停止" :
      reduced || needsSlow() ? PieCarWheels.crawlLabel :
      delay ? delay :
      tracking?.holding ? "操縦保留中・再開は自律操縦をオフ→オン" :
      automatic() && tracking.voiceOnly && !mediaPrefs.マイク ? "テキストで操作中。緊急停止は停止ボタンかEsc" :
      automatic() && repeatSelected() ? "音声指令を優先します。緊急停止は停止ボタンかEsc" :
      automatic() ? "自律操縦・"+tracking.label+"　停止で解除" :
      message ? message :
      pilotGuard()?.canHold && !external && !drive.active ? "正面25 cm未満・オンでも操縦保留" :
      tracking?.enabled && !external && !drive.active && pilotGuard()?.blocked ? "自律操縦を開始できません　"+pilotGuard().blocked :
      mock ? "模擬モード・操縦なし・実センサー未使用" :
      audioMode==="AI自律" && !voiceReady() && !external && !drive.active ? "AI自律の準備待ち。顔追従は音声解析をオフにして使えます" :
      audioMode==="AI自律" && !mediaPrefs.マイク && !external && !drive.active ? "自律操縦をオンにするとテキストで車輪が動きます" :
      repeatSelected() && !external && !drive.active ? "自律操縦をオンにすると音声でも車輪が動きます" :
      audioMode==="AI自律" && !external && !drive.active ? "自律操縦をオンにすると音声指示を待ちます。顔追従・巡回は行いません" :
      tracking?.enabled && !external && !drive.active ? (followFaces ? "自律操縦をオンにすると顔に近づき、見失うと探索・巡回します" :
        analyzeGestures ? "自律操縦をオンにすると指差しの合図を待ちます" : "顔追従とジェスチャー操作はオフです") :
      !onboardReady() ? "車載映像待ち・操縦停止" :
      !ready ? "外部カメラの映像待ち・操縦停止" :
      external ? "外部カメラと車載映像を確認してください" : "映像とセンサーを確認してください";
  }
  function showStatus(status) {
    if(audioState?.mic && !status.audio?.mic) speaker.close();
    audioState=status.audio;
    if(!status.faces?.automatic || !status.faces.voiceOnly || !mediaPrefs.マイク) micWaitUntil=0;
    else if(status.faces.voice?.scanning || status.telemetry?.角度変更中 ||
            status.telemetry?.方向 && status.telemetry.方向!=="停止") micWaitUntil=Infinity;
    else if(micWaitUntil===Infinity && status.telemetry?.方向==="停止") micWaitUntil=performance.now()+400;
    if(!changing || (!tracking?.enabled && status.faces?.enabled)) tracking=status.faces;
    if(tracking && !tracking.enabled && !tracking.automatic && tracking.label) featureMessage=tracking.label;
    if(status.locked) locked=true;
    機器.一覧=status.moduleDevices ?? [];
    if(機器.表示中) {
      const samples=status.distances ?? [], valid=samples.filter(Number.isFinite);
      const range=valid.length ? Math.min(...valid).toFixed(2)+" ～ "+Math.max(...valid).toFixed(2)+" cm" : "未取得";
      機器.統計="前方距離　"+range+"（"+samples.length+" 回）\n2 cm 以内 "+
        valid.filter(n=>n<=2).length+" 回　欠測 "+(samples.length-valid.length)+" 回";
    }
    initAvailable=status.initAvailable===true;
    testing=status.program==="testing";
    if(!pointing) sonarState=status.telemetry;
    const distance=pointing || (status.telemetry?.角度変更中 && !status.telemetry.操縦連動) ? null : status.telemetry?.距離;
    const lines=status.telemetry?.ライン.map(v=>v??"-").join("") ?? "-----";
    sensorWait=driveMode && !status.telemetry;
    reduced=!!drive.active && (reduced || needsSlow());
    const lineWarning=lines.includes("1") || lines.includes("-");
    機能.距離 = Number.isFinite(distance) ? distance.toFixed(2)+" cm" : "未取得";
    機能.ライン = lines;
    機能.距離注意 = !Number.isFinite(distance) || distance<=PieCarWheels.crawlDistanceCm;
    機能.ライン注意 = lineWarning;
    機能.応答 = status.motion || "応答待ち";
    機能.通信方式 = status.video ?
      "Wi-Fi Direct　"+status.video.mbps+" Mbps · "+status.video.fps+" fps" : "Wi-Fi Direct";
    const caption=status.runtimeHash && status.program==="same" ? "最新プログラム一致" :
      status.runtimeHash && status.program==="updated" ? "最新プログラム適用済み" : programs[status.program];
    const digest=status.programHash ? "  "+status.programHash : "";
    const limit=status.limit && status.limit<100 ? "　出力上限 "+status.limit+"%" : "";
    接続.プログラム = caption ? caption+digest+limit : "PieCar Control";
    接続.版の説明 = "AiDiy Robo "+status.version+(status.runtimeHash ?
      "　制御 "+status.runtimeHash+"　アプリ "+status.programHash : "");
    接続.版の注意 = ["rollback","skipped"].includes(status.program);
    sessionMessage(mock ? "模擬・操縦なし" : driveMode ? "実車・接続中" : "Wi-Fi Direct 接続中");
    const rejected=status.replySeq!==seenReply && status.rejection;
    seenReply=status.replySeq;
    const reason=status.blocked || rejected ||
      (drive.active && sensorWait && "車体の状態を受信できません");
    if(reason) {
      warning="停止・"+reason;
      warningUntil=performance.now()+2200;
      if(drive.active) stop();
    } else if(performance.now()>=warningUntil || status.motion && status.motion!=="停止") {
      warning="";
    }
    appNote=status.note || "";
  }
  async function loop(seq) {
    if(seq!==generation) return;
    try {
      const status=await api.status();
      if(seq!==generation) return;
      if(!status.connected) { await reset(status.stopped || "切断・停止",status.recoverable===true); return; }
      showStatus(status);
      syncEcho();
      const v=mediaPrefs.車載カメラ && !mediaChanging ? await api.frame(frame) : null;
      let displayed=false;
      if(seq!==generation) return;
      if(v) {
        frame=v.id;
        const next=URL.createObjectURL(new Blob([v.jpeg],{type:"image/jpeg"}));
        const decoded=new Image();decoded.src=next;
        try {
          await decoded.decode();
          if(seq!==generation) {URL.revokeObjectURL(next);return;}
          if(!mediaPrefs.車載カメラ || mediaChanging) URL.revokeObjectURL(next);
          else {
            if (drive.active && !videoReady()) stop();
            if(url) URL.revokeObjectURL(url);
            get("photo-image").src=url=next;get("photo-image").hidden=false;get("photo-placeholder").hidden=true;
            get("camera-panel").hidden=false;
            overlay(v);
            accepted=performance.now();stale=false;
          }
        } catch {URL.revokeObjectURL(next);}
        // 外部カメラ選択中も、Piには実際に小窓へ表示した車載画像の番号だけを返す。
        if (url===next && !document.hidden && !画面.制限中 && !document.querySelector("main").inert) {
          // ループ先頭の状態は前の画像に対応する。枠と同じ番号の判定を表示する。
          const epoch=featureEpoch;
          const faces=await api.shown(v.id);
          displayed=true;
          if(seq===generation && epoch===featureEpoch && !changing && typeof faces?.enabled==="boolean") tracking=faces;
        }
      }
      if(seq!==generation) return;
      const age=performance.now()-accepted;
      if(url && age>=videoTimeout && !stale) {
        stale=true;
        removeBox();
      }
      render();
      // 接続前の選択からはAIの指示待ちだけを開始。追従・巡回は「開始」を待つ。
      if(pilotOnConnect && audioMode==="AI自律" && displayed && !自律.開始不可 &&
          !document.hidden && document.hasFocus()) void changePilot(true);
    } catch {
      if(seq!==generation) return;
      await reset("通信エラー・停止");
      return;
    }
    // カメラ・マイクとも休止中の表示だけ間引く。制御側の定期送信と停止監視は独立。
    const idle=!mediaPrefs.車載カメラ && !mediaPrefs.マイク && !mediaChanging && !external &&
      !drive.active && !automatic() && !pointing && !initializing && !機器.表示中;
    if(seq===generation) timer=setTimeout(()=>loop(seq),idle ? 90 : 45);
  }
  async function reset(message,retry=false,remainingMs=Infinity,retained=false) {
    ++wheelEpoch;
    wheelChanging=false;
    const seq=++generation;
    if(connected) {
      pauseRepeat();
      showAnswer(repeatSelected() && repeatReason==="通信復旧待ち" ? repeatRecovering :
        repeatSelected() && repeatReason==="切断" ? repeatDisconnected : "");
      speed=1;
      pilotOnConnect=false;
    }
    const mayRetry=retry && (connected || busy) && !locked && !testing && !機器.処理中 && !initializing && !document.hidden;
    const keepWaiting=retained && waitingForRepeat() && document.hasFocus();
    // 更新受領後は再照合にも元の期限がある。45秒が入らないときは、通常の最終間隔で再試行する。
    const settleMs=2000, afterLimitMs=45000+settleMs>=remainingMs ? 16000 : 45000;
    let plan=mayRetry && wifiRecovery.schedule(()=>{
        if(seq!==generation) return;
        if(document.hidden || plan?.extended && (!waitingForRepeat() || !document.hasFocus()))
          return void reset("再接続を中止しました");
        void connectWifi(true);
      },keepWaiting ? afterLimitMs : 0);
    // 検索と通常 Wi-Fi の安定確認には最短でも 2 秒かかる。
    // 待機後にこの時間が取れない場合、最後の無線障害を起動時間切れで上書きしない。
    if(plan && plan.seconds*1000+settleMs>=remainingMs) plan=null;
    recovering=!!plan;
    extendedRecovery=!!plan?.extended;
    speaker.close();
    audioState=undefined;
    micWaitUntil=0;
    resetEcho();
    clearTracking();
    if (!plan) {
      wifiRecovery.cancel();
      if(waitingForRepeat()) {
        repeatReason="切断";
        pilotOnConnect=false;
        showAnswer(repeatDisconnected);
      }
    }
    cancelLogRead();
    clearTimeout(timer);held.clear();drive.cancel();connected=false;busy=true;clear();
    reduced=false; pointing=false; sonarState=undefined;
    warning=appNote=initReport=""; testing=sensorWait=initAvailable=initializing=false;
    機器操作.終了();
    if (external) pcCamera.close();
    render();
    接続解除();
    if (plan) {
      接続.案内=message+"。"+plan.seconds+"秒後に再接続"+
        (plan.extended ? "（反復の復旧待ち）" : "（"+plan.attempt+"/"+plan.limit+"）");
      return;
    }
    接続.案内=mayRetry ? message+"。再接続を終了しました。BT で Pi ログを確認できます。" : message;
    try { await api.disconnect(); }
    finally { if (seq===generation) { busy=false; render(); } }
  }
  購読解除.push(api.接続進捗(message=>{
    if(busy&&!connected) 接続.案内=message;
  }));
  async function connect() {
    if(btMode||busy||connected)return;
    if(接続.BT) return connectBluetooth();
    return connectWifi(false);
  }
  function connectionPreferences() {
    return {speed,speaker:speaker.enabled,mode:audioMode,follow:followFaces,gestures:analyzeGestures};
  }
  async function connectWifi(recover) {
    extendedRecovery=false;
    // 自動復旧の途中で接続期限に達すると、例外で reset を通らない。新しい操作だけ回数を初期化する。
    if(!recover) wifiRecovery.cancel();
    busy=true;const seq=++generation;render();接続.案内="Wi-Fi Direct の設定を確認中…";
    try {
      const sent=connectionPreferences(),sentRepeat=repeatEnabled;
      const result=await api.connect(recover,mediaPrefs.車載カメラ,mediaPrefs.マイク,wheels,sent);
      if(seq!==generation)return;
      if(result?.recoverable===true) {
        // 署名済み制御一式の受領後は別のグループになる。初回参加の失敗回数は一度だけ切り離す。
        if(result.received) wifiRecovery.cancel();
        return reset(result.stopped,true,result.remainingMs,result.waitingForRepeat===true);
      }
      wifiRecovery.connected();
      if(recover && result.resumeRepeat===true && repeatSelected() && document.hasFocus() &&
          !document.hidden && !external && mediaPrefs.車載カメラ) {
        pilotOnConnect=true;
        showAnswer(repeatRecovering);
      } else showAnswer(repeatSelected() && repeatReason==="切断" ? repeatDisconnected : "");
      recovering=false;
      mock=result?.mode==="mock";
      driveMode=result?.mode==="drive-v4";
      sensorWait=driveMode;
      testing=result?.program==="testing";
      power=result.power;
      速度表示(power);
      renewMs=result.renewMs;
      locked=false;
      connected=true;frame=accepted=seenReply=0;stale=false;
      resetEcho();
      // 検索・参加中に選び直した分だけ、最初の映像確認と指令待ちの前に反映する。
      const latest=connectionPreferences();
      if(sentRepeat!==repeatEnabled || Object.keys(sent).some(k=>sent[k]!==latest[k])) {
        const ok=await changePreference("接続前設定",latest);
        if(seq!==generation) return;
        if(!ok) return reset("接続前に変更した設定を確認できないため切断しました");
      }
      if(recover && !testing) logPanel.再接続();
      if (external) void pcCamera.open();
      void loop(seq);
    } catch(e) {
      if(seq===generation) {
        speaker.close();
        const reason=e.message.replace(/^Error invoking remote method 'wifi:connect': (?:Error: )?/,"");
        if(recover && waitingForRepeat()) return reset(reason);
        接続.案内=reason;
      }
    }
    finally {if(seq===generation){recovering=false;busy=false;render();}}
  }
  async function initialize(event) {
    if(!event.isTrusted || 接続.初期化不可 || !document.hasFocus() || logPanel.表示中) return;
    if(btMode) return bt?.initialize();
    if(!connected || 機器.表示中 || !initAvailable || initializing || locked || testing || !document.hasFocus()) return;
    const seq=++generation;
    clearTimeout(timer);
    held.clear();drive.cancel();clear();accepted=0;
    speaker.clear();
    clearTracking();
    initializing=true;
    sonarState=undefined; sensorWait=true;
    initReport="";
    render();
    try {
      const result=await api.initialize();
      if(seq!==generation) return;
      const changed=speed!==1;
      speed=1;
      if(changed && result?.length && result.every(item=>item.result==="OK")) {
        await changePreference("前進速度",speed);
        if(seq!==generation) return;
      }
      initReport=!result?.length ? "車体リセットを確認できませんでした" :
        result.every(item=>item.result==="OK") ? "車体リセット完了（"+result.length+" 機器）" :
          result.map(item=>item.device+" "+item.result).join(" / ");
    } catch {
      if(seq===generation) initReport="車体リセットを確認できませんでした";
    } finally {
      if(seq===generation) { initializing=false; render(); void loop(seq); }
    }
  }
  function disconnect() {
    if(btMode) return;
    pilotOnConnect=false;
    return reset(connected ? "切断しました" : "接続を中止しました");
  }
  async function changePreference(key,value) {
    const session=generation;
    try { if(await api.preference(key,value)) return true; } catch {}
    if(session===generation) featureMessage=key+"の設定を車体で確認できません";
    return false;
  }
  function changeSpeed(event, stage) {
    if(btMode || event.currentTarget.disabled) return;
    if(drive.active || automatic()) stop();
    speed=stage;
    if(connected) void changePreference("前進速度",speed);
    render();
  }
  for(const button of document.querySelectorAll('.pad [data-dir]:not([data-dir="停止"])')) {
    held.pointer(button,button.dataset.dir);
  }
  function windowAction(action) { stop(); desktop.窓(action); }
  function report(text) { 接続.案内=text; }
  購読解除.push(desktop.停止(stop));
  // 起動時は表示だけ行い、接続時に再読込と検証を行う。
  desktop.PieCar速度(true).then(values=>{
    if(!btMode && !connected && !busy) 速度表示(values);
  }).catch(()=>{});
  監視(window,"keydown",e=>{
    if (busy && !btMode && (e.code==="Escape" || (recovering && e.code==="Space"))) {
      e.preventDefault();
      if(!e.repeat) void disconnect();
      return;
    }
    // 反復中はテキスト変換中も、また接続前の調査中もEscで次の依頼を取り消せる。
    if(e.code==="Escape" && repeatSelected()) {
      e.preventDefault();
      if(!e.repeat) stop(e.shiftKey ? "強制停止" : "全体停止");
      return;
    }
    if (!connected || e.isComposing || e.defaultPrevented || (logPanel.表示中 || reviewDialog.open) && e.code!=="Escape") return;
    const editable=e.target?.closest?.("input,textarea,select,[contenteditable]");
    if (e.code==="Escape" || (e.code==="Space" && !editable && !e.target?.closest?.("button:not([data-dir]),a"))) {
      e.preventDefault();
      if (!e.repeat) stop(e.code==="Escape" ? (e.shiftKey ? "強制停止" : "全体停止") : "停止");
      return;
    }
    if (!canDrive() || editable || e.ctrlKey || e.altKey || e.metaKey || !Object.hasOwn(motionKeys,e.code)) return;
    e.preventDefault();
    if (!e.repeat) held.press("key:"+e.code,motionKeys[e.code]);
  });
  監視(window,"blur",stop);
  監視(window,"focus",syncEcho);
  監視(document,"visibilitychange",()=>{
    if (document.hidden) {
      if (recovering) void reset("再接続を中止しました");
      stop();
      if (external) pcCamera.close();
    } else if (external && connected) void pcCamera.open();
  });
  function closePage() {
    clearTimeout(autonomyTimer);
    speaker.close();
    wifiRecovery.cancel();
    if(recovering) void reset("再接続を中止しました");
    if (btMode) bt?.close();
    pcCamera.close();
  }
  監視(window,"pagehide",closePage);
  購読解除.push(desktop.終了前?.(closePage));

  // ログを開いている間も定期確認と停止を優先する。
  let speakerTrial=0;
  const logPanel=ログを作成(ログ, {
    validate: RoboLogs.jsonl,
    canRead:()=>!!(btConnected || connected) && !drive.active && !機器.表示中 && !changing && !automatic() && !tracking?.pending,
    beforeOpen:()=>{ if(automatic()) stop(); },
    request:()=>btMode ? bt.getLogs() : api.getLogs(),
    loaded:rows=>{
      const output=rows.findLast(row=>row.機器名==="スピーカー" &&
        ["USB機器確認","USB未接続"].includes(row.イベント));
      ログ.試聴可能=output?.USB識別子==="1233:1719" && !echoOn() && !echoEnabled;
    },
    cancel:()=>{ if(btMode) bt?.cancelLogs(); },
    unsupported:"この Pi はログ取得に未対応です。「使い方」で SD の更新方法を確認してください。",
    save:rows=>api.saveLogs(rows),
    busy:value=>{
      readingLog=value;
      if(value) invalidateSpeakerTest();
      // BT の取得完了時は先に GATT の排他が解け、その後でパネルの状態が戻る。
      if(btMode) {bt?.redraw();trackingUi();} else render();
    },
    description:()=>btMode ? "Bluetooth　起動と接続を優先" : "Wi-Fi Direct　今回の起動からの履歴"
  });
  function invalidateSpeakerTest() {
    speakerTrial++;
    ログ.試聴可能=false;
    ログ.試聴中=false;
  }
  function cancelLogRead() { invalidateSpeakerTest(); logPanel.切断(); }
  async function speakerTest(event) {
    if(!event.isTrusted || !document.hasFocus() || !logPanel.表示中 || !ログ.試聴可能 ||
      ログ.試聴中 || readingLog || automatic() || echoOn() || echoEnabled || drive.active || changing ||
      echoChanging || mediaChanging || initializing || locked || testing || 機器.表示中) return;
    const ticket=++speakerTrial;
    ログ.試聴中=ログ.再取得不可=true;
    ログ.案内="車体のQ5+を照合し、再生音量を30％に設定して試聴中…";
    let ok=false;
    try { ok=await (btMode ? bt.testSpeaker() : api.testSpeaker()); }
    catch { /* 実機の状態はログで確認する。自動再送しない。 */ }
    if(ticket!==speakerTrial || !logPanel.表示中) return;
    ログ.試聴中=ログ.再取得不可=false;
    ログ.案内=ok ? "車体で2つの挨拶の再生処理が完了しました。再取得で音量を確認できます。" :
      "試聴の完了を確認できません。再取得でUSB機器と音量を確認してください。";
  }

  const ログ終了 = logPanel.閉じる;
  logPanel.閉じる = () => { invalidateSpeakerTest(); ログ終了(); };
  logPanel.試聴 = speakerTest;
  void checkAutonomy();
  render();

  function dispose() {
    終了済み = true;
    stop();
    closePage();
    generation++;
    clearTimeout(timer);
    clear();
    機器操作.終了();
    テキスト.終了();
    cancelLogRead();
    held.dispose();
    for (const 解除 of 購読解除.splice(0)) 解除?.();
  }
  return {
    終了: dispose, 窓操作: windowAction, 案内: report,
    接続: connect, 切断: disconnect, 初期化: initialize, BT設定: bluetoothSettings, 方式切替: selectTransport,
    速度切替: changeSpeed, 停止: stop, 車輪切替: changeWheels, 入力切替: switchMedia,
    再生切替: toggleSpeaker, 反響切替: toggleEcho, カメラ選択: selectCamera, 外部カメラ変更: changeExternalCamera,
    音声切替: changeAudio, 画像切替: changeVision, 自律切替: togglePilot, 自律開始: startPilot, 反復切替: changeRepeat,
    ログ: logPanel, 機器: 機器操作, テキスト,
  };
}
