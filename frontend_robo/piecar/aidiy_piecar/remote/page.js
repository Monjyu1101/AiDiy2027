"use strict";
const api=window.piecar;
const desktop=window.リモコン;
const get=id=>document.getElementById(id);
// 値が変わらない間はテキストノードを作り直さず、ログ閲覧中の画面更新も抑える。
function updateText(id,value,withTitle=false) {
  const element=get(id);
  if(element.textContent!==value) element.textContent=value;
  if(withTitle && element.title!==value) element.title=value;
}
const buttons=[...document.querySelectorAll(".pad [data-dir]:not([data-dir=\"停止\"])")];
const speeds=[...document.querySelectorAll("[data-speed]")];
function showSpeedSettings(values) {
  for(const button of speeds) {
    const stage=Number(button.dataset.speed);
    button.title=PieCarWheels.speedTitle(values,stage);
    button.dataset.percent=PieCarWheels.buttonPower("前進",values,stage)+"%";
  }
}
const photo=get("product-photo"), illustration=get("product-illustration");
function productPreview() {
  const loaded=photo.complete && photo.naturalWidth>0;
  photo.hidden=!loaded; illustration.hidden=loaded;
}
photo.addEventListener("load",productPreview);
photo.addEventListener("error",productPreview);
productPreview();
let connected=false, busy=false, frame=0, accepted=0, url, timer, generation=0, speed=1, stale=false;
const videoTimeout = 950;
const wifiRecovery=createRoboReconnect();
let recovering=false;
let external = false;
let btMode=false, bt, readingLog=false, btEcho="";
const btAudioOn=()=>btMode && !!btEcho && btEcho!=="OFF";
const echoCheck=get("audio-echo");
let echoEnabled=true, echoChanging=false;
// 入力の初期状態は接続方式に関係なく共通。機器の選択だけをこのPCに保存する。
const mediaInputs={"車載カメラ":get("camera-enabled"),"マイク":get("mic-enabled")};
const mediaPrefs={"車載カメラ":true,"マイク":true};
let mediaChanging=false,btConnected=false;
for(const device of Object.keys(mediaInputs)) {
  try { mediaPrefs[device]=window.localStorage?.getItem("piecar."+device)!=="off"; } catch {}
  mediaInputs[device].checked=mediaPrefs[device];
  mediaInputs[device].onchange=event=>switchMedia(event,device);
}
function mediaUi() {
  for(const [device,input] of Object.entries(mediaInputs)) {
    input.checked=mediaPrefs[device];
    input.disabled=busy || changing || mediaChanging || audioModeChanging || echoChanging || readingLog ||
      moduleOpen || initializing || testing || btMode && !btConnected || locked && !mediaPrefs[device];
  }
}
async function switchMedia(event,device) {
  const input=mediaInputs[device],next=input.checked,previous=mediaPrefs[device];
  if(!event.isTrusted || input.disabled || document.hidden || !document.hasFocus()) return mediaUi();
  const session=generation,bluetooth=btMode,camera=device==="車載カメラ";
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
    if(!camera && !next && !bluetooth) audioMode="オフ";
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
  }
}
const speaker=createPieCarSpeaker();
let audioState, graphEmpty=false;
function speakerUi() {
  const button=get("speaker");
  const bluetooth=btMode || !!get("connect-bt").checked;
  button.disabled=bluetooth || !mediaPrefs.マイク || (connected && !audioState?.mic);
  button.checked=!bluetooth && mediaPrefs.マイク && speaker.enabled;
  button.classList.toggle("warn",!!audioState?.mic && (audioState.failed || (speaker.enabled && speaker.failed)));
  updateText("speaker-mode",connected && !audioState?.mic ? "—" : "");
  const audio=bluetooth ? null : audioState;
  const empty=!audio?.inputBars && !audio?.outputBars;
  if(!empty || !graphEmpty) drawPieCarAudio(get("audio-graph"),audio);
  graphEmpty=empty;
  get("speaker-label").title=button.title=bluetooth ? "PC再生は Wi-Fi Direct 接続で利用できます" :
    !mediaPrefs.マイク ? "車載マイクはオフです" :
    !connected ? "Wi-Fi 接続時に車載マイクの音をPCで再生します" :
    audioState?.closed ? "音声接続が終了しました。車体を再接続してください" :
    !audioState?.mic ? "車載USBマイクが未接続または準備中です" :
    speaker.enabled && speaker.failed ? "PCで再生できません。OFFにしてからONに戻してください" :
    "車載マイクのPC再生を切り替えます。"+(audioState.failed ? "音声の返送に失敗しました" :
      audioState.speaker ? "PC再生をオフにしても音声解析とグラフ表示は続きます" : "車載USBスピーカーは未接続です");
}
get("speaker").onclick=event=>{
  if(event.isTrusted && !get("speaker").disabled) speaker.toggle();
  speakerUi();
};
api.音声受信((pcm,at)=>{
  if(connected && !btMode && !initializing && mediaPrefs.マイク) speaker.play(pcm,at);
});
function connectionState(ready, waiting, resetReady, logReady) {
  btConnected=btMode && ready;
  mediaUi();
  get("connect-bt").disabled=get("connect-wifi").disabled=ready||waiting;
  get("session-state").hidden=!ready;
  get("status").hidden=ready;
  get("initialize").hidden=!ready;
  get("initialize").disabled=!ready || !resetReady || readingLog;
  get("log-open").disabled=!ready || !logReady || readingLog;
  get("log-open").title=!ready ? "接続後、車体の停止中に取得できます" :
    btMode ? "Bluetooth で起動と接続の履歴を取得" : "Wi-Fi Direct で測定の詳細を含む履歴を取得";
  get("transfer").hidden=ready;
}
function selectTransport() {
  if (connected || busy || btMode) return;
  const bluetooth=get("connect-bt").checked;
  speakerUi();
  trackingUi();
  get("onboard-source").textContent=bluetooth ? "Bluetooth LE" : "Wi-Fi Direct";
  get("status").textContent=bluetooth ? "接続を押して AiDiy PieCar BT を選んでください" :
    "接続を押すと登録済みの車体を検索します";
}
get("connect-bt").onchange=get("connect-wifi").onchange=selectTransport;
function sessionMessage(text) {
  updateText("session-state",text,true);
}
function releaseBluetooth() {
  desktop.PieCarBT終了?.();
  btMode=false;
  btEcho="";
  cancelLogRead();
  get("stop-label").textContent="全体停止";
  get("lock-label").hidden=false;
  get("onboard-source").textContent=get("connect-bt").checked ? "Bluetooth LE" : "Wi-Fi Direct";
  get("program").textContent="PieCar Control";
  get("motion").textContent="未接続";
  for (const id of ["lines","range"]) get(id).classList.toggle("warn",false);
  render();
}
function connectBluetooth() {
  if (connected || busy || btMode) return;
  if (!navigator.bluetooth) {
    get("status").textContent="Bluetooth を利用できません";
    return;
  }
  selectCamera(false);
  btMode=true;
  mediaUi();
  get("stop-label").textContent="停止";
  get("lock-label").hidden=true;
  get("onboard-source").textContent="Bluetooth LE";
  get("photo-status").textContent="BT 接続中";
  try {
    // requestDevice はクリックの中で呼ぶ。選択中から切断まで Wi-Fi 操作を受け付けない。
    if (!bt) {
      const pick=setupRoboPicker(document,desktop);
      bt=PieCarBluetooth.setupPage(document,navigator.bluetooth,{
        dual:{active:()=>btMode,camera:()=>mediaPrefs.車載カメラ,released:releaseBluetooth,lost:()=>{btEcho="";cancelLogRead();trackingUi();},proof:api.btProof,report:sessionMessage,
          reconnected:()=>logPanel.reconnected(),
          microphone:()=>mediaPrefs.マイク,
          echoState:state=>{if(btMode) {btEcho=state;trackingUi();}},
          state:({ready,available,busy,failed})=>{
            connectionState(ready,true,available&&!busy&&!failed,available&&!busy);
            if (ready) sessionMessage(get("status").textContent);
          }},
        record:api.btLog,readMotorPower:desktop.PieCar速度,pairSelected:desktop.PieCar認証,
        cancelPairing:desktop.PieCar認証中止,
        requestDevice:options=>pick(navigator.bluetooth,options),
      });
    }
    return bt.connect();
  } catch {
    get("status").textContent="Bluetooth を開始できません";
    releaseBluetooth();
  }
};
const pcCamera = createExternalCamera({
  video:get("pc-image"), device:get("pc-device"), status:get("pc-status"),
  hint:get("pc-hint"), placeholder:get("pc-placeholder"), timeout:videoTimeout,
  changed() {
    if (drive.active && !videoReady()) stop();
    else render();
  },
});
const onboardReady = () => mediaPrefs.車載カメラ && !!url && !stale && performance.now()-accepted < videoTimeout;
const videoReady = () => onboardReady() && (!external || pcCamera.fresh());
const motionKeys={ArrowUp:"前進",ArrowDown:"後退",ArrowLeft:"左折",ArrowRight:"右折",
  KeyW:"前進",KeyS:"後退",KeyA:"左折",KeyD:"右折",KeyQ:"左回転",KeyE:"右回転"};
