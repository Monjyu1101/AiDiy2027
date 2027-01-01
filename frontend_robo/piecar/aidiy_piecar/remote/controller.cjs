"use strict";
const {discover,keys,isId,Rejected}=require("../../../protocol/robo_protocol.cjs");
const modules=require("../../../protocol/robo_modules.cjs");
const {isDeepStrictEqual}=require("node:util");
const sonar=require("../../assets/piecar-sonar.js");
const logs=require("../../../protocol/robo_logs.js");
const definitions=require("../../raspi/commands.json");

const {directions,crawlPercent,needsCrawl,videoLimit}=require("./wheels.js");
const drive="操縦部", pilot="自律操縦";
const stops=new Map([["停止",drive],["全体停止","車体"],["強制停止","車体"]]);
const timing={syncMs:150,timeoutMs:750,validMs:450};

function eyePair(value) {
  if(typeof value!=="string" || value.length>4) return null;
  const pair=value.replace(/[\uFE0E\uFE0F]/gu,"").replace(/[○〇◯O]/gu,"⭕").replace(/[x×❌Ｘ]/gu,"X")
    .replace(/[-－]/gu,"ー").replaceAll("→","➡").replaceAll("←","⬅").replaceAll("↑","⬆").replaceAll("↓","⬇");
  return /^(?:通常|[⭕Xー➡⬅⬆⬇v^><]{2})$/u.test(pair) ? pair : null;
}

function running(data, limit) {
  return keys(data,["action","state","remainingMs"]) && isId(data.action) && data.state==="running" &&
    isId(data.remainingMs) && data.remainingMs<=limit;
}

function validSample(data) {
  return keys(data,definitions.車体.状態を取得.returns.required) && ["停止",...directions].includes(data.方向) &&
    [data.左輪出力率,data.右輪出力率].every(x=>Number.isFinite(x) && Math.abs(x)<=100) &&
    Number.isInteger(data.出力率) && data.出力率>=0 && data.出力率<=100 &&
    definitions.車体.状態を取得.returns.properties.オウム返し.enum.includes(data.オウム返し) &&
    (data.再生レベル===null || (data.オウム返し==="再生中" && Array.isArray(data.再生レベル) &&
      data.再生レベル.length===64 && data.再生レベル.every(x=>Number.isInteger(x) && x>=0 && x<=255))) &&
    typeof data.操縦連動==="boolean" && (!data.操縦連動 || data.角度変更中 || (data.角度!==null && data.角度!==0)) &&
    typeof data.近接==="boolean" && (!data.近接 || data.距離!==null) && typeof data.角度変更中==="boolean" && (data.角度===null ?
      (data.距離===null && data.経過時間===null || data.操縦連動 && data.角度変更中 && data.距離>0) :
      sonar.valid(data.角度) && !data.角度変更中) &&
    (data.距離===null || (Number.isFinite(data.距離) && data.距離>=0 && data.距離<=515)) &&
    (data.経過時間===null || (Number.isInteger(data.経過時間) && data.経過時間>=0 && data.経過時間<=1250)) &&
    Array.isArray(data.ライン) && data.ライン.length===5 && data.ライン.every(x=>x===null || x===0 || x===1) &&
    typeof data.試用中==="boolean" && typeof data.強制停止中==="boolean" && typeof data.映像確認==="boolean" &&
    ["模擬","実車"].includes(data.モード) && typeof data.停止理由==="string" && [...data.停止理由].length<=40 &&
    typeof data.通知==="string" && [...data.通知].length<=20 &&
    Number.isInteger(data.出力上限) && data.出力上限>=1 && data.出力上限<=100;
}

