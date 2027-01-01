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
const echoCheck=get("audio-echo");
const echoNames={OFF:"オフ",START:"準備中",ON:"待機中",REC:"録音中",PLAY:"再生中",ERROR:"利用不可"};
const echoState=()=>btMode ? echoNames[btEcho] : audioState?.echo;
const echoOn=()=>!!echoState() && !["オフ","未接続"].includes(echoState());
let echoEnabled=false,echoChanging=false,echoPending=false,echoFailed=false,echoObserved=false,echoEpoch=0;
// 入力の初期状態は接続方式に関係なく共通。機器の選択だけをこのPCに保存する。
const mediaInputs={"車載カメラ":get("camera-enabled"),"マイク":get("mic-enabled")};
const mediaPrefs={"車載カメラ":true,"マイク":true};
let mediaChanging=false,btConnected=false;
// 通常起動はオン。実車試験用の --wheels-off はこの起動だけ両方式でオフから始める。
const wheelCheck=get("wheels-enabled");
let wheels=window.location?.search!=="?wheels=off",wheelChanging=false,wheelEpoch=0;
wheelCheck.onchange=async event=>{
  if(!event.isTrusted || wheelCheck.disabled || document.hidden || !document.hasFocus()) return mediaUi();
  wheels=wheelCheck.checked;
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
};
for(const device of Object.keys(mediaInputs)) {
  try { mediaPrefs[device]=window.localStorage?.getItem("piecar."+device)!=="off"; } catch {}
  mediaInputs[device].checked=mediaPrefs[device];
  mediaInputs[device].onchange=event=>switchMedia(event,device);
}
function mediaUi() {
  wheelCheck.checked=wheels;
  wheelCheck.disabled=busy || wheelChanging || changing || mediaChanging || echoChanging || moduleOpen ||
    initializing || testing || readingLog || (btMode && !btConnected) || locked;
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
  if(event.isTrusted && !get("speaker").disabled) {
    speaker.toggle();
    if(connected && !btMode) void changePreference("PC再生",speaker.enabled);
  }
  speakerUi();
};
api.音声受信((pcm,at)=>{
  if(connected && !btMode && !initializing && mediaPrefs.マイク) speaker.play(pcm,at);
});
function showBluetoothSettings() {
  get("bt-settings").hidden=!desktop.Bluetooth設定 || !get("connect-bt").checked || get("connect-bt").disabled;
}
get("bt-settings").onclick=event=>{
  if(event.isTrusted && !get("bt-settings").hidden) desktop.Bluetooth設定();
};
function connectionState(ready, waiting, resetReady, logReady) {
  btConnected=btMode && ready;
  mediaUi();
  get("connect-bt").disabled=get("connect-wifi").disabled=ready||waiting;
  showBluetoothSettings();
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
  showBluetoothSettings();
  if(bluetooth) pauseRepeat();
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
  ++wheelEpoch;
  wheelChanging=false;
  desktop.PieCarBT終了?.();
  btMode=btConnected=false;
  btEcho="";
  resetEcho();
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
  const preset={speed,external};
  selectCamera(false);
  btMode=true;
  resetEcho();
  trackingUi();
  get("stop-label").textContent="停止";
  get("lock-label").hidden=true;
  get("onboard-source").textContent="Bluetooth LE";
  get("photo-status").textContent="BT 接続中";
  try {
    // requestDevice はクリックの中で呼ぶ。選択中から切断まで Wi-Fi 操作を受け付けない。
    if (!bt) {
      const pick=setupRoboPicker(document,desktop);
      bt=PieCarBluetooth.setupPage(document,navigator.bluetooth,{
        dual:{active:()=>btMode,camera:()=>mediaPrefs.車載カメラ,released:releaseBluetooth,lost:()=>{btEcho="";resetEcho();cancelLogRead();trackingUi();},proof:api.btProof,report:sessionMessage,
          reconnected:()=>logPanel.reconnected(),
          microphone:()=>mediaPrefs.マイク,wheels:()=>wheels,
          echoState:state=>{if(btMode) {btEcho=state;trackingUi();syncEcho();}},
          state:({ready,available,busy,failed})=>{
            const changed=btConnected!==ready;
            if(btConnected && !ready) speed=1;
            connectionState(ready,true,available&&!busy&&!failed,available&&!busy);
            if(changed) {trackingUi();if(ready) syncEcho();}
            if (ready) sessionMessage(get("status").textContent);
          }},
        record:api.btLog,readMotorPower:desktop.PieCar速度,pairSelected:desktop.PieCar認証,
        cancelPairing:desktop.PieCar認証中止,
        requestDevice:options=>pick(navigator.bluetooth,options),
      });
    }
    return bt.connect(preset);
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
const videoReady = () => mediaPrefs.車載カメラ && !!url && (!external || pcCamera.fresh());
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
let pilotOnConnect=false;
let followFaces=true, analyzeGestures=true, gestureChanging=false;
const audioModes=["audio-off","audio-autonomy"].map(get);
// 画面の選択と操縦開始は別。機器の準備中や再接続でも、選択だけを保持する。
let audioMode="AI自律", audioModeChanging=false;
let autonomyReady=null, autonomyTimer;
const repeatCheck=get("pilot-repeat");
const repeatDisconnected="接続が切れたため反復を停止しました。再接続後は自律操縦を有効にして、新しい指令を送ってください。";
const repeatRecovering="反復の目的を保持しています。同じ車体への再接続後、停止と最新の観測を確認して続けます。";
let repeatEnabled=false, repeatActive=false, repeatChanging=false, repeatReason="";
let extendedRecovery=false;
const repeatSelected=()=>repeatEnabled && audioMode==="AI自律" && !btMode && !get("connect-bt").checked;
const waitingForRepeat=()=>repeatSelected() && repeatReason==="通信復旧待ち";
function pauseRepeat(localSelection=false) {
  // 接続後はメイン側で停止操作と同時に取り消す。接続前の調査中も次の依頼を止められる。
  if((!connected || localSelection) && (repeatEnabled || repeatChanging)) void api.pauseRepeat().catch(()=>{});
}
api.反復状態((on,active,reason)=>{
  repeatEnabled=on===true;
  repeatActive=repeatEnabled && active===true;
  repeatReason=repeatEnabled && reason || "";
  if(extendedRecovery && !waitingForRepeat()) void reset("反復の再接続を中止しました");
  if(repeatReason==="切断" && repeatSelected()) showAnswer(repeatDisconnected);
  if(repeatReason==="通信復旧待ち" && repeatSelected()) showAnswer(repeatRecovering);
  if(repeatReason==="再開取消") {pilotOnConnect=false;showAnswer("反復の自動再開を取り消しました。");}
  trackingUi();
});
repeatCheck.onchange=async event=>{
  const next=repeatCheck.checked;
  if(!event.isTrusted || repeatCheck.disabled || document.hidden || !document.hasFocus()) return trackingUi();
  repeatChanging=true;
  trackingUi();
  try {
    if(!await api.repeat(next)) showAnswer("反復継続を切り替えられません。");
  } catch { showAnswer("反復継続の状態を確認できません。"); }
  finally { repeatChanging=false;trackingUi(); }
};
let submitting=null,reviewing=null;
const promptInput=get("pilot-input"),answer=get("pilot-answer"),reviewDialog=get("codex-dialog");
const catPrompt="好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。";
// 再起動時に最後に受け付けた指令を入力欄に戻すだけ。再送や反復の開始はしない。
const lastPromptKey="piecar.最後のテキスト指令";
function initialPrompt() {
  try {
    const value=window.localStorage?.getItem(lastPromptKey);
    if(value?.trim() && value.length<=200 && !/\p{C}/u.test(value.replaceAll("\n",""))) return value;
  } catch {}
  return catPrompt;
}
promptInput.value=initialPrompt();
// 入力欄へ戻るたびに、最初の一文字で前の文を置き換えられるようにする。
promptInput.addEventListener("focus",()=>promptInput.select());
const promptShortcut=get("prompt-shortcut");
function canSendText() {
  return !btMode && !get("connect-bt").checked && autonomyReady && !busy && !changing &&
    !audioModeChanging && !mediaChanging && !initializing && !locked && !moduleOpen && !testing;
}
// 反復実行中の目的や入力途中の文章を、フォーカス移動で置き換えない。
function canSendExample() {
  return !promptInput.value && canSendText() && !submitting && !repeatChanging && !repeatActive &&
    connected && !btMode && !get("connect-bt").checked && audioMode==="AI自律" &&
    automatic() && tracking.voiceOnly && !tracking.holding && voiceReady() && !external && videoReady();
}
let answerVersion=0;
function showAnswer(text) {
  ++answerVersion;
  answer.textContent=text;
  answer.hidden=!text;
  answer.title=text;
}
function inputUi() {
  const bluetooth=btMode || get("connect-bt").checked;
  updateText("pilot-target",bluetooth ? "Wi-Fi Direct 専用" : "OpenAI");
  const hint=bluetooth ? "Wi-Fi Direct で利用できます" :
    repeatSelected() && repeatActive ? "新しい指令に切り替える" : catPrompt;
  if(promptInput.placeholder!==hint) promptInput.placeholder=hint;
  // ログイン確認・接続・判定を待つ間も次の指令を編集できる。送信条件だけを別に判定する。
  promptInput.disabled=!!bluetooth;
  const hideShortcut=!canSendExample();
  if(promptShortcut.hidden!==hideShortcut) {
    promptShortcut.hidden=hideShortcut;
    if(!hideShortcut) {
      promptInput.setAttribute("aria-keyshortcuts","Tab");
      promptInput.setAttribute("aria-describedby","prompt-shortcut");
    } else {
      promptInput.removeAttribute("aria-keyshortcuts");
      promptInput.removeAttribute("aria-describedby");
    }
  }
  get("repeat-note").hidden=!hideShortcut || !repeatSelected();
  updateText("repeat-note",!autonomyReady ? "共有ログインを確認" : mediaPrefs.マイク ? "音声指令を優先" : "テキスト指令");
  if(bluetooth) promptInput.title="テキスト依頼は Wi-Fi Direct 側で利用できます";
  else promptInput.title=!autonomyReady ? "共有OpenAI OAuthのログインを確認してください" :
    "入力内容と、接続時はこの接続の会話履歴・車載画像1枚・センサー値をOpenAIに送ります。車体操作はAI自律で自律操縦中のみ。調査と変更は必要な場合だけCodexに依頼します。";
  const text=promptInput.value.trim();
  const replace=!!text && audioMode==="AI自律" && submitting?.autonomous && submitting.text!==text;
  get("pilot-send").disabled=!canSendText() || !text || (!!submitting && !replace);
  updateText("pilot-send",replace ? "切替" : submitting ? "確認中" : "送信");
  get("codex-review").disabled=bluetooth || busy || !!drive.active || pointing || moduleOpen;
}
async function sendPrompt(example=false) {
  const value=example ? catPrompt : promptInput.value;
  if(document.hidden || !document.hasFocus() || !value.trim()) return;
  if(example ? !canSendExample() : get("pilot-send").disabled) return;
  const seq=generation,previousAnswer=answerVersion;
  const request=submitting={text:value.trim(),autonomous:audioMode==="AI自律"};
  const current=()=>submitting===request && seq===generation && !btMode && !get("connect-bt").checked;
  // 送信操作の時点でだけ選択する。遅れて返った応答で次の入力やカーソル位置を変えない。
  if(example) promptInput.value=value;
  if(document.activeElement===promptInput) promptInput.select();
  else promptInput.focus({preventScroll:true});
  inputUi();
  try {
    const result=await api.ask(request.text,request.autonomous);
    if(submitting!==request) return;
    if(result) {
      try { window.localStorage?.setItem(lastPromptKey,request.text); } catch {}
    }
    if(!result && current() && previousAnswer===answerVersion) {
      showAnswer(!autonomyReady ? "共有ログインを確認してください。" :
        connected && request.autonomous ? "依頼を完了できませんでした。車体の接続、映像、距離計の向きを確認してください。" :
        "依頼を受け付けられませんでした。ネットワークと共有ログインを確認してください。");
    }
  } catch { if(current()) showAnswer("依頼を確認できませんでした。"); }
  finally {if(submitting===request){submitting=null;inputUi();}}
}
promptInput.addEventListener("input",inputUi);
promptInput.onkeydown=event=>{
  if(!event.isTrusted || event.defaultPrevented || event.isComposing || event.keyCode===229) return;
  const example=event.key==="Tab";
  if(example) {
    if(event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
        document.activeElement!==promptInput || promptShortcut.hidden || !canSendExample()) return;
  } else if(event.key!=="Enter" || event.shiftKey) return;
  event.preventDefault();
  if(!event.repeat) void sendPrompt(example);
};
get("pilot-send").onclick=event=>{if(event.isTrusted) void sendPrompt();};
api.依頼結果(data=>{
  // 走査中の画面更新に依存せず、測定が終わった時点で全方向の結果を一度に表示する。
  const points=data.測距結果?.測定;
  const detail=points?.length>1 ? "　"+points.map(p=>
    (p.角度>0?"+":"")+p.角度+"° "+(p.距離===null?"未取得":p.距離+"cm")).join("　") : "";
  showAnswer(data.本文+detail);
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
  get("codex-note").textContent=get("codex-save").disabled ? "保存するには自律操縦を解除し、車体を停止してください。" : "";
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
const pilotHelp=get("pilot").title;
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
  if(!btMode) trackingUi();
  autonomyTimer=setTimeout(checkAutonomy,10000);
}
function removeBox() {
  get("tracking-box").setAttribute("hidden","");
  point=0;
}
function overlay(data) {
  removeBox();
  if(external) return;
  if(automatic() && !tracking.holding && !tracking.voiceOnly && analyzeGestures) point=data.point;
  if(!tracking?.enabled || !data.box) return;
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
  const canUse=connected && !external && !btMode && tracking && !busy && !changing && !initializing && !testing &&
    !drive.active && !readingLog && !get("log-panel").open && !locked && !moduleOpen && videoReady();
  // 明示指令は表示済み画像で受け付ける。顔追従の開始には最新の判定が必要。
  const bluetooth=btMode || !!get("connect-bt").checked;
  const manualVoice=!bluetooth && audioMode==="AI自律";
  const issue=voiceIssue();
  const canPilot=canUse && (manualVoice ? !issue : onboardReady() && (!on || tracking.ready));
  get("tracking-tools").hidden=external || bluetooth;
  if(!btMode) {
    get("bt-colors").hidden=external || !bluetooth;
    get("bt-mono").disabled=get("bt-color").disabled=!mediaPrefs.車載カメラ || mediaChanging;
  }
  updateText("track",on ? "顔検出 オン" : "顔検出 オフ");
  get("track").classList.toggle("active",on);
  const guard=pilotGuard();
  echoUi();
  // 復旧待ちの選択表示だけでは開始しない。同一車体を確認した接続結果で初めて開始を予約する。
  const selected=(pilotOnConnect || !connected && waitingForRepeat()) && !bluetooth;
  const switching=busy || mediaChanging || echoChanging || audioModeChanging || gestureChanging || changing;
  get("pilot-start").disabled=bluetooth || switching || !canPilot || tracking?.pending ||
    (guard?.blocked && !guard.canHold) || pointing || sensorWait || sonarState?.方向!=="停止" || sonarState?.角度変更中;
  get("pilot-start").hidden=!connected || !selected || manualVoice;
  get("pilot").disabled=bluetooth || (connected && switching) || (!auto && !selected && (external ||
    (connected && get("pilot-start").disabled)));
  get("pilot").checked=auto || selected;
  get("repeat-label").hidden=!manualVoice;
  repeatCheck.checked=repeatEnabled;
  repeatCheck.disabled=!manualVoice || repeatChanging || !repeatEnabled && (!!issue || busy || changing ||
    mediaChanging || audioModeChanging || locked || moduleOpen || readingLog || initializing || testing || !!tracking?.holding);
  get("pilot-state").hidden=!auto && !selected && !(manualVoice && repeatEnabled);
  updateText("pilot-state",
    waitingForRepeat() ? "復旧待ち" :
    selected ? (!connected ? "接続待ち" : manualVoice ? "準備待ち" : "開始待ち") :
    auto && tracking.holding || repeatActive && repeatReason==="操縦保留" ? "操縦保留" : manualVoice && repeatEnabled ? (repeatActive ? "反復中" : "指令待ち") :
    auto ? (tracking.voiceOnly ? (mediaPrefs.マイク ? "音声操作" : "テキスト操作") : "操縦中") : "");
  get("pilot-state").title=manualVoice && repeatReason ? "反復の待機理由　"+repeatReason : get("pilot-state").textContent;
  const imageDisabled=bluetooth || !mediaPrefs.車載カメラ || mediaChanging || manualVoice || external || changing || gestureChanging || audioModeChanging || (connected && !tracking);
  get("follow").checked=!bluetooth && mediaPrefs.車載カメラ && !manualVoice && followFaces;
  get("gesture").checked=!bluetooth && mediaPrefs.車載カメラ && !manualVoice && analyzeGestures;
  get("follow").disabled=get("gesture").disabled=imageDisabled;
  for(const radio of audioModes) {
    radio.checked=radio.value===(bluetooth ? "オフ" : audioMode);
    radio.disabled=bluetooth || mediaChanging || changing || echoChanging || audioModeChanging ||
      (auto && radio.id==="audio-autonomy" && !!issue);
  }
  updateText("audio-note",manualVoice && issue ? issue :
    auto && tracking.holding ? "再開は有効をオフ→オン" :
    manualVoice && !mediaPrefs.マイク ? "マイクがオフ・テキストで操作" :
    manualVoice && auto ? micHint() : "",true);
  get("audio-autonomy-label").title=bluetooth ? "音声解析は Wi-Fi Direct で利用できます" :
    issue ? "自律操縦の開始前に確認してください　"+issue :
    !mediaPrefs.マイク ? "テキスト指令と車載映像・センサー値を使います。音声入力は休止中です。停止ボタンかEscで停止します。" :
    repeatSelected() ? "反復中の声もWAVでOpenAIに送ります。新しい操縦は前の一手を取り消して優先します。反復を終えるときは「停止」かチェック解除を使ってください。" :
    "音声またはテキスト、この接続の会話履歴、車載画像1枚、センサー値をOpenAIに送ります。車体操作のほか、必要に応じてCodexで設定調査・変更や機器の改造を行います";
  get("pilot-label").title=get("pilot").title=bluetooth ? "自律操縦は Wi-Fi Direct で利用できます" :
    auto ? "自律操縦とAIへの音声入力を停止します" :
    !connected ? "接続前に選択できます。接続後、AI自律は指令待ち、画像解析は開始待ちになります" :
    selected ? "接続前の選択を解除します" : manualVoice && issue ? issue :
    guard?.canHold ? "正面が近いため操縦を保留します。正面が空いても自動で発進しません" :
    manualVoice && !mediaPrefs.マイク ? "テキストの指令を待ちます。緊急時は停止ボタンかEsc。" :
    manualVoice && repeatEnabled ? "音声・テキストの指令を待ちます。緊急時は停止ボタンかEsc。" :
    manualVoice ? "音声・テキストの指令を待ちます。指示ごとに一度だけ操作します" :
    !followFaces ? (analyzeGestures ? "指差しの合図を待ちます。顔追従・巡回は行いません" : "顔や指差しで操縦しません") : pilotHelp;
  get("tracking-overlay").hidden=(!on && !auto) || !onboardReady();
  mediaUi();
  if(stale || !on && (!auto || manualVoice || !analyzeGestures || tracking.holding)) removeBox();
  else if(!on) get("tracking-box").setAttribute("hidden","");
  const state=get("tracking-state");
  state.classList.toggle("auto",auto);
  const hand=!auto || manualVoice || !analyzeGestures || gestureChanging ? "" :
    point===-2 ? "↑ 後退の合図" : point===2 ? "↓ 前進の合図" :
    point===1 ? "右を指差し →" : point===-1 ? "← 左を指差し" :
    tracking?.hands==="loading" ? "指差し準備中" : tracking?.hands==="unavailable" ? "指差し利用不可" : "";
  const audio=aiMessage();
  updateText("tracking-state",[auto?"自律操縦 ON":"",tracking?.voiceOnly && audio ? "" : tracking?.label,audio,hand].filter(Boolean).join(" · "));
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
for(const radio of audioModes) radio.onchange=async event=>{
  if(!event.isTrusted || radio.disabled || !radio.checked) return trackingUi();
  const next=radio.value;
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
};
for(const option of ["follow","gesture"]) get(option).onclick=async event=>{
  if(!event.isTrusted || get(option).disabled) return trackingUi();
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
};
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
  echoCheck.checked=echoEnabled;
  echoCheck.disabled=!mediaPrefs.マイク || mediaChanging || echoChanging || changing || busy || initializing || testing ||
    locked || readingLog || moduleOpen || btMode && !btConnected || !available && !echoEnabled;
  const state=echoState();
  const text=echoFailed ? "設定失敗" : !live ? "" : echoChanging ? "切替中" :
    !echoEnabled ? "" : !mediaPrefs.マイク ? "休止中" : !available ? "未接続" :
    echoPending || !state || state==="オフ" && !echoObserved ? "準備中" : state;
  const badge=get("echo-state");
  badge.hidden=!text;
  badge.classList.toggle("warn",["設定失敗","利用不可","未接続","オフ"].includes(text));
  updateText("echo-state",text);
  get("echo-label").title=!mediaPrefs.マイク ? "マイクをオンにすると使えます" :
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
    changing || busy || initializing || testing || locked || moduleOpen || readingLog || tracking?.pending ||
    audioState?.playing || !document.hasFocus() || document.hidden || get("log-panel").open) return;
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
echoCheck.onchange=event=>{
  if(!event.isTrusted || echoCheck.disabled || !document.hasFocus() || document.hidden) return trackingUi();
  const enabled=echoCheck.checked;
  // まだ車体に届いていない事前設定は、未接続の機器にオフを要求せず取り消す。
  const unsent=!echoOn() && (echoPending || echoFailed);
  if((btMode ? btConnected : connected) && (enabled || !unsent)) return changeEcho(enabled);
  echoEnabled=enabled;
  resetEcho();
  trackingUi();
};
get("pilot").onclick=e=>{
  if(!e.isTrusted || get("pilot").disabled || !document.hasFocus() || document.hidden) return trackingUi();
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
  get("pilot").checked=automatic();
  return changePilot(!automatic());
};
get("pilot-start").onclick=e=>{
  if(e.isTrusted && pilotOnConnect && connected && !get("pilot-start").disabled &&
      !get("pilot-start").hidden && document.hasFocus() && !document.hidden) return changePilot(true);
};
function clearTracking() {
  featureEpoch++;
  tracking=null;
  changing=false;
  featureMessage="";
  removeBox();
  get("tracking-overlay").hidden=true;
}
const needsSlow=()=>!!sonarState && PieCarWheels.needsCrawl(sonarState);
const driveReady=()=>!pointing && PieCarSonar.canDrive(sonarState);
const canPoint=()=>!btMode && connected && !tracking?.holding && !busy && !changing && !get("log-panel").open && !readingLog && !drive.active && !pointing &&
  !initializing && !moduleOpen && !locked && !testing && videoReady() &&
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
  if(connected || scope==="全体停止" || scope==="強制停止") pilotOnConnect=false;
  pauseRepeat();
  removal=null;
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
  get("camera-panel").hidden = external && !url;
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
  speeds.forEach(b=>{b.disabled=busy || initializing || testing || moduleOpen;
    b.setAttribute("aria-pressed",String(Number(b.dataset.speed)===speed));});
  const age=performance.now()-accepted;
  const limit=sonarState?.映像確認===false ? PieCarWheels.crawlPercent : PieCarWheels.videoLimit(age);
  const delay=url && limit<100 ? "映像遅延・"+(limit===PieCarWheels.crawlPercent ? "微速" : "低速")+limit+"％以下" : "";
  updateText("photo-status",!mediaPrefs.車載カメラ ? "車載カメラ オフ" : !connected ? "未接続" : delay || (url ? "映像受信中" : "映像待ち"));
  updateText("activity",connected ? "Wi‑Fi Direct 接続中" : busy ? "接続確認中" : "待機中");
  get("drive-hint").classList.toggle("warn",connected && (!wheels || locked || sensorWait || needsSlow() || reduced || !!warning || !!appNote));
  const message=warning || featureMessage || (initializing ? "車体を初期化中・停止" : initReport) || appNote;
  updateText("drive-hint",!connected ? "接続後、映像とセンサーを確認してください" :
    wheelChanging ? "車輪設定を確認中" : !wheels && !locked && !warning ? "車輪オフ・操縦指令のみ" :
    locked ? (initReport ? initReport+"。操縦停止中。周囲を確認し、再開時は切断して再接続してください" :
      "強制停止中。周囲を確認し、再開時は切断して再接続してください") :
    testing ? "車体アプリの動作と映像を確認中・操縦停止" :
    mediaChanging ? "入力を切り替え中・停止" :
    !mediaPrefs.車載カメラ ? "車載カメラ オフ・Wi-Fi操縦は映像確認後に操作できます" :
    changing && featureMessage ? featureMessage :
    moduleOpen ? (warning || (moduleBusy ? "機器を更新中・操縦停止" : "機器の確認中・操縦停止")) :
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
    external ? "外部カメラと車載映像を確認してください" : "映像とセンサーを確認してください",true);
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
  const distance=pointing || (status.telemetry?.角度変更中 && !status.telemetry.操縦連動) ? null : status.telemetry?.距離;
  const lines=status.telemetry?.ライン.map(v=>v??"-").join("") ?? "-----";
  sensorWait=driveMode && !status.telemetry;
  reduced=!!drive.active && (reduced || needsSlow());
  const lineWarning=lines.includes("1") || lines.includes("-");
  updateText("range",Number.isFinite(distance) ? distance.toFixed(2)+" cm" : "未取得");
  updateText("lines",lines);
  get("range").classList.toggle("warn",!Number.isFinite(distance) || distance<=PieCarWheels.crawlDistanceCm);
  get("lines").classList.toggle("warn",lineWarning);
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
      if (url===next && !document.hidden && !document.querySelector("main").inert) {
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
    if(pilotOnConnect && audioMode==="AI自律" && displayed && !get("pilot-start").disabled &&
        !document.hidden && document.hasFocus()) void changePilot(true);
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
  const mayRetry=retry && (connected || busy) && !locked && !testing && !moduleBusy && !initializing && !document.hidden;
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
    get("status").textContent=message+"。"+plan.seconds+"秒後に再接続"+
      (plan.extended ? "（反復の復旧待ち）" : "（"+plan.attempt+"/"+plan.limit+"）");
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
function connectionPreferences() {
  return {speed,speaker:speaker.enabled,mode:audioMode,follow:followFaces,gestures:analyzeGestures};
}
async function connectWifi(recover) {
  extendedRecovery=false;
  // 自動復旧の途中で接続期限に達すると、例外で reset を通らない。新しい操作だけ回数を初期化する。
  if(!recover) wifiRecovery.cancel();
  busy=true;const seq=++generation;render();get("status").textContent="Wi-Fi Direct の設定を確認中…";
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
    showSpeedSettings(power);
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
    if(recover && !testing) logPanel.reconnected();
    if (external) void pcCamera.open();
    void loop(seq);
  } catch(e) {
    if(seq===generation) {
      speaker.close();
      const reason=e.message.replace(/^Error invoking remote method 'wifi:connect': (?:Error: )?/,"");
      if(recover && waitingForRepeat()) return reset(reason);
      get("status").textContent=reason;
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
get("disconnect").onclick=()=>{
  if(btMode) return;
  pilotOnConnect=false;
  return reset(connected ? "切断しました" : "接続を中止しました");
};
async function changePreference(key,value) {
  const session=generation;
  try { if(await api.preference(key,value)) return true; } catch {}
  if(session===generation) featureMessage=key+"の設定を車体で確認できません";
  return false;
}
document.querySelector('[data-dir="停止"]').onclick=stop;
for(const button of speeds) button.onclick=()=>{
  if(btMode || button.disabled) return;
  if(drive.active || automatic()) stop();
  speed=Number(button.dataset.speed);
  if(connected) void changePreference("前進速度",speed);
  render();
};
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
    if(!e.repeat) void get("disconnect").onclick();
    return;
  }
  // 反復中はテキスト変換中も、また接続前の調査中もEscで次の依頼を取り消せる。
  if(e.code==="Escape" && repeatSelected()) {
    e.preventDefault();
    if(!e.repeat) stop(e.shiftKey ? "強制停止" : "全体停止");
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
window.addEventListener("focus",syncEcho);
document.addEventListener("visibilitychange",()=>{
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
window.addEventListener("pagehide",closePage);
desktop.終了前?.(closePage);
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
    speakerTest.hidden=output?.USB識別子!=="1233:1719" || echoOn() || echoEnabled;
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
    speakerTest.disabled || readingLog || automatic() || echoOn() || echoEnabled || drive.active || changing ||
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
