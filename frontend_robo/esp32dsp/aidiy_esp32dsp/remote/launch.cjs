const path=require('node:path')
const {fontFiles}=require('./fonts.cjs')
require('../../../desktop/launch.cjs').launch({
  command:'aidiy_esp32dsp',appDir:__dirname,environment:path.resolve(__dirname,'../../.esp32dsp'),
  checkFiles:[...['ble.js','text.js','style.css','pairing.cjs','scene-store.cjs','usb.cjs','../../usb_transfer.py',
    'fonts.cjs','../firmware/fonts.json',
    '../_index.html','../../_index.html','../../3_プログラムガイド/_index.html',
    '../../guide.css','assets/ideaspark-esp32-touch.svg'].map(file=>path.join(__dirname,file)),...fontFiles]
})
