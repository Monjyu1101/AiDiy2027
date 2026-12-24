// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
function install({win,web,ipcMain,send,trusted}){
  if(!['win32','linux'].includes(process.platform)||!web.session.setBluetoothPairingHandler)return {}
  let current,sequence=0
  function answer(confirmed,pin){
    if(!current)return
    const {callback,id,timer}=current
    current=null;clearTimeout(timer)
    callback(confirmed?{confirmed:true,pin}:{confirmed:false})
    send('esp32dspペアリング終了',id)
  }
  web.session.setBluetoothPairingHandler((details,callback)=>{
    if(details.pairingKind!=='providePin'||win.isDestroyed()||!web.getURL().startsWith('file:')||('frame' in details&&details.frame!==web.mainFrame)){
      callback({confirmed:false});return
    }
    answer(false)
    const id=++sequence
    current={id,callback,timer:setTimeout(()=>answer(false),30000)}
    send('esp32dspペアリング開始',id)
  })
  ipcMain.on('esp32dspペアリング応答',(event,id,pin)=>{
    if(!trusted(event)||current?.id!==id)return
    answer(typeof pin==='string'&&/^\d{6}$/.test(pin),pin)
  })
  return {dispose:()=>answer(false)}
}
module.exports={install}
