const path=require('node:path')
const deviceName='AiDiy ESP32 Display'
require('../../../desktop/main.cjs').startDesktop({
  title:deviceName+' Control',kind:'esp32dsp',appDir:__dirname,
  windowSize:{width:840,height:860,nearSquare:true},
  environment:path.resolve(__dirname,'../../.esp32dsp'),
  guide:path.resolve(__dirname,'../_index.html'),
  manufacturerGuide:'https://github.com/GJKJ/ESP3228LCD',
  deviceMatches:device=>device.deviceName===deviceName,
  features(context){
    context.ipcMain.handle('esp32dsp内蔵フォント',event=>{
      if(!context.trusted(event))throw Error('許可されていないフォントの読み込みです。')
      return require('./fonts.cjs').load()
    })
    require('./scene-store.cjs').install(context)
    const pairing=require('./pairing.cjs').install(context)
    const usb=process.platform==='win32'?require('./usb.cjs').install(context,require('electron').dialog):{}
    return {...pairing,...usb}
  }
})
