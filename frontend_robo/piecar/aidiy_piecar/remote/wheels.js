"use strict";

// リモコンのボタンは共通の「操縦」に渡す引数のプリセットだけを持つ。
const PieCarWheels=(()=>{
  const signs={前進:[1,1],後退:[-1,-1],左折:[0,1],右折:[1,0],左回転:[-1,1],右回転:[1,-1]};
  const directions=Object.keys(signs);
  // raspi/piecar_control.py の thrust_direction と表示を合わせる。両輪0は「停止」で扱う。
  function directionOf(left,right) {
    if(![left,right].every(n=>Number.isFinite(n) && Math.abs(n)<=1) || !(left || right)) return null;
    if(Math.max(left,right)<=0) return "後退";
    if(Math.min(left,right)<0) return left<0 ? "左回転" : "右回転";
    return left===right ? "前進" : left<right ? "左折" : "右折";
  }
  function singleStep(operation,power,seconds,pair) {
    if(!directions.includes(operation) || !Number.isFinite(seconds) || seconds<.5 || seconds>1) return null;
    if(!pair && (!Number.isFinite(power) || power<=0 || power>1)) return null;
    const [left,right]=pair ? [pair.左輪推力,pair.右輪推力] : signs[operation].map(n=>n*power);
    if(directionOf(left,right)!==operation) return null;
    return {命令:"操縦",左輪推力:left,右輪推力:right,操縦秒数:seconds};
  }
  const vehicle=(typeof module==="undefined" ? RoboVehicleBT : require("../../../protocol/robo_vehicle_bt.js")).piecar;
  function preset(direction,power) {
    if(!Object.hasOwn(signs,direction) || !Number.isInteger(power) || power<1 || power>100) return null;
    const [left,right]=signs[direction];
    return {命令:"操縦",左輪推力:left*power/100,右輪推力:right*power/100,操縦秒数:1.95};
  }
  function matchesPreset(input,powers) {
    if (input?.命令!=="操縦" || input.操縦秒数!==1.95 || !powers?.length) return false;
    return directions.some(direction=>{
      const allowed=[vehicle.crawlPercent,...powers.map((_,i)=>vehicle.buttonPower(direction,powers,i+1))];
      return allowed.some(power=>{
        const pair=preset(direction,power);
        return pair && input.左輪推力===pair.左輪推力 && input.右輪推力===pair.右輪推力;
      });
    });
  }
  // 5 点とも白のときだけ通常速度。黒線と未取得は 1 点から微速にする。
  function needsCrawl(sample) {
    return sample.距離===null || sample.距離<=vehicle.crawlDistanceCm ||
      sample.近接 || sample.ライン.some(value=>value!==0);
  }
  return {...vehicle,directions,directionOf,singleStep,preset,matchesPreset,needsCrawl};
})();
if(typeof module!=="undefined") module.exports=PieCarWheels;
