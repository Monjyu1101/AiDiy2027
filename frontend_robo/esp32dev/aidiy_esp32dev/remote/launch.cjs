const path=require('node:path')
require('../../../desktop/launch.cjs').launch({
  command:'aidiy_esp32dev',appDir:__dirname,environment:path.resolve(__dirname,'../../.esp32dev'),
  checkFiles:['ble.js','style.css','pairing.cjs'].map(file=>path.join(__dirname,file))
})
