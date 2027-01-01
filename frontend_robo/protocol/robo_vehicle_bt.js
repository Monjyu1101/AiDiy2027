"use strict";

// 両機種で共有するリモコンの操作設定と BT V4 の送受信。Wi-Fi の機器命令は各アダプターで組み立てる。
function createVehicleBT(crawlPercent,lowPercent) {
  const defaultSpeeds=Object.freeze({低速:lowPercent,中速:40,高速:80});
  const localTime=typeof module==="undefined" ? roboLocalTime : require("./robo_time.js").roboLocalTime;
  const capabilities=["C3","C4","C5","C6"];
  const labels={F:"前進",B:"後退",L:"左折",R:"右折",SL:"左回転",SR:"右回転"};
  const keys={ArrowUp:"F",ArrowDown:"B",ArrowLeft:"L",ArrowRight:"R",
    KeyW:"F",KeyS:"B",KeyA:"L",KeyD:"R",KeyQ:"SL",KeyE:"SR"};
  const crawlDistanceCm=20;
  function btPower(power) {
    if(!Number.isInteger(power) || power<1 || power>100) throw Error("操縦出力率が不正です");
    return String(power).padStart(2,"0");
  }
  // 前進の引数は必ず右輪、左輪の順。直進も両方指定する。
  function btForward(right,left,step=false) {
    return (step ? "STEP," : "")+"F,"+btPower(right)+","+btPower(left)+"#";
  }
  const percent="(?:0[1-9]|[1-9][0-9]|100)";
  const motion=new RegExp("^(?:STEP,)?(?:F,"+percent+"|[BLR]|S[LR]),"+percent+"#$");
  function videoLimit(age) {
    return age>=1000 ? crawlPercent : age>=650 ? lowPercent : 100;
  }
  function btKeep(limit=100) {
    if(limit===100) return "KEEP#";
    if(limit!==crawlPercent && limit!==lowPercent) throw Error("継続時の速度上限が不正です");
    return "KEEP,"+btPower(limit)+"#";
  }
  const keepCommands=new Set([btKeep(),btKeep(crawlPercent),btKeep(lowPercent)]);
  function btMotion(command) {
    return typeof command==="string" && (keepCommands.has(command) || motion.test(command));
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
        } else if (btMotion(command) && !command.startsWith("KEEP")) moving=true;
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
      // PieCar の操縦連動は L30 / R30、移動中は ~~~。手動指定の角度と区別する。
      const linked=/^[LR~]/.test(field);
      if(linked && points!==5) return null;
      const 角度=/^[LR]/.test(field) ? Number(field.slice(1))*(field[0]==="L" ? -1 : 1) :
        /^[+-]/.test(field) ? Number(field) : null;
      if(linked && 角度===0) return null;
      if(角度===null ? field!=="~~~" && distance!=="--" : Math.abs(角度)>(points===5 ? 30 : 45)) return null;
      data.sonar={角度,角度変更中:field==="***" || field==="~~~",近接:!!alert};
      if(linked) data.sonar.操縦連動=true;
    } else if(alert) return null;
    if(temp!==undefined) data.temperature=Number(temp);
    return data;
  }
  // 画面の 0 番は機種別の微速。停止の指令値 0 と区別する。
  const crawlLabel="微速・指令上限 "+crawlPercent+"％";
  function buttonPower(direction,powers,forwardSpeed,slow=false) {
    if(forwardSpeed===0) return crawlPercent;
    const power=Number(powers[direction==="前進" ? forwardSpeed-1 : 0]);
    return slow ? Math.min(power,crawlPercent) : power;
  }
  function speedTitle(powers,forwardSpeed) {
    return (forwardSpeed===0 ? "全方向 " : "前進 ")+buttonPower("前進",powers,forwardSpeed)+"％";
  }
  function btWheels(enabled) {
    if(typeof enabled!=="boolean") throw Error("タイヤの指定が不正です");
    return enabled ? "WHEEL,ON#" : "WHEEL,OFF#";
  }
  function btCommand(dir,powers,forwardSpeed,slow=false,step=false,limit=100) {
    if(!Object.hasOwn(labels,dir)) throw Error("操縦方向が不正です");
    const power=Math.min(limit,buttonPower(labels[dir],powers,forwardSpeed,slow));
    if(dir==="F") return btForward(power,power,step);
    return (step ? "STEP," : "")+dir+","+btPower(power)+"#";
  }
  return {hello,sample,capabilities,labels,keys,driveGate,defaultSpeeds,crawlPercent,crawlDistanceCm,
    crawlLabel,buttonPower,speedTitle,btCommand,btForward,btMotion,btKeep,videoLimit,btWheels};
}
const RoboVehicleBT=createVehicleBT(5,10); // Tiny:bit
RoboVehicleBT.piecar=createVehicleBT(15,25);
if(typeof module!=="undefined") module.exports=RoboVehicleBT;
