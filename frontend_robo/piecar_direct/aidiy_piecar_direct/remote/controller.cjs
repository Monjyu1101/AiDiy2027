"use strict";
const {discover,keys,isId,Rejected}=require("../../../protocol/robo_protocol.cjs");
const {isDeepStrictEqual}=require("node:util");
const definitions=require("../../raspi/commands.json");

const directions=["前進","後退","左折","右折","左回転","右回転"];
const drive="走行部";
const stops=new Map([["停止",drive],["全体停止","車体"],["強制停止","車体"]]);
const timing={syncMs:150,timeoutMs:750,validMs:450};

function running(data, limit) {
  return keys(data,["action","state","remainingMs"]) && isId(data.action) && data.state==="running" &&
    isId(data.remainingMs) && data.remainingMs<=limit;
}

function validSample(data) {
  return keys(data,definitions.車体.状態を取得.returns.required) && ["停止",...directions].includes(data.方向) &&
    Number.isInteger(data.出力率) && data.出力率>=0 && data.出力率<=31 &&
    (data.距離===null || (Number.isFinite(data.距離) && data.距離>=0 && data.距離<=515)) &&
    (data.経過時間===null || (Number.isInteger(data.経過時間) && data.経過時間>=0 && data.経過時間<=250)) &&
    Array.isArray(data.ライン) && data.ライン.length===5 && data.ライン.every(x=>x===null || x===0 || x===1) &&
    typeof data.試用中==="boolean" && typeof data.強制停止中==="boolean" && typeof data.映像確認==="boolean" &&
    ["模擬","実車"].includes(data.モード) && typeof data.停止理由==="string" && [...data.停止理由].length<=40 &&
    typeof data.通知==="string" && [...data.通知].length<=20 &&
    Number.isInteger(data.出力上限) && data.出力上限>=1 && data.出力上限<=31;
}

