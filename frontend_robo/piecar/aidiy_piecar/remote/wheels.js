"use strict";

// リモコンのボタンは共通の「走行」に渡す引数のプリセットだけを持つ。
const PieCarWheels=(()=>{
  const signs={前進:[1,1],後退:[-1,-1],左折:[0,1],右折:[1,0],左回転:[-1,1],右回転:[1,-1]};
  const directions=Object.keys(signs);
  // BT と Wi-Fi 共通のリモコン設定。AI が直接指定する左右推力には適用しない。
  function buttonPower(direction,powers,forwardSpeed,slow=false) {
    if (slow) return 20;
    return powers[direction==="前進" ? forwardSpeed-1 : 0];
  }
  function preset(direction,power) {
    if(!Object.hasOwn(signs,direction) || !Number.isInteger(power) || power<1 || power>100) return null;
    const [left,right]=signs[direction];
    return {命令:"走行",左輪推力:left*power/100,右輪推力:right*power/100,走行秒数:1.95};
  }
  function matchesPreset(input,powers) {
    if (input?.命令!=="走行" || input.走行秒数!==1.95 || !powers?.length) return false;
    return directions.some(direction=>{
      const allowed=[20,...powers.map((_,i)=>buttonPower(direction,powers,i+1))];
      return allowed.some(power=>{
        const pair=preset(direction,power);
        return pair && input.左輪推力===pair.左輪推力 && input.右輪推力===pair.右輪推力;
      });
    });
  }
  return {directions,buttonPower,preset,matchesPreset};
})();
if(typeof module!=="undefined") module.exports=PieCarWheels;
