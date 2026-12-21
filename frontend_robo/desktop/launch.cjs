// Both Robo remotes use the same Electron executable lookup and invocation.
const {spawn} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

function launch({appDir, environment, command, checkFiles = []}) {
  const dir = path.resolve(environment,'node_modules/electron')
  try {
    const entry = fs.readFileSync(path.join(dir,'path.txt'),'utf8').trim()
    const electron = path.join(dir,'dist',entry)
    if (!entry || path.isAbsolute(entry) || entry.split(/[\\/]/).includes('..') ||
        ![electron, ...['package.json','main.cjs','index.html','remote.js','title.js'].map(file => path.join(appDir,file)),
          ...['main.cjs','preload.cjs','title.js','device-picker.js'].map(file => path.join(__dirname,file)),
          ...checkFiles].every(file => fs.statSync(file).isFile())) {
      throw Error('Electron または起動ファイルがありません。')
    }
    if (process.argv.includes('--check')) {
      console.log(`${command} / Electron ${require(path.join(dir,'package.json')).version}`)
      return
    }
    const child = spawn(electron,[appDir],{stdio:'inherit'})
    child.on('error',error => fail(error))
    child.on('exit',code => { process.exitCode = code ?? 1 })
  } catch (error) {
    fail(error)
  }
  function fail(error) {
    console.error(`${command}: ${error.message}\nfrontend_robo で python _setup.py を実行してください。`)
    process.exitCode = 1
  }
}
module.exports = {launch}
