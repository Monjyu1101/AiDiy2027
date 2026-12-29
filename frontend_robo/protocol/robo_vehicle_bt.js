"use strict";

// 両機種で共有するリモコンの操作設定と BT V4 の送受信。Wi-Fi の機器命令は各アダプターで組み立てる。
const RoboVehicleBT=(()=>{
  const localTime=typeof module==="undefined" ? roboLocalTime : require("./robo_time.js").roboLocalTime;
  const capabilities=["C3","C4","C5","C6"];
  const labels={F:"前進",B:"後退",L:"左折",R:"右折",SL:"左回転",SR:"右回転"};
  const keys={ArrowUp:"F",ArrowDown:"B",ArrowLeft:"L",ArrowRight:"R",
    KeyW:"F",KeyS:"B",KeyA:"L",KeyD:"R",KeyQ:"SL",KeyE:"SR"};
  const crawlDistanceCm=20, stopDistanceCm=2;
  const stopLabel="前方 "+stopDistanceCm+" cm 以内・後退以外を停止";
  function btPower(power) {
    if(!Number.isInteger(power) || power<1 || power>100) throw Error("走行出力率が不正です");
    return String(power).padStart(2,"0");
  }
  // 前進の引数は必ず右輪、左輪の順。直進も両方指定する。
  function btForward(right,left,step=false) {
    return (step ? "STEP," : "")+"F,"+btPower(right)+","+btPower(left)+"#";
  }
  const percent="(?:0[1-9]|[1-9][0-9]|100)";
  const motion=new RegExp("^(?:STEP,)?(?:F,"+percent+"|[BLR]|S[LR]),"+percent+"#$");
  function btMotion(command) {
    return command==="KEEP#" || (typeof command==="string" && motion.test(command));
  }
  // 車体の休止時間は停止から 150 ms。停止の書き込み完了から少し余裕を取る。
  // 指令を蓄積せず、押下が続いている間だけリモコンが空きを再確認する。
  function driveGate(now=()=>performance.now()) {
    let moving=false, readyAt=0;
    return {
      resting:()=>now()<readyAt,
      written(command) {
        if (command==="STOP#" || command==="END#") {
          if (moving) readyAt=now()+160;
          moving=false;
        } else if (command!=="KEEP#" && btMotion(command)) moving=true;
      }
    };
  }
  function hello(date) {
    const {unixMs,offsetMinutes}=localTime(date);
    return "?"+String(unixMs).padStart(13,"0")+(offsetMinutes<0?"-":"+")+
      String(Math.abs(offsetMinutes)).padStart(3,"0")+"#";
  }
  // S,距離cm,ライン,角度[,基板温度]#。未測定は -、センサーのない角度欄は ---。
  function sample(frame,points) {
    if(typeof frame!=="string" || frame.length>20) return null;
    const m=/^S,(--|\d{1,3}\.\d{2}),([01-]{2}|[01-]{5}),(---|[+-]\d{2}|\*{3}|\?{3}|[LR]\d{2}|~{3})(!?)(?:,(-?\d{1,3}))?#$/.exec(frame);
    if(!m || m[2].length!==points) return null;
    const [,distance,lines,field,alert,temp]=m;
    if(distance!=="--" && !(+distance>0 && +distance<=(points===2 ? 500 : 515))) return null;
    if(alert && distance==="--") return null;
    if(temp!==undefined && (+temp < -40 || +temp>125)) return null;
    const data={type:"sample",distance,lines};
    if(field!=="---") {
      // PieCar の走行連動は L45 / R45、移動中は ~~~。手動指定の角度と区別する。
      const linked=/^[LR~]/.test(field);
      if(linked && points!==5) return null;
      const 角度=/^[LR]/.test(field) ? Number(field.slice(1))*(field[0]==="L" ? -1 : 1) :
        /^[+-]/.test(field) ? Number(field) : null;
      if(linked && 角度===0) return null;
      if(角度===null ? distance!=="--" : Math.abs(角度)>45) return null;
      data.sonar={角度,角度変更中:field==="***" || field==="~~~",近接:!!alert};
      if(linked) data.sonar.走行連動=true;
    } else if(alert) return null;
    if(temp!==undefined) data.temperature=Number(temp);
    return data;
  }
  // 画面の 0 番は微速。走行指令には速度 5 を使い、停止の 0 と区別する。
  const crawlPercent=5, crawlLabel="微速・指令上限 "+crawlPercent+"％";
  function buttonPower(direction,powers,forwardSpeed,slow=false) {
    if(forwardSpeed===0) return crawlPercent;
    const power=Number(powers[direction==="前進" ? forwardSpeed-1 : 0]);
    return slow ? Math.min(power,crawlPercent) : power;
  }
  function speedTitle(powers,forwardSpeed) {
    return (forwardSpeed===0 ? "全方向 " : "前進 ")+buttonPower("前進",powers,forwardSpeed)+"％";
  }
  function btCommand(dir,powers,forwardSpeed,slow=false,step=false) {
    if(!Object.hasOwn(labels,dir)) throw Error("走行方向が不正です");
    const power=buttonPower(labels[dir],powers,forwardSpeed,slow);
    if(dir==="F") return btForward(power,power,step);
    return (step ? "STEP," : "")+dir+","+btPower(power)+"#";
  }
  return {hello,sample,capabilities,labels,keys,driveGate,crawlPercent,crawlDistanceCm,stopDistanceCm,
    crawlLabel,stopLabel,buttonPower,speedTitle,btCommand,btForward,btMotion};
})();
if(typeof module!=="undefined") module.exports=RoboVehicleBT;
