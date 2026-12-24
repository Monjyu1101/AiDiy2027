const path=require('node:path')
require('../../../desktop/launch.cjs').launch({
  command:'aidiy_esp32dsp',appDir:__dirname,environment:path.resolve(__dirname,'../../.esp32dsp'),
  checkFiles:['ble.js','style.css','pairing.cjs','scene-store.cjs','assets/ideaspark-esp32-touch.svg'].map(file=>path.join(__dirname,file))
})