const programs={testing:"車体アプリ確認中・停止",updated:"車体アプリ更新済み",same:"車体アプリ一致",
  current:"車体アプリ",rollback:"更新失敗・確定済みの内容に復旧",skipped:"更新保留"};
let testing=false, driveMode=false, sensorWait=false, warning="", warningUntil=0, appNote="";
let initAvailable=false, initializing=false, initReport="";
let moduleDevices=[], moduleOpen=false, moduleBusy=false, moduleReady=false, moduleSeq=0;
let moduleTimer, catalogEntry, removal;
let sonarState, pointing=false, reduced=false;
let tracking=null, changing=false, point=0, featureEpoch=0, featureMessage="";
let followFaces=true, analyzeGestures=true, gestureChanging=false;
const audioModes=["audio-off","audio-ai","audio-autonomy"].map(get);
let audioMode="オフ", audioModeChanging=false, toolsReady=false, toolsTimer;
let autonomyReady=false, autonomyTimer;
let submitting=false,reviewing=null;
const promptInput=get("pilot-input"),answer=get("pilot-answer"),reviewDialog=get("codex-dialog");
function showAnswer(text) {
  answer.textContent=text;
  answer.hidden=!text;
  answer.title=text;
}
function inputUi() {
  const bluetooth=btMode || get("connect-bt").checked;
  const unavailable=bluetooth || !autonomyReady || busy || changing || initializing || locked || moduleOpen || testing;
  promptInput.disabled=unavailable;
  promptInput.title=bluetooth ? "テキスト依頼は Wi-Fi Direct 側で利用できます" : !autonomyReady ?
    "共有OpenAI OAuthのログインを確認してください" :
    "入力内容と、接続時はこの接続の会話履歴・車載画像1枚・センサー値をOpenAIに送ります。車体操作はAI自律で自動操縦中のみ。調査と変更は必要な場合だけCodexに依頼します。";
  get("pilot-send").disabled=unavailable || submitting || !promptInput.value.trim();
  updateText("pilot-send",submitting ? "確認中" : "送信");
  get("codex-review").disabled=bluetooth || busy || !!drive.active || pointing || moduleOpen;
}
async function sendPrompt() {
  const value=promptInput.value;
  if(submitting || get("pilot-send").disabled || !document.hasFocus() || !value.trim()) return;
  const seq=generation;
  submitting=true;
  inputUi();
  try {
    const accepted=await api.ask(value.trim());
    if(seq!==generation) return;
    if(!accepted) showAnswer("依頼を受け付けられませんでした。接続と共有ログインを確認してください。");
    else if(promptInput.value===value) promptInput.value="";
  } catch { if(seq===generation) showAnswer("依頼を確認できませんでした。"); }
  finally {submitting=false;inputUi();}
}
promptInput.addEventListener("input",inputUi);
promptInput.addEventListener("keydown",event=>{
  if(!event.isTrusted || event.isComposing || event.keyCode===229 || event.key!=="Enter") return;
  event.preventDefault();
  if(!event.repeat) void sendPrompt();
});
get("pilot-send").onclick=event=>{if(event.isTrusted) void sendPrompt();};
api.依頼結果(data=>{
  showAnswer(data.本文);
  get("codex-busy").hidden=!data.処理中;
  get("codex-review").hidden=!data.変更案;
});
get("codex-review").onclick=async event=>{
  if(!event.isTrusted || get("codex-review").disabled) return;
  const data=await api.codexReview();
  if(!data || reviewDialog.open) return;
  reviewing=data.id;
  get("codex-title").textContent=data.対象+"の変更案";
  get("codex-before").textContent=data.変更前;
  get("codex-after").textContent=data.変更後;
  get("codex-save").disabled=automatic() || !!drive.active || !!sonarState?.角度変更中;
  get("codex-note").textContent=get("codex-save").disabled ? "保存するには自動操縦を解除し、車体を停止してください。" : "";
  reviewDialog.showModal();
};
get("codex-close").onclick=()=>reviewDialog.close();
reviewDialog.onclose=()=>{
  reviewing=null;
  get("codex-before").textContent=get("codex-after").textContent="";
};
for(const id of ["codex-save","codex-discard"]) get(id).onclick=async event=>{
  if(!event.isTrusted || !reviewDialog.open || !reviewing || get(id).disabled) return;
  if(await api.codexResolve(reviewing,id==="codex-save")) reviewDialog.close();
  else get("codex-note").textContent="反映できません。車体の停止状態と元のソースを確認してください。";
};
const voiceReady=()=>mediaPrefs.車載カメラ && mediaPrefs.マイク && autonomyReady && (!connected || !!(audioState?.mic && audioState.speaker && !audioState.closed));
const pilotHelp=get("pilot").title;
const automatic=()=>tracking?.automatic===true;
const pilotGuard=()=>audioMode==="AI自律" ? tracking?.voice : tracking;
function audioMessage() {
  if(btMode) return btAudioOn() ? "オウム返し"+({START:"準備中",ON:"待機中",REC:"録音中",PLAY:"再生中",ERROR:"利用不可"}[btEcho] || "") : "";
  const echo=automatic() && echoEnabled && mediaPrefs.マイク ? "オウム返し"+(audioState?.echo ||
    (audioState?.mic && audioState.speaker ? "待機中" : "未接続")) : "";
  return [echo,aiMessage()].filter(Boolean).join(" · ");
}
function aiMessage() {
  if(!automatic() || !mediaPrefs.マイク || audioMode==="オフ") return "";
  if(audioMode==="AI自律" && !autonomyReady) return "AI自律・OAuthを確認";
  if(!audioState?.mic || !audioState.speaker || audioState.closed) return audioMode+"利用不可";
  if(audioState.phase) return audioMode+"・"+audioState.phase;
  if(audioState.playing) return audioMode+"・車体で再生中";
  if(audioState.buffering) return audioMode+"・受信中";
  if(audioState.failed) return audioState.operationResult ? audioState.operationResult+"音声返送に失敗" : audioMode+"に失敗しました";
  return audioMode==="AI自律" ? "" : audioMode+"待機中";
}
async function checkAutonomy() {
  try {autonomyReady=await api.autonomyAvailable()===true;} catch {autonomyReady=false;}
  if(!btMode) trackingUi();
  autonomyTimer=setTimeout(checkAutonomy,10000);
}
async function checkVoiceTools() {
  try {toolsReady=await api.toolsAvailable()===true;} catch {toolsReady=false;}
  if(!toolsReady && audioMode==="AIチャット") audioMode="オフ";
  if(!btMode) trackingUi();
  toolsTimer=setTimeout(checkVoiceTools,10000);
}
function removeBox() {
  get("tracking-box").setAttribute("hidden","");
  point=0;
}
function overlay(data) {
  removeBox();
  if(!tracking?.enabled || external) return;
  point=data.point;
  if(!data.box) return;
  const {x,y,w,h}=data.box;
  const box=get("tracking-box");
  // viewBox と object-fit:contain の余白・倍率を一致させる。
  for(const [key,value] of Object.entries({x:x*640,y:y*400,width:w*640,height:h*400})) box.setAttribute(key,String(value));
  box.removeAttribute("hidden");
}
function trackingUi() {
  inputUi();
  const on=!!tracking?.enabled && connected && !external && !btMode;
  const auto=connected && !btMode && automatic();
  const audioOnly=connected && !btMode && !mediaPrefs.車載カメラ && mediaPrefs.マイク &&
    !!(tracking && audioState?.mic && audioState.speaker && !audioState.closed) &&
    audioMode!=="AI自律" && (echoEnabled || audioMode==="AIチャット");
  const canUse=connected && !external && !btMode && tracking && !busy && !changing && !initializing && !testing &&
    !drive.active && !readingLog && !get("log-panel").open && !locked && !moduleOpen && onboardReady();
  const bluetooth=btMode || !!get("connect-bt").checked;
  get("tracking-tools").hidden=external || bluetooth;
  get("bt-colors").hidden=external || !bluetooth;
  if(!btMode) get("bt-mono").disabled=get("bt-color").disabled=false;
  get("track").disabled=!mediaPrefs.車載カメラ || mediaChanging || changing || (!on && !canUse);
  const guard=pilotGuard();
  const echoAvailable=bluetooth ? btMode && !!btEcho : !connected || !!(audioState?.mic && audioState.speaker && !audioState.closed);
  echoCheck.checked=echoEnabled;
  echoCheck.disabled=!mediaPrefs.マイク || mediaChanging || echoChanging || changing || busy || !echoAvailable || locked || readingLog || moduleOpen;
  get("echo-label").title=echoAvailable ? "自動操縦中に車体のマイクとスピーカーでオウム返しします。AIと一緒に使えます" :
    "車体のUSBマイクとスピーカーを確認してください";
  get("pilot").disabled=bluetooth ? echoCheck.disabled || !echoEnabled :
    mediaChanging || echoChanging || audioModeChanging || changing || (!auto && (audioOnly ?
      (busy || initializing || locked || testing || moduleOpen || readingLog || !!drive.active || external || !!tracking.pending) :
      (!canUse || tracking.pending || (on && !tracking.ready) || (guard?.blocked && !guard.canHold) ||
        pointing || sensorWait || sonarState?.方向!=="停止" || sonarState.角度変更中 ||
        (audioMode==="AI自律" && mediaPrefs.マイク && !voiceReady()))));
  get("track").setAttribute("aria-pressed",String(on));
  get("pilot").checked=auto || btAudioOn();
  get("pilot-state").hidden=!auto && !btAudioOn();
  updateText("pilot-state",btAudioOn() || auto && audioOnly ? ["音声のみ",audioMessage()].filter(Boolean).join(" · ") : auto ? (tracking.holding ? "走行保留" : tracking.voiceOnly ? "音声操作" : "操縦中") : "");
  const manualVoice=audioMode==="AI自律" && mediaPrefs.マイク;
  const imageDisabled=bluetooth || !mediaPrefs.車載カメラ || mediaChanging || manualVoice || external || changing || gestureChanging || audioModeChanging || (connected && !tracking);
  get("follow").checked=!bluetooth && mediaPrefs.車載カメラ && !manualVoice && followFaces;
  get("gesture").checked=!bluetooth && mediaPrefs.車載カメラ && !manualVoice && analyzeGestures;
  get("follow").disabled=get("gesture").disabled=imageDisabled;
  for(const radio of audioModes) {
    radio.checked=radio.value===audioMode;
    radio.disabled=bluetooth || mediaChanging || !mediaPrefs.マイク || changing || echoChanging || audioModeChanging || (connected && !tracking) ||
      (radio.id==="audio-ai" && !toolsReady) || (radio.id==="audio-autonomy" && !voiceReady());
  }
  get("audio-ai-label").title=toolsReady ? "自動操縦中は車載マイクの音声をTools APIで認識し、短い回答を車体で再生します" :
    "8095 の Tools API で音声認識、チャット、音声合成が利用できるときに選べます";
  get("audio-autonomy-label").title=!autonomyReady ? "共有のOpenAI OAuthログインとPieCarの音声環境が必要です" :
    !voiceReady() ? "車載マイクとスピーカーを確認してください" :
    "音声またはテキスト、この接続の会話履歴、車載画像1枚、センサー値をOpenAIに送ります。車体操作のほか、必要に応じてCodexで設定調査・変更や機器の改造を行います";
  get("pilot-label").title=get("pilot").title=bluetooth ? "BTでは車体のオウム返しだけを切り替えます。自動走行は行いません" :
    auto ? "オフにして自動操縦と音声の返送を停止します" :
    audioOnly ? "カメラはオフです。車輪を動かさず音声のみを使用します" :
    guard?.canHold ? "正面が近いため走行を保留します。正面が空いても自動で発進しません" :
    manualVoice ? "画像認識をオンにして音声指示を待ちます。指示ごとに一度だけ操作します" :
    !followFaces ? (analyzeGestures ? "指差しの合図を待ちます。顔追従・巡回は行いません" : "顔や指差しで走行しません") : pilotHelp;
  get("tracking-overlay").hidden=!on || !onboardReady();
  mediaUi();
  if(!on || stale) removeBox();
  const state=get("tracking-state");
  state.classList.toggle("auto",auto);
  const hand=!auto || manualVoice || !analyzeGestures || gestureChanging ? "" :
    point===-2 ? "↑ 後退の合図" : point===2 ? "↓ 前進の合図" :
    point===1 ? "右を指差し →" : point===-1 ? "← 左を指差し" :
    tracking?.hands==="loading" ? "指差し準備中" : tracking?.hands==="unavailable" ? "指差し利用不可" : "";
  const audio=audioMessage();
  updateText("tracking-state",[auto?"自動操縦 ON":"",tracking?.voiceOnly && audio ? "" : tracking?.label,audio,hand].filter(Boolean).join(" · "));
}
async function toggleFeature(event,name) {
  if(!event.isTrusted || !connected || btMode || external || changing || get(name).disabled || !document.hasFocus() || document.hidden) return;
  const enable=!(name==="track" ? tracking.enabled : automatic());
  const holdOnly=name==="pilot" && enable && !!pilotGuard()?.canHold;
  const seq=++featureEpoch;
  changing=true;
  featureMessage=name==="pilot" ? (!enable ? "自動操縦の停止・登録解除中" :
    !tracking.enabled ? "画像認識と自動操縦を準備中" : holdOnly ? "自動操縦を準備中・走行保留" : "自動操縦の転送・試験中") : "";
  if(!enable && name==="track") removeBox();
  render();
  try {
    const ok=name==="pilot" ? await api.pilot(enable,holdOnly,analyzeGestures,mediaPrefs.マイク ? audioMode : "オフ",followFaces,echoEnabled) : await api.track(enable);
    if(seq!==featureEpoch) return;
    featureMessage=ok ? "" : name==="pilot" ? (enable ? "自動操縦を開始できません。機器と映像を確認してください" :
      "自動操縦の停止を確認できません") : "画像認識を切り替えられません";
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
get("track").onclick=e=>toggleFeature(e,"track");
for(const radio of audioModes) radio.onchange=async event=>{
  if(!event.isTrusted || radio.disabled || !radio.checked) return trackingUi();
  const next=radio.value;
  if(!connected) {
    audioMode=next;
    return trackingUi();
  }
  const session=generation;
  audioModeChanging=true;
  trackingUi();
  try {
    const changed=await api.audioMode(next);
    if(session===generation) {
      if(changed && (next!=="AIチャット" || toolsReady)) audioMode=next;
      else featureMessage="音声解析を切り替えられません";
    }
  } catch {
    if(session===generation) featureMessage="音声解析を切り替えられません";
  } finally {
    audioModeChanging=false;
    trackingUi();
  }
};
for(const option of ["follow","gesture"]) get(option).onclick=async event=>{
  if(!event.isTrusted || get(option).disabled) return trackingUi();
  const next=option==="follow" ? !followFaces : !analyzeGestures;
  function applyOption() {
    if(option==="follow") followFaces=next;
    else analyzeGestures=next;
  }
  point=0;
  if(!automatic()) {
    applyOption();
    return trackingUi();
  }
  const session=generation;
  gestureChanging=true;
  trackingUi();
  try {
    if(await api[option](next) && session===generation) applyOption();
  } catch {
    if(session===generation) featureMessage="自動操縦の設定を切り替えられません";
  } finally {
    gestureChanging=false;
    trackingUi();
  }
};
async function changeEcho(enable,preference) {
  const bluetooth=btMode,session=generation;
  echoChanging=true;
  trackingUi();
  try {
    const ok=await (bluetooth ? bt.setEcho(enable) : api.echo(enable));
    if(session!==generation || bluetooth!==btMode) return;
    if(ok && preference) echoEnabled=enable;
    if(!ok) featureMessage="オウム返しを切り替えられません";
  } catch {
    if(session===generation) featureMessage="オウム返しを切り替えられません";
  } finally {
    echoChanging=false;
    trackingUi();
  }
}
echoCheck.onchange=event=>{
  if(!event.isTrusted || echoCheck.disabled || !document.hasFocus() || document.hidden) return trackingUi();
  const enabled=echoCheck.checked;
  if(btMode ? btAudioOn() : automatic()) return changeEcho(enabled,true);
  echoEnabled=enabled;
  trackingUi();
};
get("pilot").onclick=e=>{
  if(btMode) {
    get("pilot").checked=btAudioOn();
    if(!e.isTrusted || get("pilot").disabled || !document.hasFocus() || document.hidden) return;
    return changeEcho(!btAudioOn(),false);
  }
  // 操作を受理した車体側の状態が届くまで、チェック表示は変えない。
  get("pilot").checked=automatic();
  return toggleFeature(e,"pilot");
};
function clearTracking() {
  featureEpoch++;
  tracking=null;
  changing=false;
  featureMessage="";
  removeBox();
  get("tracking-overlay").hidden=true;
}
const needsSlow=()=>!!sonarState && (sonarState.距離===null ||
  sonarState.距離<=PieCarWheels.crawlDistanceCm || sonarState.近接 || sonarState.ライン.includes(1));
const driveReady=()=>!pointing && PieCarSonar.canDrive(sonarState);
const canPoint=()=>!btMode && connected && !tracking?.holding && !busy && !changing && !get("log-panel").open && !readingLog && !drive.active && !pointing &&
  !initializing && !moduleOpen && !locked && !testing && onboardReady() &&
  sonarState?.方向==="停止" && !sonarState.角度変更中;
PieCarSonar.bind(document,()=>canPoint() ? sonarState : null,async input=>{
  const seq=generation;
  pointing=true;
  get("range").textContent="未取得";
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
const canDrive=()=>connected && !mediaChanging && !tracking?.holding && !changing && !get("log-panel").open && !readingLog && driveReady() && !sensorWait && !initializing && !moduleOpen && !locked && !testing && !document.hidden && document.hasFocus() && !document.querySelector("main").inert &&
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
  removal=null;
  if (btMode) return bt?.stop();
  held.clear();
  drive.cancel();
  reduced=false;
  if(connected) {
    const 命令=scope==="全体停止" || scope==="強制停止" ? scope :
      (pointing || (sonarState?.角度変更中 && !sonarState.走行連動) ? "全体停止" : "停止");
    if(命令==="強制停止") locked=true;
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
      void api.track(false).catch(()=>{});
    }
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
get("camera-tab").onclick=()=>selectCamera(false);
get("pc-tab").onclick=()=>selectCamera(true);
get("pc-device").onchange=()=>{
  if (!external) return;
  pcCamera.close();
  void pcCamera.open();
};
function render() {
  if (btMode) return;
  speakerUi();
  trackingUi();
  const moving=pointing || sonarState?.角度変更中;
  PieCarSonar.render(document,sonarState?.角度,moving,canPoint());
  const ready = connected && !mediaChanging && !changing && driveReady() && !sensorWait && !initializing && !moduleOpen && !locked && !testing && videoReady();
  get("camera-panel").hidden = external && !onboardReady();
  get("connect").disabled=connected||busy;
  get("disconnect").disabled=!connected&&!busy;
  updateText("disconnect",busy&&!connected ? "中止" : "切断");
  const idle=!moving && !initializing && !moduleOpen && !testing && !drive.active && !changing && !automatic() && !tracking?.pending;
  connectionState(connected,busy,idle && initAvailable && !locked,idle);
  get("modules").hidden=!connected || !moduleDevices.length;
  get("modules").disabled=moving || initializing || moduleBusy || locked || testing || changing || automatic() || tracking?.pending===true;
  get("modules").setAttribute("aria-expanded",String(moduleOpen));
  get("module-panel").hidden=!moduleOpen;
  get("module-device").disabled=get("module-close").disabled=moduleBusy;
  const cannotChange=!moduleOpen || !moduleReady || moduleBusy || locked || testing || !onboardReady();
  if(cannotChange || (removal && performance.now()-removal.time>10000)) removal=null;
  get("module-send").disabled=cannotChange;
  get("module-remove").disabled=cannotChange || !catalogEntry || !!(removal && performance.now()-removal.time<500);
  updateText("module-send",removal ? "キャンセル" : "機器を更新");
  updateText("module-remove",removal ? "除去を確定" : "カタログから除去");
  get("module-note").classList.toggle("warn",!!removal);
  updateText("module-note",removal ? "登録版と復旧用の旧版を除去し、車体アプリの処理に戻します。" :
    "送信した機器版は試験後に自動登録し、起動します。");
  updateText("module-stop",moduleBusy ? "更新を中止して全体停止" : "全体停止");
  document.querySelector('[data-dir="停止"]').disabled=!connected;
  get("transfer").disabled=connected||busy;
  buttons.forEach(b=>{
    b.disabled=!ready || !!tracking?.holding;
    b.classList.toggle("pressed",b.dataset.dir===drive.active);
  });
  speeds.forEach(b=>{b.disabled=!connected; b.setAttribute("aria-pressed",String(Number(b.dataset.speed)===speed));});
  updateText("photo-status",!mediaPrefs.車載カメラ ? "車載カメラ オフ" : !connected ? "未接続" : url&&!stale ? "映像受信中" : "映像待ち");
  updateText("activity",connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中");
  get("drive-hint").classList.toggle("warn",connected && (locked || sensorWait || needsSlow() || reduced || !!warning || !!appNote));
  const message=warning || featureMessage || (initializing ? "車体を初期化中・停止" : initReport) || appNote;
  updateText("drive-hint",!connected ? "接続後、映像とセンサーを確認してください" :
    locked ? (initReport ? initReport+"。走行停止中。周囲を確認し、再開時は切断して再接続してください" :
      "強制停止中。周囲を確認し、再開時は切断して再接続してください") :
    testing ? "車体アプリの動作と映像を確認中・走行停止" :
    mediaChanging ? "入力を切り替え中・停止" :
    !mediaPrefs.車載カメラ ? "車載カメラ オフ・Wi-Fi走行は映像確認後に操作できます" :
    changing && featureMessage ? featureMessage :
    moduleOpen ? (warning || (moduleBusy ? "機器を更新中・走行停止" : "機器の確認中・走行停止")) :
    sonarState?.走行連動 ? sonarState.近接 ? PieCarWheels.stopLabel : PieCarSonar.followHint(!!drive.active || sonarState.方向!=="停止") :
    moving ? "センサーの向きを変更中・走行停止" :
    !driveReady() ? automatic() ? "センサー測距中・自動で正面に戻ります" : "走行するにはセンサーを 0° に戻してください" :
    warning ? warning :
    sensorWait ? "ラインの測定待ち・走行停止" :
    sonarState?.近接 || (sonarState?.距離>0 && sonarState.距離<=PieCarWheels.stopDistanceCm) ? PieCarWheels.stopLabel :
    reduced || needsSlow() ? PieCarWheels.crawlLabel :
    tracking?.holding ? "走行保留中・再開は自動操縦をオフ→オン" :
    automatic() ? "自動操縦・"+tracking.label+"　停止で解除" :
    message ? message :
    pilotGuard()?.canHold && !external && !drive.active ? (audioMode==="AI自律" ? "正面2 cm以内" : "正面25 cm未満")+"・オンでも走行保留" :
    tracking?.enabled && !external && !drive.active && pilotGuard()?.blocked ? "自動操縦を開始できません　"+pilotGuard().blocked :
    audioMode==="AI自律" && !external && !drive.active ? "自動操縦をオンにすると音声指示を待ちます。顔追従・巡回は行いません" :
    tracking?.enabled && !external && !drive.active ? (followFaces ? "自動操縦をオンにすると顔に近づき、見失うと探索・巡回します" :
      analyzeGestures ? "自動操縦をオンにすると指差しの合図を待ちます" : "顔追従とジェスチャー操作はオフです") :
    mock ? "模擬モード・走行なし・実センサー未使用" :
    !onboardReady() ? "車載映像待ち・走行停止" :
    !ready ? "外部カメラの映像待ち・走行停止" :
    external ? "外部カメラと車載映像を確認してください" : "映像とセンサーを確認してください",true);
}
function showStatus(status) {
  if(audioState?.mic && !status.audio?.mic) speaker.close();
  audioState=status.audio;
  if(!changing || (!tracking?.enabled && status.faces?.enabled)) tracking=status.faces;
  if(tracking && !tracking.enabled && tracking.label) featureMessage=tracking.label;
  if(status.locked) locked=true;
  moduleDevices=status.moduleDevices ?? [];
  if(moduleOpen) {
    const samples=status.distances ?? [], valid=samples.filter(Number.isFinite);
    const range=valid.length ? Math.min(...valid).toFixed(2)+" ～ "+Math.max(...valid).toFixed(2)+" cm" : "未取得";
    get("module-stats").textContent="前方距離　"+range+"（"+samples.length+" 回）\n2 cm 以内 "+
      valid.filter(n=>n<=2).length+" 回　欠測 "+(samples.length-valid.length)+" 回";
  }
  initAvailable=status.initAvailable===true;
  testing=status.program==="testing";
  if(!pointing) sonarState=status.telemetry;
  const distance=pointing || status.telemetry?.角度変更中 ? null : status.telemetry?.距離;
  const lines=status.telemetry?.ライン.map(v=>v??"-").join("") ?? "-----";
  sensorWait=driveMode && (!status.telemetry || lines.includes("-"));
  reduced=!!drive.active && (reduced || needsSlow());
  const near=Number.isFinite(distance) && (status.telemetry.近接 || distance<=PieCarWheels.stopDistanceCm);
  const black=lines.includes("1");
  updateText("range",Number.isFinite(distance) ? distance.toFixed(2)+" cm" : "未取得");
  updateText("lines",lines);
  get("range").classList.toggle("warn",near || !Number.isFinite(distance) || distance<=PieCarWheels.crawlDistanceCm);
  get("lines").classList.toggle("warn",black);
  updateText("motion",status.motion || "応答待ち");
  updateText("onboard-source",status.video ?
    "Wi-Fi Direct　"+status.video.mbps+" Mbps · "+status.video.fps+" fps" : "Wi-Fi Direct");
  const caption=status.runtimeHash && status.program==="same" ? "最新プログラム一致" :
    status.runtimeHash && status.program==="updated" ? "最新プログラム適用済み" : programs[status.program];
  const digest=status.programHash ? "  "+status.programHash : "";
  const limit=status.limit && status.limit<100 ? "　出力上限 "+status.limit+"%" : "";
  updateText("program",caption ? caption+digest+limit : "PieCar Control");
  get("program").title="AiDiy Robo "+status.version+(status.runtimeHash ?
    "　制御 "+status.runtimeHash+"　アプリ "+status.programHash : "");
  get("program").classList.toggle("warn",["rollback","skipped"].includes(status.program));
  sessionMessage(mock ? "模擬・走行なし" : driveMode ? "実車・接続中" : "Wi-Fi Direct 接続中");
  const rejected=status.replySeq!==seenReply && status.rejection;
  seenReply=status.replySeq;
  const danger=near && drive.active!=="後退";
  const reason=status.blocked || rejected || (drive.active && danger && "前方2cm以内") ||
    (drive.active && sensorWait && "測定値の欠落");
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
    const v=mediaPrefs.車載カメラ && !mediaChanging ? await api.frame(frame) : null;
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
      if (url===next && !document.hidden && !document.querySelector("main").inert) {
        // ループ先頭の状態は前の画像に対応する。枠と同じ番号の判定を表示する。
        const epoch=featureEpoch;
        const faces=await api.shown(v.id);
        if(seq===generation && epoch===featureEpoch && !changing && faces?.enabled) tracking=faces;
      }
    }
    if(seq!==generation) return;
    const age=performance.now()-accepted;
    if(url && age>=videoTimeout && !stale) {
      stale=true;
      // 車体を保護停止して走行登録を外した後に、手動停止を重ねてチェックを消さない。
      if(!tracking?.holding) stop();
    }
    if(url && age>=3500) clear();
    render();
  } catch {
    if(seq!==generation) return;
    await reset("通信エラー・停止");
    return;
  }
  // カメラ・マイクとも休止中の表示だけ間引く。制御側の定期送信と停止監視は独立。
  const idle=!mediaPrefs.車載カメラ && !mediaPrefs.マイク && !mediaChanging && !external &&
    !drive.active && !automatic() && !pointing && !initializing && !moduleOpen;
  if(seq===generation) timer=setTimeout(()=>loop(seq),idle ? 90 : 45);
}
async function reset(message,retry=false,remainingMs=Infinity) {
  const seq=++generation;
  if(connected) showAnswer("");
  const mayRetry=retry && (connected || busy) && !locked && !testing && !moduleBusy && !initializing && !document.hidden;
  let plan=mayRetry && wifiRecovery.schedule(()=>{
      if(seq!==generation) return;
      if(document.hidden) return void reset("再接続を中止しました");
      void connectWifi(true);
    });
  if(plan && plan.seconds*1000>=remainingMs) plan=null;
  recovering=!!plan;
  speaker.close();
  audioState=undefined;
  clearTracking();
  if (!plan) wifiRecovery.cancel();
  cancelLogRead();
  clearTimeout(timer);held.clear();drive.cancel();connected=false;busy=true;clear();
  reduced=false; pointing=false; sonarState=undefined;
  warning=appNote=initReport=""; testing=sensorWait=initAvailable=initializing=false;
  moduleSeq++;
  clearTimeout(moduleTimer);
  moduleDevices=[];
  moduleOpen=moduleBusy=moduleReady=false;
  if (external) pcCamera.close();
  render();
  get("range").textContent="未取得";
  get("lines").textContent="-----";
  get("motion").textContent="未接続";
  get("onboard-source").textContent=get("connect-bt").checked ? "Bluetooth LE" : "Wi-Fi Direct";
  get("program").textContent="PieCar Control";
  get("program").title="";
  for(const id of ["range","lines","program"]) get(id).classList.toggle("warn",false);
  if (plan) {
    get("status").textContent=message+"。"+plan.seconds+"秒後に再接続（"+plan.attempt+"/"+plan.limit+"）";
    return;
  }
  get("status").textContent=mayRetry ? message+"。再接続を終了しました。BT で Pi ログを確認できます。" : message;
  try { await api.disconnect(); }
  finally { if (seq===generation) { busy=false; render(); } }
}
api.接続進捗(message=>{
  if(busy&&!connected) get("status").textContent=message;
});
get("connect").onclick=async()=>{
  if(btMode||busy||connected)return;
  if(get("connect-bt").checked) return connectBluetooth();
  return connectWifi(false);
};
async function connectWifi(recover) {
  // 自動復旧の途中で接続期限に達すると、例外で reset を通らない。新しい操作だけ回数を初期化する。
  if(!recover) wifiRecovery.cancel();
  busy=true;const seq=++generation;render();get("status").textContent="Wi-Fi Direct の設定を確認中…";
  try {
    const result=await api.connect(recover,mediaPrefs.車載カメラ,mediaPrefs.マイク);
    if(seq!==generation)return;
    if(result?.recoverable===true) {
      // 署名済み制御一式の受領後は別のグループになる。初回参加の失敗回数は一度だけ切り離す。
      if(result.received) wifiRecovery.cancel();
      return reset(result.stopped,true,result.remainingMs);
    }
    wifiRecovery.connected();
    showAnswer("");
    speed=1;
    recovering=false;
    mock=result?.mode==="mock";
    driveMode=result?.mode==="drive-v4";
    sensorWait=driveMode;
    testing=result?.program==="testing";
    power=result.power;
    showSpeedSettings(power);
    renewMs=result.renewMs;
    locked=false;
    connected=true;frame=accepted=seenReply=0;stale=false;
    if(recover && !testing) logPanel.reconnected();
    if (external) void pcCamera.open();
    void loop(seq);
  } catch(e) {
    if(seq===generation) {
      speaker.close();
      get("status").textContent=e.message.replace(/^Error invoking remote method 'wifi:connect': (?:Error: )?/,"");
    }
  }
  finally {if(seq===generation){recovering=false;busy=false;render();}}
}
get("initialize").onclick=async event=>{
  if(!event.isTrusted || get("initialize").disabled || !document.hasFocus() || get("log-panel").open) return;
  if(btMode) return bt?.initialize();
  if(!connected || moduleOpen || !initAvailable || initializing || locked || testing || !document.hasFocus()) return;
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
    speed=1;
    initReport=!result?.length ? "車体リセットを確認できませんでした" :
      result.every(item=>item.result==="OK") ? "車体リセット完了（"+result.length+" 機器）" :
        result.map(item=>item.device+" "+item.result).join(" / ");
  } catch {
    if(seq===generation) initReport="車体リセットを確認できませんでした";
  } finally {
    if(seq===generation) { initializing=false; render(); void loop(seq); }
  }
};
function moduleMessage(message,warn=false) {
  get("module-version").textContent=message;
  get("module-version").classList.toggle("warn",warn);
}
async function inspectModule(action="read",refresh=false) {
  const device=get("module-device").value;
  if(!moduleOpen || moduleBusy || !moduleDevices.includes(device)) return;
  clearTimeout(moduleTimer);
  const seq=++moduleSeq;
  const expected=catalogEntry;
  moduleBusy=action!=="read";
  if(!refresh) {
    moduleReady=false;
    catalogEntry=null;
    moduleMessage(action==="remove" ? "カタログ除去の署名を確認中…" :
      action==="send" ? "転送・署名確認・試験中…" : "使用中の版を確認中…");
  }
  render();
  try {
    const result=await (action==="remove" ? api.removeModule(device,expected) :
      action==="send" ? api.updateModule(device) : api.moduleStatus(device));
    if(moduleSeq!==seq) return;
    if(!result) throw Error("no result");
    const failed=["rollback","failed","cancelled"].includes(result.state);
    const label=result.state==="rollback" ? "復旧済み" : failed ? "前回は未適用" :
      result.update!==null ? "更新中" : result.state==="removed" ? "除去済み" :
      action==="send" || result.state==="updated" ? "照合済み" : "使用中";
    const version=result.version ? "機器版 "+result.version : "車体アプリ";
    moduleMessage(label+"　"+version+"　"+result.sha.slice(0,8),failed);
    moduleReady=result.update===null;
    const {version:number,highestVersion,sha}=result;
    catalogEntry=number && moduleReady ? {version:number,highestVersion,sha} : null;
    if(removal && (removal.device!==device || removal.version!==number ||
       removal.highestVersion!==highestVersion || removal.sha!==sha)) removal=null;
  } catch {
    if(moduleSeq!==seq) return;
    moduleReady=false;
    moduleMessage(moduleBusy ? "変更を確認できません。使用中の版を再確認してください。" : "版を取得できません。",true);
  } finally {
    if(moduleSeq===seq) {
      moduleBusy=false;
      render();
      // 確定後に車両側で前の版へ戻ったときも、表示を更新する。
      moduleTimer=setTimeout(()=>{if(seq===moduleSeq) void inspectModule("read",true);},1500);
    }
  }
}
function closeModules() {
  if(moduleBusy) return;
  moduleSeq++;
  clearTimeout(moduleTimer);
  moduleOpen=moduleReady=false;
  render();
}
get("modules").onclick=event=>{
  if(!event.isTrusted || !connected || !moduleDevices.length || moduleBusy || initializing || testing || locked ||
      changing || automatic() || tracking?.pending) return;
  if(moduleOpen) return closeModules();
  moduleOpen=true;
  stop("全体停止");
  const select=get("module-device");
  select.replaceChildren(...moduleDevices.map(device=>{
    const option=document.createElement("option");
    option.textContent=option.value=device;
    return option;
  }));
  select.value=moduleDevices.includes("前方距離計") ? "前方距離計" : moduleDevices[0];
  get("module-stats").textContent="";
  return inspectModule();
};
get("module-device").onchange=()=>inspectModule();
get("module-close").onclick=closeModules;
get("module-stop").onclick=()=>stop("全体停止");
get("module-send").onclick=event=>{
  if(!event.isTrusted || !document.hasFocus() || get("module-send").disabled) return;
  if(removal) { removal=null; render(); return; }
  return inspectModule("send");
};
get("module-remove").onclick=event=>{
  if(!event.isTrusted || !document.hasFocus() || get("module-remove").disabled || !catalogEntry) return;
  const device=get("module-device").value;
  if(!removal || removal.device!==device || performance.now()-removal.time>10000) {
    removal={...catalogEntry,device,time:performance.now()};
    render();
    return;
  }
  if(performance.now()-removal.time>=500) return inspectModule("remove");
};
get("disconnect").onclick=()=>!btMode && reset(connected ? "切断しました" : "接続を中止しました");
document.querySelector('[data-dir="停止"]').onclick=stop;
for(const button of speeds) button.onclick=()=>{if(btMode)return;if(drive.active || automatic()) stop();speed=Number(button.dataset.speed);render();};
for(const button of buttons) held.pointer(button,button.dataset.dir);
document.querySelectorAll("[data-window]").forEach(button=>
  button.onclick=()=>{stop();desktop.窓(button.dataset.window);});
setupRoboTitle({api:desktop,stop,report:text=>{get("status").textContent=text;}});
desktop.停止(stop);
// 起動時は表示だけ行い、接続時に再読込と検証を行う。
desktop.PieCar速度(true).then(values=>{
  if(!btMode && !connected && !busy) showSpeedSettings(values);
}).catch(()=>{});
window.addEventListener("keydown",e=>{
  if (busy && !btMode && (e.code==="Escape" || (recovering && e.code==="Space"))) {
    e.preventDefault();
    if(!e.repeat) void reset("接続を中止しました");
    return;
  }
  if (!connected || e.isComposing || e.defaultPrevented || (get("log-panel").open || reviewDialog.open) && e.code!=="Escape") return;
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
window.addEventListener("blur",stop);
document.addEventListener("visibilitychange",()=>{
  if (document.hidden) {
    if (recovering) void reset("再接続を中止しました");
    stop();
    if (external) pcCamera.close();
  } else if (external && connected) void pcCamera.open();
});
function closePage() {
  clearTimeout(toolsTimer);
  clearTimeout(autonomyTimer);
  speaker.close();
  wifiRecovery.cancel();
  if(recovering) void reset("再接続を中止しました");
  if (btMode) bt?.close();
  pcCamera.close();
}
window.addEventListener("pagehide",closePage);
desktop.終了前?.(closePage);
void checkVoiceTools();
void checkAutonomy();
render();

// ログを開いている間も定期確認と停止を優先する。
const speakerTest=get("speaker-test");
let speakerTrial=0;
const logPanel=setupRoboLogPanel({
  get,
  canRead:()=>!!(btConnected || connected) && !drive.active && !moduleOpen && !changing && !automatic() && !tracking?.pending,
  beforeOpen:()=>{ if(automatic()) stop(); },
  request:()=>btMode ? bt.getLogs() : api.getLogs(),
  loaded:rows=>{
    const output=rows.findLast(row=>row.機器名==="スピーカー" &&
      ["USB機器確認","USB未接続"].includes(row.イベント));
    speakerTest.hidden=output?.USB識別子!=="1233:1719" || btAudioOn();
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
  speakerTest.hidden=true;
  speakerTest.disabled=false;
}
function cancelLogRead() { invalidateSpeakerTest(); logPanel.disconnect(); }
get("log-panel").addEventListener("close",invalidateSpeakerTest);
speakerTest.onclick=async event=>{
  if(!event.isTrusted || !document.hasFocus() || !get("log-panel").open || speakerTest.hidden ||
    speakerTest.disabled || readingLog || automatic() || btAudioOn() || drive.active || changing ||
    echoChanging || mediaChanging || initializing || locked || testing || moduleOpen) return;
  const ticket=++speakerTrial;
  const info=get("log-info"),reload=get("log-reload");
  speakerTest.disabled=reload.disabled=true;
  info.textContent="車体のQ5+を照合し、再生音量を30％に設定して試聴中…";
  let ok=false;
  try { ok=await (btMode ? bt.testSpeaker() : api.testSpeaker()); }
  catch { /* 実機の状態はログで確認する。自動再送しない。 */ }
  if(ticket!==speakerTrial || !get("log-panel").open) return;
  speakerTest.disabled=reload.disabled=false;
  info.textContent=ok ? "車体で2つの挨拶の再生処理が完了しました。再取得で音量を確認できます。" :
    "試聴の完了を確認できません。再取得でUSB機器と音量を確認してください。";
};
