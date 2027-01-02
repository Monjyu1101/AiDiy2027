// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

function setBounds(window,bounds) {
 window.setBounds(bounds);
 // 拡大率の異なる画面へ戻す最初の呼び出しは、WM_DPICHANGEDにより
 // 旧画面の倍率で寸法が換算される場合がある。大差は丸め誤差に足さず、
 // 移動先が確定した同じ窓へ保存寸法を再適用する。
 let actual=window.getBounds();
 if(Math.abs(bounds.width-actual.width)>4||Math.abs(bounds.height-actual.height)>4){window.setBounds(bounds);actual=window.getBounds();}
 // 125%などの端数DPIでは、指定値を1 DIP変えても同じ実寸になることがある。
 // 元の目標値ではなく直前の指定値へ残差を足し、実寸が一致するまで補正する。
 // 整数DIPで表せない寸法もあるため、回数と同じ指定値の再訪を制限し、
 // 一致しない場合は最も近かった指定値へ戻して振動を残さない。
 const keys=['x','y','width','height'],error=rect=>keys.reduce((sum,key)=>sum+Math.abs(bounds[key]-rect[key]),0);
 let request={...bounds},best={request:{...request},error:error(actual)};
 const seen=new Set([JSON.stringify(request)]);
 for(let attempt=0;attempt<4&&error(actual)!==0;attempt++){
  const corrected=Object.fromEntries(keys.map(key=>[key,request[key]+bounds[key]-actual[key]]));
  const signature=JSON.stringify(corrected);
  if(corrected.width<=0||corrected.height<=0||seen.has(signature))break;
  seen.add(signature);window.setBounds(corrected);request=corrected;actual=window.getBounds();
  const distance=error(actual);if(distance<best.error)best={request:{...request},error:distance};
 }
 if(error(actual)>best.error)window.setBounds(best.request);
}
module.exports={setWindowBounds:setBounds};
