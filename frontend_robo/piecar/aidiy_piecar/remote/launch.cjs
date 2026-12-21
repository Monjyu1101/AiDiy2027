const path = require('node:path')
const {launch} = require('../../../desktop/launch.cjs')
launch({
  command:'aidiy_piecar', appDir:__dirname, environment:path.resolve(__dirname,'../../.piecar'),
  checkFiles:[path.join(__dirname,'piecar.css')]
})
