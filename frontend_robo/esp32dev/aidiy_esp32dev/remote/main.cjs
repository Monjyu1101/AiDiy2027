const path=require('node:path')
require('../../../desktop/main.cjs').startDesktop({
  title:'AiDiy ESP32 Dev',kind:'esp32dev',appDir:__dirname,
  windowSize:{width:840,height:860,nearSquare:true},
  environment:path.resolve(__dirname,'../../.esp32dev'),
  guide:path.resolve(__dirname,'../../3_プログラムガイド/導入と操作.md'),
  deviceMatches:device=>device.deviceName==='AiDiy ESP32 Dev',
  features(context){
    require('./scene-store.cjs').install(context)
    return require('./pairing.cjs').install(context)
  }
})