// 呼び出し権限と通信番号は制御側に留める。モデルには一回分の操作だけを公開する。
function controller(rpc,{program,close,clock=()=>performance.now(),onObservation}) {
  let active=true, timer, shown=0, lastReply=clock(), lastPing=clock(), lastSample=-Infinity;
  let token=0, tokenAt=0, generation=0, observation=0, sampledFrame=0, lastFrame=0;
  // 測距のたびに操縦用の観測を失効させても、転送済みの音声は最後まで再生する。
  let playbackGeneration=0;
  let shownAt;
  let action=null, sample, replySeq=0, rejection="", stopping=false, locked=false;
  let maxInterval=0, maxReplyInterval=0, timedOutAt;
  let renewMs, listed=false, sampling=null, resetting=false, initDevices=[];
  let updating=false, pointing=false, moduleDevices=[], pilotAvailable=false, speaker=false;
  const distances=[];
  let mediaDevices={},cameraSuspended=false;
  let wheels=true,wheelPending=false,lcd=false,eyes="通常",displayedEyes="通常",drawing=false,retryEyes=0;
  const read=()=>rpc.request("executeCommand",{device:"車体",command:"状態を取得",params:{}});
  const fresh=()=> active && clock()-lastSample<timing.timeoutMs;
  const videoSeen=()=>!cameraSuspended && (sample?.映像確認 || !!sampledFrame);
  const ready=()=>!pointing && fresh() && videoSeen() && !sample.試用中 && !sample.停止理由 &&
    !locked && !stopping && !resetting && !updating && token;
  const armed=()=>ready() && clock()-tokenAt<timing.validMs;
  function reject(reason) {
    rejection=reason;
    replySeq++;
    return false;
  }
  // PC が処理を再開したとき、タイマーより先に応答を処理しても期限を延長しない。
  function withinSyncDeadline(now) {
    if(!active || timedOutAt!==undefined) return false;
    if(now-lastPing<timing.timeoutMs && now-lastReply<timing.timeoutMs) return true;
    timedOutAt=now;
    close("制御の応答なし・停止",true);
    return false;
  }
  function acceptReply() {
    const now=clock();
    if(!withinSyncDeadline(now)) return false;
    maxReplyInterval=Math.max(maxReplyInterval,now-lastReply);
    lastReply=now;
    return true;
  }
  // 終了時に一度だけ記録する。定期処理の遅れと最後の同期応答からの経過は別に測る。
  function syncTiming() {
    const now=timedOutAt ?? clock(), gap=now-lastPing, age=now-lastReply;
    return {delayed:gap>=timing.timeoutMs,同期経過ms:Math.floor(gap),応答経過ms:Math.floor(age),
      最大同期間隔ms:Math.floor(Math.max(maxInterval,gap)),
      最大応答間隔ms:Math.floor(Math.max(maxReplyInterval,age)),ログ取得中:reading};
  }
  function dispose() {
    active=false;
    generation++;
    observation++;
    clearInterval(timer);
    rpc.close();
  }
  async function heartbeat() {
    if(resetting) return;
    const before=generation, sent=clock(), frame=shown, poll=listed;
    if(!withinSyncDeadline(sent)) return;
    try {
      const value=await rpc.request("heartbeat",frame ? {seen:{"車載カメラ":frame}} : {});
      if(!active || before!==generation || sent<tokenAt) return;
      if(!keys(value,["sync"]) || !isId(value.sync)) throw Error("Invalid sync");
      if(!acceptReply()) return;
      // 同期と表示確認は継続し、遅い状態取得の後ろに次の照会を積まない。
      // 停止・初期化後は古い応答を待たず、新しい世代で取得できる。
      if(!poll || pointing || sampling?.generation===before) return;
      const current=action?.id;
      const job=sampling={generation:before,result:read()};
      let data;
      try { data=await job.result; }
      finally { if(sampling===job) sampling=null; }
      if(!active || before!==generation || sent<tokenAt) return;
      if(!validSample(data)) throw Error("Invalid sample");
      if(data.強制停止中) locked=true;
      if(program==="testing" && !data.試用中) program="updated";
      // 同期、映像番号、観測を一緒に確定する。新しい同期だけで古い観測の寿命を延ばさない。
      tokenAt=sent;
      token=value.sync;
      sampledFrame=frame;
      if(sample?.角度!==data.角度 || data.角度変更中) distances.length=0;
      sample=data;
      if(!data.角度変更中) distances.push(data.距離);
      if(distances.length>30) distances.shift();
      lastSample=clock();
      if(current && action?.id===current && data.方向==="停止") action=null;
      onObservation?.();
      void drawEyes();
    } catch {
      if(active) close("通信確認または車体の応答が不正・停止");
    }
  }
  async function start() {
    const info=await discover(rpc,({profile,timing:advertised})=>{
      if(profile!=="PieCar Wi-Fi" || !isDeepStrictEqual(advertised,timing)) {
        throw Error("車体の通信条件が一致しません。");
      }
      lastPing=lastReply=clock();
      timer=setInterval(()=>{
        const now=clock(), gap=now-lastPing;
        if(!withinSyncDeadline(now)) return;
        maxInterval=Math.max(maxInterval,gap);
        lastPing=now;
        void heartbeat();
      },timing.syncMs);
    },{includeInit:true,includeModules:true,includeLifecycle:true});
    mediaDevices=info.devices;
    const slot=info.devices[pilot];
    pilotAvailable=!!(slot?.module && slot.start && slot.stop && slot.commands.includes("観測を更新"));
    initDevices=Object.keys(info.devices).filter(name=>info.devices[name].init===true);
    moduleDevices=Object.keys(info.devices).filter(name=>info.devices[name].module===true && Object.hasOwn(definitions,name));
    // Only require the commands this controller actually uses. Extra devices are independent.
    const required={
      車体:["状態を取得","全体停止","強制停止","タイヤを設定"],
      車載カメラ:["映像仕様を取得"],
      操縦部:["操縦","停止"],
      前方距離計:["角度を指定","停止","距離を取得"],
    };
    if(info.devices.車体?.commands.includes("リモコン設定を反映")) required.車体.push("リモコン設定を反映");
    if(!info.devices.前方距離計?.commands.includes("角度を指定"))
      throw Error("車体の測距サーボが未対応です。登録済み SD の差分更新を行ってください。");
    for(const [device,commands] of Object.entries(required)) {
      const item=info.devices[device];
      if(item?.language!=="ja" || !commands.every(c=>item.commands.includes(c))) {
        throw Error("機器と命令の構成が一致しません。");
      }
      await Promise.all(commands.map(async command=>{
        const spec=await rpc.request("describeCommand",{device,command});
        const expected=definitions[device][command];
        if(!isDeepStrictEqual(spec,expected)) throw Error("命令定義が一致しません。");
        if(device===drive && command==="操縦") renewMs=Math.floor(spec.autoStopMs/2);
      }));
    }
    const display=info.devices.液晶;
    if(display?.language==="ja" && display.commands.includes("表情を設定")) {
      const spec=await rpc.request("describeCommand",{device:"液晶",command:"表情を設定"});
      lcd=isDeepStrictEqual(spec,definitions.液晶.表情を設定);
    }
    // 音声も共通の一覧・定義・読み取りで照合する。録音機器がなくても操縦と映像は使える。
    const sound=await discoverSound(info.devices);
    speaker=!!sound?.speaker;
    listed=true;
    await heartbeat();
    if(!active) throw Error("通信確認に失敗しました。");
    return sound;
  }
  async function discoverSound(devices) {
    if(!devices.マイク && !devices.スピーカー) return null;
    try {
      for(const device of ["マイク","スピーカー"]) {
        if(!devices[device]) continue;
        const {language,commands}=devices[device];
        if(language!=="ja") return null;
        for(const [command,expected] of Object.entries(definitions[device])) {
          if(!commands.includes(command)) return null;
          const spec=await rpc.request("describeCommand",{device,command});
          if(!isDeepStrictEqual(spec,expected)) return null;
        }
        const value=await rpc.request("executeCommand",{device,command:"音声仕様を取得",params:{}});
        const {required,properties}=definitions[device].音声仕様を取得.returns;
        if(!keys(value,required) || !required.every(key=>{
          const rule=properties[key], item=value[key];
          return rule.enum ? rule.enum.includes(item) :
            Number.isInteger(item) && item>=rule.minimum && item<=rule.maximum;
        })) return null;
      }
      return {speaker:!!devices.スピーカー};
    } catch {return null;}
  }
  // 接続前の選択も通常の stop / start で適用する。メディアを開く前なら最初の1枚・1音も発生しない。
  async function media(device,enabled) {
    if(!active || !["マイク","車載カメラ"].includes(device) || typeof enabled!=="boolean" ||
      stopping || resetting || updating || (enabled && locked)) return false;
    const item=mediaDevices[device];
    if(!item) return device==="マイク";
    if(!item.start || !item.stop) return false;
    const epoch=++generation;
    playbackGeneration++;
    observation++;
    stopping=true;
    token=0;
    action=null;
    if(device==="車載カメラ") shown=sampledFrame=lastFrame=0;
    try {
      const params={device};
      if(enabled) {
        const value=await rpc.request("heartbeat");
        if(!active || epoch!==generation || !keys(value,["sync"]) || !isId(value.sync)) return false;
        params.sync=value.sync;
      }
      const data=await rpc.request(enabled ? "start" : "stop",params,!enabled);
      const confirmed=active && epoch===generation && data?.devices?.[device]?.result==="OK";
      if(confirmed && device==="車載カメラ") cameraSuspended=!enabled;
      return confirmed;
    } catch { return false; }
    finally {
      if(active && epoch===generation) {
        stopping=false;
        await heartbeat();
      }
    }
  }
  async function setRemote(params) {
    const device="車体",command="リモコン設定を反映";
    if(!active || locked || resetting || !mediaDevices[device]?.commands.includes(command)) return null;
    const {sync}=await rpc.request("heartbeat");
    if(!active || locked || resetting || !isId(sync)) return null;
    const result=await rpc.request("executeCommand",{device,command,params,sync});
    if(!active || !keys(result,definitions[device][command].returns.required)) return null;
    const {切替番号,画像認識,...actual}=result;
    if(!isDeepStrictEqual(actual,params) || !Number.isInteger(切替番号) || 切替番号<0 || 切替番号>0xffffffff ||
        画像認識!==(params.自律操縦 && params.音声解析==="オフ" && params.顔追従)) return null;
    return result;
  }
  async function setWheels(enabled) {
    if(!active || !listed || wheelPending || typeof enabled!=="boolean" || resetting || updating || locked) return false;
    wheelPending=true;
    try {
      // 操縦の観測・同期は使い回さない。映像を休止していても切り替えられる。
      const {sync}=await rpc.request("heartbeat");
      if(!active || !isId(sync) || locked || resetting || updating) return false;
      const data=await rpc.request("executeCommand",{device:"車体",command:"タイヤを設定",params:{有効:enabled},sync});
      if(!active || !keys(data,["有効"]) || data.有効!==enabled) return false;
      wheels=enabled;
      return true;
    } catch {return false;}
    finally {wheelPending=false;}
  }

  // 表情は最新の一組だけ保持する。低速な液晶応答を操縦や通信監視で待たない。
  function setEyes(value) {
    const pair=eyePair(value);
    if(!active || !lcd || !pair) return false;
    eyes=pair;
    return true;
  }
  async function drawEyes() {
    if(!lcd || drawing || eyes===displayedEyes || !active || !token || clock()<retryEyes ||
       stopping || locked || updating || resetting || sample?.試用中 || clock()-tokenAt>=timing.validMs) return;
    const pair=eyes,epoch=generation;
    drawing=true;
    try {
      const data=await rpc.request("executeCommand",{device:"液晶",command:"表情を設定",params:{表情:pair},sync:token});
      if(!keys(data,["表情"]) || data.表情!==pair) throw Error();
      displayedEyes=epoch===generation ? pair : null;
    } catch {
      displayedEyes=null;
      retryEyes=clock()+1000;
    } finally {drawing=false;}
  }
  async function setEcho(enabled) {
    if(!active || typeof enabled!=="boolean" || !speaker || locked || resetting) return false;
    const epoch=generation;
    for(let n=0;n<25 && active && generation===epoch && (stopping || updating);n++)
      await new Promise(resolve=>setTimeout(resolve,20));
    if(!active || generation!==epoch || locked || resetting || stopping || updating) return false;
    // 自律操縦の登録直後や解除直後は新しい同期を待つ。操縦や停止はここで待たせない。
    const synced=()=>token && fresh() && clock()-tokenAt<timing.validMs && !stopping;
    if(!synced()) {
      if(sampling?.generation!==epoch) await heartbeat();
      // 機器登録直後は先に発行済みの同期が読み取り中になることがある。
      if(sampling?.generation===epoch) await sampling.result;
    }
    if(epoch!==generation || !active || !synced() || sample.オウム返し==="未接続") return false;
    const data=await rpc.request("executeCommand",{device:"スピーカー",command:"オウム返しを設定",
      params:{有効:enabled},sync:token});
    return active && epoch===generation && keys(data,["有効"]) && data.有効===enabled;
  }
  async function requestPlayback(number,transfer,current=()=>true,listen=false) {
    // 認証済みの音声はカメラ休止中も使える。操縦判定の ready() は変更しない。
    const soundReady=()=>fresh() && (cameraSuspended || videoSeen()) && !sample.試用中 && !sample.停止理由 &&
      !locked && !stopping && !resetting && !updating && token;
    const soundArmed=()=>soundReady() && clock()-tokenAt<timing.validMs;
    if(!speaker || !soundReady() || !Number.isInteger(number) || number<1 || number>0xffffffff || !current()) return false;
    const epoch=generation;
    // 旋回後は距離計が自動で正面に戻る。その駆動音でマイクが休む間は、返答の開始だけを待つ。
    // WAV の受信期限は再生を要求してから。操縦・同期と再生開始後の音声は待たせない。
    if(listen && sample.操縦連動) {
      const deadline=clock()+3000;
      while(active && generation===epoch && current() && sample?.操縦連動 && clock()<deadline)
        await new Promise(resolve=>setTimeout(resolve,50));
      if(!active || generation!==epoch || !current() || !soundReady()) return false;
      if(!sample.操縦連動) await new Promise(resolve=>setTimeout(resolve,400));
      if(!active || generation!==epoch || !current() || !soundReady()) return false;
    }
    // 車体でオウム返し中でもAI処理は進め、WAVだけを再生完了まで待つ。
    // 早い合成結果でも発話終端より前の観測で判断しない。
    if(!["未接続","オフ"].includes(sample.オウム返し)) {
      if(sampling?.generation===epoch) await sampling.result;
      await heartbeat();
      const deadline=clock()+15000;
      while(active && generation===epoch && current() && clock()<deadline &&
            ["録音中","再生中"].includes(sample?.オウム返し)) {
        await new Promise(resolve=>setTimeout(resolve,80));
      }
      if(!current() || generation!==epoch || !soundReady() || clock()>=deadline) return false;
    }
    // 合成中に同期が失効したら、再生を指示する前に状態と映像を一度だけ再確認する。
    // すでに照会中ならその結果を待ち、中断された発話や停止前の返答は送らない。
    if(!soundArmed()) {
      if(sampling?.generation===epoch) await sampling.result;
      else await heartbeat();
      if(epoch!==generation || !current() || !soundArmed()) return false;
    }
    const device="スピーカー", limit=definitions[device].再生.autoStopMs;
    const playing=playbackGeneration;
    const data=await rpc.request("executeCommand",{device,command:"再生",params:{音声番号:number},sync:token});
    return awaitPlayback(data,limit,()=>playing===playbackGeneration && current(),transfer);
  }
  let testingSpeaker=false;
  async function testSpeaker() {
    const epoch=generation;
    const idle=()=>active && generation===epoch && speaker && !locked && !updating && !resetting &&
      !stopping && !pointing && !reading && !action && program!=="testing" && !sample?.試用中 &&
      sample?.方向==="停止" && !sample.角度変更中 && ["未接続","オフ"].includes(sample.オウム返し);
    if(testingSpeaker || !idle()) return false;
    testingSpeaker=true;
    try {
      if(sampling?.generation===epoch) await sampling.result;
      else await heartbeat();
      if(!idle() || !fresh() || !token || clock()-tokenAt>=timing.validMs) return false;
      const data=await rpc.request("executeCommand",{device:"スピーカー",command:"試験再生",
        params:{USB識別子:"1233:1719",再生音量:30},sync:token});
      return await awaitPlayback(data,definitions.スピーカー.試験再生.autoStopMs,()=>epoch===generation,()=>true);
    } catch { return false; }
    finally { testingSpeaker=false; }
  }
  async function awaitPlayback(data,limit,current,transfer) {
    if(!running(data,limit)) return false;
    const target={device:"スピーカー",action:data.action};
    // 動作番号の確定後、外部 WAV がある場合だけ転送する。照会は操縦の heartbeat と独立させる。
    try {
      if(active && current() && transfer()) {
        const deadline=clock()+limit;
        while(active && current() && clock()<deadline) {
          await new Promise(resolve=>setTimeout(resolve,250));
          if(!active || !current()) break;
          const state=await rpc.request("getActionStatus",target);
          if(state.action!==data.action) break;
          if(!running(state,limit)) {
            return state.state==="completed" && state.remainingMs===0 && keys(state.value,[]);
          }
        }
      }
    } catch { /* 転送・照会の失敗も、受理された動作だけを中断する。 */ }
    if(active) await rpc.request("cancelAction",target);
    return false;
  }
  async function stop(command="停止",pausePilot=false,keepPlayback=false) {
    if(!active || !stops.has(command)) return false;
    if(command!=="停止") {eyes="通常";displayedEyes=null;}
    generation++;
    if(!keepPlayback || command!=="停止") playbackGeneration++;
    observation++;
    token=0;
    action=null;
    stopping=true;
    const epoch=generation;
    try {
      if(command==="強制停止") locked=true;
      if(pausePilot) {
        const value=await rpc.request("stop",{device:pilot},true);
        if(value?.devices?.[pilot]?.result!=="OK") throw Error("Unconfirmed pilot stop");
      } else {
        const data=await rpc.request("executeCommand",{device:stops.get(command),command,params:{}},true);
        if(!keys(data,[])) throw Error("Unconfirmed stop");
      }
      if(epoch===generation) {
        stopping=false;
        if(pausePilot) await heartbeat();
        else void heartbeat();
      }
      return true;
    } catch {
      if(active) close("停止を確認できないため切断しました");
      return false;
    }
  }
  async function initialize() {
    if(!active || locked || resetting || updating || stopping || program==="testing" || sample?.試用中 || !initDevices.includes("車体")) return null;
    distances.length=0;
    resetting=true;
    shown=sampledFrame=0;
    lastSample=-Infinity;
    sample=undefined;
    let epoch;
    try {
      if(!await stop("全体停止")) return null;
      epoch=generation;
      if(!withinSyncDeadline(clock())) return null;
      const data=await rpc.request("heartbeat");
      if(!active || locked || generation!==epoch) return null;
      if(!keys(data,["sync"]) || !isId(data.sync)) throw Error("Invalid sync");
      if(!acceptReply()) return null;
      const result=await rpc.request("init",{device:"車体",sync:data.sync});
      if(!active || locked || generation!==epoch) return null;
      if(!keys(result,["devices"]) || !keys(result.devices,initDevices.filter(device=>device!=="車体"))) throw Error("Invalid init");
      const results=Object.entries(result.devices).map(([device,item])=>{
        if(!device || !keys(item,["result","message"]) || !["OK","NG"].includes(item.result) || typeof item.message!=="string") throw Error("Invalid init device");
        return {device,...item};
      });
      if(!results.length) throw Error("Empty init");
      if(results.some(item=>item.result==="NG")) locked=true;
      return results;
    } catch(error) {
      if(!active || (epoch!==undefined && generation!==epoch)) return null;
      if(error instanceof Rejected) {
        locked=true;
        return [{device:"車体",result:"NG",message:error.message}];
      }
      if(active) close("初期化を確認できないため切断しました");
      return null;
    } finally {
      resetting=false;
      if(active) void heartbeat();
    }
  }
  let reading=false;
  async function getLogs() {
    const epoch=generation;
    if(reading) throw Error("ログの取得中です。");
    reading=true;
    try {
      return await logs.collect(page=>{
        if(!active || epoch!==generation || resetting || updating || action || pointing || stopping ||
            sample?.角度変更中 || program==="testing") throw Error("操縦や更新の停止後に取得してください。");
        return rpc.request("getLogs",{page});
      });
    } finally { reading=false; }
  }
  async function moduleStatus(device) {
    if(!active || !moduleDevices.includes(device)) throw Error("更新できない機器です。");
    return modules.getModuleStatus(rpc,device);
  }
  async function changeModule(device,operation,prepare,expected,pilotCheck) {
    const supported=pilotCheck ? pilotAvailable && device===pilot : moduleDevices.includes(device);
    if(!active || reading || updating || pointing || sample?.角度変更中 || action || stopping || resetting || !supported) throw Error("機器を更新できません。");
    const epoch=++generation;
    observation++;
    updating=true;
    playbackGeneration++;
    token=0;
    function check() {
      if((pilotCheck && !pilotCheck()) || !fresh() || generation!==epoch || locked || stopping || resetting || action || program==="testing" ||
          sample?.試用中 || !sample?.映像確認 || sample.方向!=="停止") throw Error("更新を中止しました。停止と映像を確認してください。");
    }
    async function sync() {
      if(!withinSyncDeadline(clock())) throw Error("同期できません。");
      const data=await rpc.request("heartbeat",shown ? {seen:{"車載カメラ":shown}} : {});
      if(epoch!==generation || !keys(data,["sync"]) || !isId(data.sync) || !acceptReply())
        throw Error("同期できません。");
      return data.sync;
    }
    try {
      check();
      const done=await operation(rpc,device,{prepare,expected,sync,check});
      if(device==="前方距離計" || device==="車体") distances.length=0;
      return done;
    } finally {
      updating=false;
      if(generation===epoch) generation++;
      token=0;
      lastSample=-Infinity;
      if(active) void heartbeat();
    }
  }
  async function removePilot(prepare) {
    if(!active || !pilotAvailable || locked) return false;
    const current=await modules.getModuleStatus(rpc,pilot);
    if(!current.version) return true;
    const result=await changeModule(pilot,modules.removeModule,prepare,current,()=>true);
    return result.state==="removed";
  }
  async function pilotObservation(frame,sign,power) {
    if(!pilotAvailable || !armed() || !sampledFrame || frame!==sampledFrame || frame!==shown) return null;
    const epoch=generation;
    const value=await rpc.request("executeCommand",{device:pilot,command:"観測を更新",sync:token,
      params:{映像番号:frame,指差し:sign,推力上限:power}});
    if(epoch!==generation || !active) return null;
    if(!keys(value,["稼働","表示"]) || typeof value.稼働!=="boolean" || typeof value.表示!=="string" ||
       !value.表示 || [...value.表示].length>32) throw Error("操縦応答が不正です。");
    return value;
  }
  // 未取得時でも向きを変えられる。送信中の古い観測を操縦判断に流用しない。
  function canPoint() {
    return armed() && !action && sample.方向==="停止" && !sample.角度変更中;
  }
  async function point(input,sync) {
    if(!canPoint() || !keys(input,["命令","角度"]) || input.命令!=="角度を指定" ||
       !sonar.valid(input.角度) || (sample.角度===null && input.角度!==0)) return false;
    const epoch=++generation;
    pointing=true;
    observation++;
    lastSample=-Infinity;
    distances.length=0;
    token=0;
    try {
      const data=await rpc.request("executeCommand",{device:"前方距離計",command:input.命令,params:{角度:input.角度},sync});
      if(!active || epoch!==generation) return false;
      if(!running(data,definitions.前方距離計.角度を指定.autoStopMs)) throw Error("Invalid sonar action");
      rejection="";
      return true;
    } catch(error) {
      if(active && epoch===generation) {
        if(error instanceof Rejected) return reject(error.message);
        close("角度指令を確認できないため切断しました");
      }
      return false;
    } finally {
      pointing=false;
      if(epoch===generation) generation++;
      if(active) void heartbeat();
    }
  }

  // ボタンと AI の共通入口。差は発行側の観測期限と更新権限だけで、車体に操作元を渡さない。
  async function motion(input, sync, oneShot, signal) {
    if(signal?.aborted) return false;
    if(!armed() || !keys(input,["命令","左輪推力","右輪推力","操縦秒数"]) || input.命令!=="操縦") return false;
    const {左輪推力,右輪推力,操縦秒数}=input;
    if(![左輪推力,右輪推力].every(x=>Number.isFinite(x) && Math.abs(x)<=1) || !(左輪推力 || 右輪推力) ||
       !Number.isFinite(操縦秒数) || 操縦秒数<.1 || 操縦秒数>1.95) return false;
    if(action) {
      if(action.oneShot && !oneShot) await stop();
      return false;
    }
    if(!sonar.canDrive(sample)) return false;
    const params={左輪推力,右輪推力,操縦秒数};
    const age=shown ? clock()-shownAt : 0;
    const crawl=sample.操縦連動 || needsCrawl(sample) || !sample.映像確認;
    const limit=(crawl ? crawlPercent : videoLimit(age))/100;
    const peak=Math.max(Math.abs(左輪推力),Math.abs(右輪推力));
    if(peak>limit) {
      params.左輪推力=左輪推力/peak*limit;
      params.右輪推力=右輪推力/peak*limit;
    }
    const run=action={oneShot,limit:Math.ceil(操縦秒数*1000)};
    // 次の操縦指令が来たら、前の一手が駆動中でも期限を待たない。
    // 遅れて取り消された古い指令から、新たな操作を停止することも防ぐ。
    if(signal) signal.addEventListener("abort",()=>{
      if(action===run && ["指令変更","音声指令","チェック解除"].includes(signal.reason))
        void stop("停止",false,signal.reason!=="チェック解除");
    },{once:true});
    observation++;
    try {
      const data=await rpc.request("executeCommand",{device:drive,command:"操縦",sync,params});
      if(action!==run) return false;
      if(!running(data,run.limit)) throw Error("Invalid action");
      run.id=data.action;
      rejection="";
      // 定期観測より短い操作も、入力元に関係なく受理直後の状態を確認する。
      if(run.limit<=timing.syncMs) void heartbeat();
      return true;
    } catch(e) {
      if(action===run) {
        action=null;
        if(e instanceof Rejected) return reject(e.message);
        close("操縦を確認できないため切断しました");
      }
      return false;
    }
  }
  async function renew() {
    const run=action;
    if(!armed() || !run?.id || run.oneShot) return false;
    try {
      const data=await rpc.request("renewAction",{device:drive,action:run.id,sync:token});
      if(action!==run) return false;
      if(!running(data,run.limit) || data.action!==run.id) throw Error("Invalid renewal");
      return true;
    } catch(e) {
      if(action===run) {
        if(e instanceof Rejected) reject(e.message);
        await stop();
      }
      return false;
    }
  }

  function command(cmd,{keepPlayback=false}={}) {
    if(keys(cmd,["命令"]) && stops.has(cmd.命令)) return stop(cmd.命令,false,keepPlayback);
    if(keys(cmd,["method"]) && cmd.method==="renewAction") return renew();
    if(cmd?.命令==="角度を指定") return point(cmd,token);
    return motion(cmd,token,false);
  }

  // 接続したホストが一度の観測につき一つ発行する。生の通信や表示確認を渡さない。
  function observe({指示=false,signal}={}) {
    const ticket=++observation, frame=sampledFrame, snapshot=fresh() ? structuredClone(sample) : null;
    const observedAt=lastSample, prior=token, issued=tokenAt;
    const mayPoint=!!(canPoint() && (frame>lastFrame || 指示 && frame>0));
    const ready=!!(mayPoint && snapshot && sonar.canDrive(snapshot));
    const {距離,経過時間,...state}=snapshot ?? {};
    return {
      観測:snapshot && {...state,映像番号:frame,センサ距離:距離,前方距離:snapshot.角度===0 ? 距離 : null,
        前方測定後のミリ秒:snapshot.角度===0 ? 経過時間 : null,
        後方距離:null,後方測定:"センサー未搭載"},
      候補:[...(ready ? ["操縦"] : []),...(mayPoint ? ["角度を指定"] : []),"停止"],
      async 実行(input) {
        if(keys(input,["命令"]) && input.命令==="停止") return stop();
        if(ticket!==observation) return false;
        observation++;
        if(clock()-observedAt>=timing.timeoutMs || clock()-issued>=timing.validMs) return false;
        const pointing=input?.命令==="角度を指定";
        if(pointing ? !mayPoint : !ready) return false;
        const accepted=await (pointing ? point(input,prior) : motion(input,prior,true,signal));
        if(accepted) lastFrame=frame;
        return accepted;
      },
    };
  }

  return {
    start,dispose,command,observe,initialize,moduleStatus,getLogs,requestPlayback,testSpeaker,setEcho,setWheels,setRemote,setEyes,media,
    installPilot:(prepare,valid)=>changeModule(pilot,modules.updateModule,prepare,null,valid),
    pausePilot:()=>stop("全体停止",true),removePilot,pilotObservation,
    updateModule:(device,prepare)=>changeModule(device,modules.updateModule,prepare),
    removeModule:(device,expected,prepare)=>changeModule(device,modules.removeModule,prepare,expected),
    syncTiming,
    // 同期の送信時刻を基準にする。停止前に要求した観測が遅れて届いても採用しない。
    // 直前の同期で停止に見えても、送信済みの操縦に対する停止確認がまだなら次を出さない。
    pendingMotion:()=>!!action || stopping,
    measuredAfter:at=>fresh() && Number.isFinite(sample?.経過時間) && tokenAt-sample.経過時間>at,
    acknowledge(id,at=clock()) {
      if(!active || resetting || !isId(id) || id<=shown) return;
      const first=!shown;
      shown=id;
      shownAt=at;
      if(first) void heartbeat();
    },
    status:()=>({
      pilotAvailable,sampledFrame,wheels,lcd,
      program,replySeq,rejection,renewMs,locked,pointing,resetting,initAvailable:initDevices.includes("車体"),telemetry:fresh()?sample:undefined,
      moduleDevices:[...moduleDevices],updating,distances:fresh() ? [...distances] : [],
      motion:fresh()?sample?.方向:undefined,blocked:sample?.停止理由,
      note:sample?.通知,limit:sample?.出力上限,
    }),
  };
}

module.exports={controller,directions,eyePair};
