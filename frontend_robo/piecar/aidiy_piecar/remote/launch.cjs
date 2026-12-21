const path = require('node:path')
const {launch} = require('../../../desktop/launch.cjs')
launch({
  command:'aidiy_piecar', appDir:__dirname, environment:path.resolve(__dirname,'../../.piecar'),
  checkFiles:['piecar.css','piecar-product.svg','steps.js'].map(name=>path.join(__dirname,name))
})
