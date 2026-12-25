const path = require('node:path')
const {launch} = require('../../../desktop/launch.cjs')
launch({
  command:'aidiy_piecar_bt', appDir:__dirname, environment:path.resolve(__dirname,'../../.piecar'),
  checkFiles:['../../../protocol/robo_time.js','../../../piecar/assets/piecar.css','../../../piecar/assets/piecar-product.svg','diagnostics.cjs'].map(name=>path.join(__dirname,name))
})
