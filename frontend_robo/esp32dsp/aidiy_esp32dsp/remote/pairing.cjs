// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
// Windows では desktop/bluetooth.cjs が本体選択直後に WinRT で登録する。
// GATT の読み取りで二重に承認を始めない。
function install({win,web,ipcMain,send,trusted},platform=process.platform){
  if(platform!=='linux'||!web.session.setBluetoothPairingHandler)return {}
  let selected
  function clear(){selected=null}
  ipcMain.on('esp32dsp接続確認終了',event=>{if(trusted(event))clear()})
  web.session.setBluetoothPairingHandler((details,callback)=>{
    // Chromiumはここで選択一覧のIDではなく表示名を渡すことがある。
    const id=String(details.deviceId||'').replace(/^[\u200e\u200f\u202a\u2066-\u2068]|[\u200e\u200f\u202c\u2069]$/g,'')
    const match=selected&&Date.now()<=selected.until&&!win.isDestroyed()&&details.frame&&
      trusted({sender:web,senderFrame:details.frame})&&(id===selected.id||id===selected.name)
    if(!match){callback({confirmed:false});return}
    clear()
    // 一覧で選んだ直後のJust Worksだけを1回許可。旧版の番号入力や照合要求には応答しない。
    const confirmed=details.pairingKind==='confirm'&&details.pin==null
    if(!confirmed)send('esp32dsp本体更新案内')
    callback({confirmed})
  })
  return {
    onBluetoothChoice(device){
      selected=device?.deviceId?{id:device.deviceId,name:device.deviceName,until:Date.now()+45000}:null
    },
    dispose:clear
  }
}
module.exports={install}
