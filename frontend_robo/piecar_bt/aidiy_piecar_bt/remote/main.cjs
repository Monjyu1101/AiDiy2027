const path = require('node:path')
const {startDesktop} = require('../../../desktop/main.cjs')
startDesktop({
  title:'AiDiy PieCar Control', kind:'piecar', appDir:__dirname,
  environment:path.resolve(__dirname,'../../../piecar/.piecar'),
  guide:path.resolve(__dirname,'../../3_プログラムガイド/導入と操作.md'),
  assemblyGuide:'https://osoyoo.com/2023/03/09/raspberry-pi-robot-car-v4-0-lesson-1-basic-installation-and-movement/',
  deviceMatches:device => device.deviceName === 'AiDiy PieCar',
  features:options => { require('./diagnostics.cjs').features(options); return {} }
})
