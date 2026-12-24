const path=require('node:path')
require('../../../desktop/main.cjs').startDesktop({
  title:'aidiy esp32dsp',kind:'esp32dsp',appDir:__dirname,
  windowSize:{width:840,height:860,nearSquare:true},
  environment:path.resolve(__dirname,'../../.esp32dsp'),
  guide:path.resolve(__dirname,'../../3_プログラムガイド/導入と操作.md'),
  // 既存基板も、同じBLEプロトコルのファームウェアを書き換えるまでは選択可能。
  deviceMatches:device=>['aidiy esp32dsp','AiDiy ESP32 Dev'].includes(device.deviceName),
  features(context){
    require('./scene-store.cjs').install(context)
    return require('./pairing.cjs').install(context)
  }
})
