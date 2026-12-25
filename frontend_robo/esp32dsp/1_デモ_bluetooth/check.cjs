// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const {checkBluetooth}=require('../../desktop/bluetooth.cjs')
const {roboBluetoothProblem}=require('../../desktop/device-picker.js')
async function main(){
  console.log('AiDiy ESP32 Display　｜　PC の Bluetooth LE 診断')
  const state=await checkBluetooth()
  if(state==='ready')console.log('利用可能　Windows で BLE 機器を検索できます。')
  else{
    console.log(roboBluetoothProblem(state)?.join('　') || '状態を確認できません。Windows の Bluetooth 設定を確認してください。')
    process.exitCode=1
  }
  console.log('この診断は本体を検索・操作しません。接続手順は同じフォルダの _index.html を開いてください。')
}
main().catch(()=>{ console.error('診断を実行できませんでした。');process.exitCode=1 })
