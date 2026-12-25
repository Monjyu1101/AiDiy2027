"use strict";

// リモコンのボタンは共通の「走行」に渡す引数のプリセットだけを持つ。
const PieCarWheels=(()=>{
  const signs={前進:[1,1],後退:[-1,-1],左折:[0,1],右折:[1,0],左回転:[-1,1],右回転:[1,-1]};
  const directions=Object.keys(signs);
  function preset(direction,power) {
    if(!Object.hasOwn(signs,direction) || !Number.isInteger(power) || power<1 || power>31) return null;
    const [left,right]=signs[direction];
    return {命令:"走行",左輪推力:left*power/31,右輪推力:right*power/31,走行秒数:1.95};
  }
  function matchesPreset(input,powers) {
    return input?.命令==="走行" && input.走行秒数===1.95 && !!powers?.some(power=>directions.some(direction=>{
      const pair=preset(direction,power);
      return pair && input.左輪推力===pair.左輪推力 && input.右輪推力===pair.右輪推力;
    }));
  }
  return {directions,preset,matchesPreset};
})();
if(typeof module!=="undefined") module.exports=PieCarWheels;
