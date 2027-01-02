const path = require('node:path')
const {launch} = require('../../../desktop/launch.cjs')
launch({
  command:'aidiy_tinybit',appDir:__dirname,environment:path.resolve(__dirname,'../../.tinybit'),
  checkFiles:['ble.js','step.js','pc-camera.js','environment.cjs','camera.cjs','voice.cjs','pc-built-in.svg','usb-camera.svg','../../0_hardware/Tinybit_TinybitPlus_Yahboom.jpg',
    '../../../desktop/drive-hold.js','../../../desktop/piecar-speed.cjs','../../../protocol/robo_vehicle_bt.js']
    .map(name=>path.join(__dirname,name))
})
