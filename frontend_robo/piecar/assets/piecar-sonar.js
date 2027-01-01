"use strict";

// 指令を受けた車体が返した角度だけを表示する。送信時の先読みや長押しの再送はしない。
const PieCarSonar = (() => {
  const limit=30, step=10;
  const buttons=[["sonar-left",-1],["sonar-home",0],["sonar-right",1]];
  const valid = angle => Number.isInteger(angle) && Math.abs(angle)<=limit;
  function canDrive(state) {
    return !state || state.操縦連動===true || (state.角度===0 && !state.角度変更中);
  }
  function followHint(driving) {
    return driving ? "センサーが操縦方向に連動中" : "センサーは停止の2秒後に正面へ戻ります";
  }
  function render(doc,angle,moving,enabled) {
    const label=doc.getElementById("sonar-angle");
    if(!label) return;
    label.textContent=moving ? "移動中" : !valid(angle) ? "—" :
      (angle===0 ? "±" : angle<0 ? "−" : "+")+Math.abs(angle)+"°";
    for(const [id,dir] of buttons) {
      const b=doc.getElementById(id);
      b.disabled=!enabled || moving || (dir!==0 && (!valid(angle) || dir*angle>=limit));
    }
  }
  function bind(doc,current,send) {
    for(const [id,dir] of buttons) {
      const b=doc.getElementById(id);
      b?.addEventListener("click",event=>{
        if(!event.isTrusted || b.disabled || doc.hidden || doc.hasFocus?.()===false ||
           doc.querySelector?.("main")?.inert) return;
        const state=current();
        if(!state || state.角度変更中 || (dir!==0 && !valid(state.角度))) return;
        const 角度=dir===0 ? 0 : Math.max(-limit,Math.min(limit,state.角度+dir*step));
        if(dir===0 || 角度!==state.角度) send({命令:"角度を指定",角度});
      });
      b?.addEventListener("keydown",e=>{
        if(e.repeat && ["Space","Enter"].includes(e.code)) e.preventDefault();
      });
    }
  }
  return {limit,valid,render,bind,canDrive,followHint};
})();
if(typeof module!=="undefined") module.exports=PieCarSonar;