// 呼び出し権限と通信番号は制御側に留める。モデルには一回分の操作だけを公開する。
function controller(rpc,{program,close,clock=()=>performance.now()}) {
  let active=true, timer, shown=0, lastReply=clock(), lastPing=clock(), lastSample=-Infinity;
  let token=0, tokenAt=0, generation=0, observation=0, sampledFrame=0, lastFrame=0;
  let action=null, sample, replySeq=0, rejection="", stopping=false, delayed=false, locked=false;
  let renewMs, listed=false, resetting=false, initDevices=[];
  const read=()=>rpc.request("executeCommand",{device:"車体",command:"状態を取得",params:{}});
  const fresh=()=> active && clock()-lastSample<timing.timeoutMs;
  const armed=()=>fresh() && sample?.映像確認 && !sample.試用中 && !sample.停止理由 &&
    !locked && !stopping && !resetting && token && clock()-tokenAt<timing.validMs;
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
      if(!listed) return;
      const data=await read();
      if(!active || before!==generation || sent<tokenAt) return;
      if(!validSample(data)) throw Error("Invalid sample");
      if(data.強制停止中) locked=true;
      if(program==="testing" && !data.試用中) program="updated";
      // 同期、映像番号、観測を一緒に確定する。新しい同期だけで古い観測の寿命を延ばさない。
      tokenAt=sent;
      token=value.sync;
      sampledFrame=frame;
      sample=data;
      lastSample=clock();
      if(action?.kind==="timed" && action.id && data.方向==="停止") action=null;
    } catch {
      if(active) close("通信確認または車体の応答が不正・停止");
    }
  }
  async function start() {
    const info=await discover(rpc,({profile,timing:advertised})=>{
      if(profile!=="PieCar Direct" || !isDeepStrictEqual(advertised,timing)) {
        throw Error("車体の通信条件が一致しません。");
      }
      lastPing=lastReply=clock();
      timer=setInterval(()=>{
        const now=clock();
        delayed=now-lastPing>=timing.timeoutMs;
        lastPing=now;
        if(delayed || now-lastReply>=timing.timeoutMs) return close("制御の応答なし・停止");
        void heartbeat();
      },timing.syncMs);
    },{includeInit:true});
    initDevices=Object.keys(info.devices).filter(name=>info.devices[name].init===true);
    // Only require the commands this controller actually uses. Extra devices are independent.
    const required={
      車体:["状態を取得","全体停止","強制停止"],
      車載カメラ:["映像仕様を取得"],
      走行部:[...directions,"走行を保持","停止"],
    };
    for(const [device,commands] of Object.entries(required)) {
      const item=info.devices[device];
      if(item?.language!=="ja" || !commands.every(c=>item.commands.includes(c))) {
        throw Error("機器と命令の構成が一致しません。");
      }
      await Promise.all(commands.map(async command=>{
        const spec=await rpc.request("describeCommand",{device,command});
        const expected=definitions[device][command];
        if(!isDeepStrictEqual(spec,expected)) throw Error("命令定義が一致しません。");
        if(device===drive && command==="走行を保持") renewMs=Math.floor(spec.autoStopMs/2);
      }));
    }
    listed=true;
    await heartbeat();
    if(!active) throw Error("通信確認に失敗しました。");
  }
  async function stop(command="停止") {
    if(!active || !stops.has(command)) return false;
    generation++;
    observation++;
    token=0;
    action=null;
    stopping=true;
    const epoch=generation;
    try {
      if(command==="強制停止") locked=true;
      const data=await rpc.request("executeCommand",{device:stops.get(command),command,params:{}},true);
      if(!keys(data,[])) throw Error("Unconfirmed stop");
      if(epoch===generation) {
        stopping=false;
        void heartbeat();
      }
      return true;
    } catch {
      if(active) close("停止を確認できないため切断しました");
      return false;
    }
  }
  async function initialize() {
    if(!active || locked || resetting || stopping || program==="testing" || sample?.試用中 || !initDevices.includes("車体")) return null;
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
  async function motion(kind, command, params, sync=token) {
    if(!armed() || action) return false;
    const run=action={kind};
    observation++;
    try {
      const data=await rpc.request("executeCommand",{device:drive,command,sync,params});
      if(action!==run) return false;
      const limit=kind==="timed" ? Math.ceil(params.走行秒数*1000) : definitions[drive][command].autoStopMs;
      if(!running(data,limit)) throw Error("Invalid action");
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
    if(!armed() || run?.kind!=="hold" || !run.id) return false;
    try {
      const data=await rpc.request("renewAction",{device:drive,action:run.id,sync:token});
      if(action!==run) return false;
      if(!running(data,definitions.走行部.走行を保持.autoStopMs) || data.action!==run.id) throw Error("Invalid renewal");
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
    if(keys(cmd,["操作"]) && stops.has(cmd.操作)) return stop(cmd.操作);
    if(keys(cmd,["操作"]) && cmd.操作==="継続") return renew();
    if(!keys(cmd,["操作","方向","出力率"]) || cmd.操作!=="開始" ||
        !directions.includes(cmd.方向) || !isId(cmd.出力率) || cmd.出力率>31) return false;
    if(action?.kind==="timed") return stop().then(()=>false);
    return motion("hold","走行を保持",{方向:cmd.方向,出力率:cmd.出力率});
  }

  // 接続したホストが一度の観測につき一つ発行する。生の通信や表示確認を渡さない。
  function observe() {
    const ticket=++observation, frame=sampledFrame, snapshot=fresh() ? structuredClone(sample) : null;
    const observedAt=lastSample, prior=token, issued=tokenAt;
    const ready=!!(armed() && !action && frame>lastFrame && snapshot.方向==="停止" &&
      snapshot.距離>0 && !snapshot.ライン.includes(null) && !snapshot.ライン.every(v=>v===1));
    const possible=ready ? (snapshot.距離<=2 ? ["後退"] : directions) : [];
    const {距離,経過時間,...state}=snapshot ?? {};
    return {
      観測:snapshot && {...state,映像番号:frame,前方距離:距離,前方測定後のミリ秒:経過時間,
        後方距離:null,後方測定:"センサー未搭載"},
      候補:[...possible,"停止"],
      async 実行(input) {
        if(keys(input,["命令"]) && input.命令==="停止") return stop();
        if(ticket!==observation) return false;
        observation++;
        if(!ready || clock()-observedAt>=timing.timeoutMs || clock()-issued>=timing.validMs ||
           !keys(input,["命令","走行秒数","速度倍率"])) return false;
        const {命令,走行秒数,速度倍率}=input;
        if(!possible.includes(命令) || !Number.isFinite(走行秒数) || 走行秒数<.1 || 走行秒数>1.95 ||
           !Number.isFinite(速度倍率) || 速度倍率<.1 || 速度倍率>1) return false;
        lastFrame=frame;
        return motion("timed",命令,{走行秒数,速度倍率},prior);
      },
    };
  }

  return {
    start,dispose,command,observe,initialize,
    get delayed(){return delayed || (lastPing && clock()-lastPing>=timing.timeoutMs);},
    acknowledge(id) {
      if(!active || resetting || !isId(id) || id<=shown) return;
      const first=!shown;
      shown=id;
      if(first) void heartbeat();
    },
    status:()=>({
      program,replySeq,rejection,renewMs,locked,initAvailable:initDevices.includes("車体"),telemetry:fresh()?sample:undefined,
      motion:fresh()?sample?.方向:undefined,blocked:sample?.停止理由,
      note:sample?.通知,limit:sample?.出力上限,
    }),
  };
}

module.exports={controller,directions};
