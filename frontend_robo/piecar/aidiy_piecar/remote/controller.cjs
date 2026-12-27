"use strict";
const {discover,keys,isId,Rejected}=require("../../../protocol/robo_protocol.cjs");
const modules=require("../../../protocol/robo_modules.cjs");
const {isDeepStrictEqual}=require("node:util");
const sonar=require("../../assets/piecar-sonar.js");
const logs=require("../../../protocol/robo_logs.js");
const definitions=require("../../raspi/commands.json");

const {directions}=require("./wheels.js");
const drive="走行部", pilot="自動操縦";
const stops=new Map([["停止",drive],["全体停止","車体"],["強制停止","車体"]]);
const timing={syncMs:150,timeoutMs:750,validMs:450};

function running(data, limit) {
  return keys(data,["action","state","remainingMs"]) && isId(data.action) && data.state==="running" &&
    isId(data.remainingMs) && data.remainingMs<=limit;
}

function validSample(data) {
  return keys(data,definitions.車体.状態を取得.returns.required) && ["停止",...directions].includes(data.方向) &&
    [data.左輪出力率,data.右輪出力率].every(x=>Number.isFinite(x) && Math.abs(x)<=100) &&
    Number.isInteger(data.出力率) && data.出力率>=0 && data.出力率<=100 &&
    typeof data.近接==="boolean" && (!data.近接 || data.距離!==null) && typeof data.角度変更中==="boolean" && (data.角度===null ?
      data.距離===null && data.経過時間===null : sonar.valid(data.角度) && !data.角度変更中) &&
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
  let action=null, sample, replySeq=0, rejection="", stopping=false, delayed=false, locked=false;
  let renewMs, listed=false, resetting=false, initDevices=[];
  let updating=false, pointing=false, moduleDevices=[], pilotAvailable=false;
  const distances=[];
  const read=()=>rpc.request("executeCommand",{device:"車体",command:"状態を取得",params:{}});
  const fresh=()=> active && clock()-lastSample<timing.timeoutMs;
  const armed=()=>!pointing && fresh() && sample?.映像確認 && !sample.試用中 && !sample.停止理由 &&
    !locked && !stopping && !resetting && !updating && token && clock()-tokenAt<timing.validMs;
  function reject(reason) {
    rejection=reason;
    replySeq++;
    return false;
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
    const before=generation, sent=clock(), frame=shown;
    try {
      const value=await rpc.request("heartbeat",frame ? {seen:{"車載カメラ":frame}} : {});
      if(!active || before!==generation || sent<tokenAt) return;
      if(!keys(value,["sync"]) || !isId(value.sync)) throw Error("Invalid sync");
      lastReply=clock();
      if(!listed || pointing) return;
      const current=action?.id;
      const data=await read();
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
        const now=clock();
        delayed=now-lastPing>=timing.timeoutMs;
        lastPing=now;
        if(delayed || now-lastReply>=timing.timeoutMs) return close("制御の応答なし・停止",true);
        void heartbeat();
      },timing.syncMs);
    },{includeInit:true,includeModules:true,includeLifecycle:true});
    const slot=info.devices[pilot];
    pilotAvailable=!!(slot?.module && slot.start && slot.stop && slot.commands.includes("観測を更新"));
    initDevices=Object.keys(info.devices).filter(name=>info.devices[name].init===true);
    moduleDevices=Object.keys(info.devices).filter(name=>info.devices[name].module===true && Object.hasOwn(definitions,name));
    // Only require the commands this controller actually uses. Extra devices are independent.
    const required={
      車体:["状態を取得","全体停止","強制停止"],
      車載カメラ:["映像仕様を取得"],
      走行部:["走行","停止"],
      前方距離計:["角度を指定","停止","距離を取得"],
    };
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
        if(device===drive && command==="走行") renewMs=Math.floor(spec.autoStopMs/2);
      }));
    }
    listed=true;
    await heartbeat();
    if(!active) throw Error("通信確認に失敗しました。");
  }
  async function stop(command="停止",pausePilot=false) {
    if(!active || !stops.has(command)) return false;
    generation++;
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
      const data=await rpc.request("heartbeat");
      if(!active || locked || generation!==epoch) return null;
      if(!keys(data,["sync"]) || !isId(data.sync)) throw Error("Invalid sync");
      lastReply=clock();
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
            sample?.角度変更中 || program==="testing") throw Error("走行や更新の停止後に取得してください。");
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
    token=0;
    function check() {
      if((pilotCheck && !pilotCheck()) || !fresh() || generation!==epoch || locked || stopping || resetting || action || program==="testing" ||
          sample?.試用中 || !sample?.映像確認 || sample.方向!=="停止") throw Error("更新を中止しました。停止と映像を確認してください。");
    }
    async function sync() {
      const data=await rpc.request("heartbeat",shown ? {seen:{"車載カメラ":shown}} : {});
      if(!keys(data,["sync"]) || !isId(data.sync)) throw Error("同期できません。");
      lastReply=clock();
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
  // 未取得時でも向きを変えられる。送信中の古い観測を走行判断に流用しない。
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
  async function motion(input, sync, oneShot) {
    if(!armed() || !keys(input,["命令","左輪推力","右輪推力","走行秒数"]) || input.命令!=="走行") return false;
    const {左輪推力,右輪推力,走行秒数}=input;
    if(![左輪推力,右輪推力].every(x=>Number.isFinite(x) && Math.abs(x)<=1) || !(左輪推力 || 右輪推力) ||
       !Number.isFinite(走行秒数) || 走行秒数<.1 || 走行秒数>1.95) return false;
    if(action) {
      if(action.oneShot && !oneShot) await stop();
      return false;
    }
    if(sample.角度!==0 || sample.ライン.includes(null) ||
       ((sample.近接 || (sample.距離>0 && sample.距離<=2)) && Math.max(左輪推力,右輪推力)>0)) return false;
    const params={左輪推力,右輪推力,走行秒数};
    if(sample.距離===null || sample.ライン.includes(1)) {
      const peak=Math.max(Math.abs(左輪推力),Math.abs(右輪推力));
      if(peak>.2) {
        params.左輪推力=左輪推力/peak*.2;
        params.右輪推力=右輪推力/peak*.2;
      }
    }
    const run=action={oneShot,limit:Math.ceil(走行秒数*1000)};
    observation++;
    try {
      const data=await rpc.request("executeCommand",{device:drive,command:"走行",sync,params});
      if(action!==run) return false;
      if(!running(data,run.limit)) throw Error("Invalid action");
      run.id=data.action;
      rejection="";
      return true;
    } catch(e) {
      if(action===run) {
        action=null;
        if(e instanceof Rejected) return reject(e.message);
        close("走行を確認できないため切断しました");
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

  function command(cmd) {
    if(keys(cmd,["命令"]) && stops.has(cmd.命令)) return stop(cmd.命令);
    if(keys(cmd,["method"]) && cmd.method==="renewAction") return renew();
    if(cmd?.命令==="角度を指定") return point(cmd,token);
    return motion(cmd,token,false);
  }

  // 接続したホストが一度の観測につき一つ発行する。生の通信や表示確認を渡さない。
  function observe() {
    const ticket=++observation, frame=sampledFrame, snapshot=fresh() ? structuredClone(sample) : null;
    const observedAt=lastSample, prior=token, issued=tokenAt;
    const mayPoint=!!(canPoint() && frame>lastFrame);
    const ready=!!(mayPoint && snapshot.角度===0 && !snapshot.ライン.includes(null));
    const reverseOnly=ready && (snapshot.近接 || (snapshot.距離>0 && snapshot.距離<=2));
    const {距離,経過時間,...state}=snapshot ?? {};
    return {
      観測:snapshot && {...state,映像番号:frame,センサ距離:距離,前方距離:snapshot.角度===0 ? 距離 : null,
        前方測定後のミリ秒:snapshot.角度===0 ? 経過時間 : null,
        後方距離:null,後方測定:"センサー未搭載"},
      候補:[...(ready ? ["走行"] : []),...(mayPoint ? ["角度を指定"] : []),"停止"],
      後退のみ:reverseOnly,
      async 実行(input) {
        if(keys(input,["命令"]) && input.命令==="停止") return stop();
        if(ticket!==observation) return false;
        observation++;
        if(clock()-observedAt>=timing.timeoutMs || clock()-issued>=timing.validMs) return false;
        const pointing=input?.命令==="角度を指定";
        if(pointing ? !mayPoint : !ready || (reverseOnly && (input?.左輪推力>0 || input?.右輪推力>0))) return false;
        const accepted=await (pointing ? point(input,prior) : motion(input,prior,true));
        if(accepted) lastFrame=frame;
        return accepted;
      },
    };
  }

  return {
    start,dispose,command,observe,initialize,moduleStatus,getLogs,
    installPilot:(prepare,valid)=>changeModule(pilot,modules.updateModule,prepare,null,valid),
    pausePilot:()=>stop("全体停止",true),removePilot,pilotObservation,
    updateModule:(device,prepare)=>changeModule(device,modules.updateModule,prepare),
    removeModule:(device,expected,prepare)=>changeModule(device,modules.removeModule,prepare,expected),
    get delayed(){return delayed || (lastPing && clock()-lastPing>=timing.timeoutMs);},
    acknowledge(id) {
      if(!active || resetting || !isId(id) || id<=shown) return;
      const first=!shown;
      shown=id;
      if(first) void heartbeat();
    },
    status:()=>({
      pilotAvailable,sampledFrame,
      program,replySeq,rejection,renewMs,locked,pointing,resetting,initAvailable:initDevices.includes("車体"),telemetry:fresh()?sample:undefined,
      moduleDevices:[...moduleDevices],updating,distances:fresh() ? [...distances] : [],
      motion:fresh()?sample?.方向:undefined,blocked:sample?.停止理由,
      note:sample?.通知,limit:sample?.出力上限,
    }),
  };
}

module.exports={controller,directions};
