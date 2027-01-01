"use strict";

const {setTimeout:delay}=require("node:timers/promises");
const sonar=require("../../assets/piecar-sonar.js");

// 一度に左右30度を5度刻みで測ると13点。細かい刻みでも最大19点とし、端数の角度は作らない。
function scanAngles(plan) {
  const {開始角度:start,終了角度:end,刻み幅:step}=plan ?? {};
  if(!sonar.valid(start) || !sonar.valid(end) || !Number.isInteger(step) || step<1 || step>2*sonar.limit) return null;
  const span=Math.abs(end-start);
  if(span%step || span/step>18) return null;
  return Array.from({length:span/step+1},(_,i)=>start+Math.sign(end-start)*step*i);
}

function stopped(state) {
  const t=state?.telemetry;
  return t && !state.locked && !state.blocked && !state.resetting && !state.updating && !state.pointing &&
    state.motion==="停止" && t.方向==="停止" && t.左輪出力率===0 && t.右輪出力率===0 &&
    !t.操縦連動 && !t.停止理由 && !t.強制停止中 && !t.試用中;
}

// サーボに位置の読み取り機能はない。車体側の移動完了後に確定した指令角と、新しい距離を対で返す。
function reading(t) {
  const fresh=Number.isFinite(t?.距離) && t.距離>=0 && t.距離<=515 &&
    Number.isFinite(t.経過時間) && t.経過時間>=0 && t.経過時間<=500;
  return {角度:t.角度,距離:fresh ? Math.round(t.距離*10)/10 : null};
}

async function scanSonar({control,plan,active,clock=()=>performance.now(),wait=delay}) {
  const angles=scanAngles(plan);
  if(!angles || !active()) return null;
  const initial=control.status();
  if(!stopped(initial) || !initial.telemetry.映像確認 || initial.telemetry.角度!==0 || initial.telemetry.角度変更中) return null;
  const results=[];
  // 角度指定の受理は移動完了ではない。既存の同期で更新された観測だけを使う。
  async function measure(angle) {
    if(!active()) return null;
    const before=control.status();
    if(!stopped(before) || !before.telemetry.映像確認 || before.telemetry.角度変更中) return null;
    const sent=clock();
    if(before.telemetry.角度!==angle &&
        !await control.observe({指示:true}).実行({命令:"角度を指定",角度:angle})) return null;
    while(active() && clock()-sent<1800) {
      const state=control.status();
      if(state.locked || state.blocked || state.updating || state.resetting || state.rejection) return null;
      // 指令直後は古い観測が破棄され、次の同期まで telemetry は未取得になる。
      if(state.telemetry) {
        if(!stopped(state)) return null;
        const t=state.telemetry;
        // 表示確認が一時的に遅れても、停車中は同じ点の期限内で待つ。
        // 映像の復帰前には距離を採用せず、次の角度も指令しない。
        if(t.映像確認 && !t.角度変更中 && t.角度===angle) {
          const value=reading(t);
          if(value.距離!==null && control.measuredAfter(sent)) return value;
          if(clock()-sent>=1100) return {角度:angle,距離:null};
        }
      }
      await wait(35);
    }
    return null;
  }
  for(const angle of angles) {
    const point=await measure(angle);
    if(!point) return null;
    results.push(point);
  }
  // 測距と走行は一手にまとめない。次の判断のため正面も取り直す。中断後は復帰動作も出さない。
  const front=angles.at(-1)===0 ? results.at(-1) : await measure(0);
  return front && active() ? {...front,測定:results} : null;
}

// 指令の交代時だけ、現在のサーボ動作の完了後に正面へ戻す。手動停止・切断時に追加動作はしない。
async function centerSonar({control,active,clock=()=>performance.now(),wait=delay}) {
  const start=clock();
  let sent=false;
  for(let i=0;i<70 && active() && clock()-start<2400;i++) {
    const state=control.status();
    if(state.locked || state.blocked || state.updating || state.resetting || state.rejection) return false;
    if(!state.pointing && state.telemetry) {
      if(!stopped(state)) return false;
      const t=state.telemetry;
      if(t.映像確認 && !t.角度変更中) {
        if(t.角度===0) return true;
        if(!sent) {
          if(!await control.observe({指示:true}).実行({命令:"角度を指定",角度:0})) return false;
          sent=true;
        }
      }
    }
    await wait(35);
  }
  return false;
}

module.exports={scanAngles,scanSonar,centerSonar,reading};
