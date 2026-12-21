const path = require('node:path')
const {launch} = require('../../../desktop/launch.cjs')
launch({command:'aidiy_tinybit',appDir:__dirname,environment:path.resolve(__dirname,'../../.tinybit')})
