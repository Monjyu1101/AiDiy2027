// Only needed after editing game logic/textures, never during play.
// Development dependency: esbuild 0.28.2. The optional offline/ directory
// can be left out when serving the unbundled modules over HTTP(S).
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const out = path.join(root, 'offline')
const check = process.argv.includes('--check')
// Compare both the bundle and the asset wrappers. A code-only rebuild
// cannot update a changed foley.bin for a double-click launch.
function emit(file, data) {
  const dest = path.join(out,file)
  const bytes = Buffer.from(data)
  if (fs.existsSync(dest) && bytes.equals(fs.readFileSync(dest))) return
  if (check) {
    console.error('Out of date:',file)
    process.exitCode = 1
    return
  }
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  fs.writeFileSync(dest,bytes)
}

const code = require('esbuild').buildSync({
  entryPoints: [path.join(root, 'game.js')], platform:'browser', format:'iife',
  target:'es2021', bundle:true, minify:true, legalComments:'inline', write:false
}).outputFiles[0].contents
emit('flight.js', code)
if (process.argv.includes('--code') && !check) process.exit(0)

// A file:// page cannot fetch binary files or transfer ordinary file images
// to a WebGL texture. Wrap the original bytes, with no lossy re-encoding.
// Each asset gets its own script, keeping every file well below Git hosting
// size limits. offline/assets.js holds the decoder and the list to load.
const files=fs.readdirSync(path.join(root,'assets')).filter(name=>!['chart.png','icon.png','title.png'].includes(name))
for(const name of files){
  const data=fs.readFileSync(path.join(root,'assets',name)).toString('base64')
  emit('assets/'+name+'.js','XAsset('+JSON.stringify(name)+',"'+data+'")\n')
}
emit('assets.js', String.raw`(() => {
  const files = globalThis.XFiles = Object.create(null)
  globalThis.XAsset = (name, data) => {
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.ogg') ? 'audio/ogg' : 'application/octet-stream'
    const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(data)
      : Uint8Array.from(atob(data), ch => ch.charCodeAt(0))
    files[name] = URL.createObjectURL(new Blob([bytes], {type}))
  }
  globalThis.XAssetList = `+JSON.stringify(files)+'\n})()\n')
if (!process.exitCode) console.log(check?'Verified':'Ready',files.length,'assets',code.length,'bytes of game code')
