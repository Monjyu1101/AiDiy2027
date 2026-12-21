const path = require('node:path')
const {startDesktop} = require('../../../desktop/main.cjs')
startDesktop({
  title:'AiDiy PieCar Control', kind:'piecar', appDir:__dirname,
  environment:path.resolve(__dirname,'../../.piecar'),
  guide:path.resolve(__dirname,'../../3_プログラムガイド/導入と操作.md'),
  deviceMatches:device => device.deviceName === 'AiDiy PieCar'
})
