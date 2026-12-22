// Both Robo remotes use the same Electron executable lookup and invocation.
const {spawn} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

async function diagnostics(command) {
  const {checkBluetooth,checkPiecarPairing} = require('./bluetooth.cjs')
  const [bluetooth_le,pairing] = await Promise.all([
    checkBluetooth(), command === 'aidiy_piecar_bt' && process.platform === 'win32' ? checkPiecarPairing() : undefined
  ])
  let bluetooth_adapters = []
  if (process.platform === 'linux') {
    try { bluetooth_adapters = fs.readdirSync('/sys/class/bluetooth').filter(n => /^hci\d+$/.test(n)).sort() }
    catch { /* sysfs が使えない環境でも診断結果を返す。 */ }
  }
  console.log(JSON.stringify({
    component:command,stage:'diagnostics-only',system:process.platform==='win32'?'Windows':os.type(),
    machine:os.machine(),bluetooth_adapters,bluetooth_le,piecar_pairing:pairing,vehicle_control:false
  }))
}

function launch({appDir, environment, command, checkFiles = [], appFiles = ["package.json","main.cjs","index.html","remote.js","title.js"], allowDiagnostics = true}) {
  const dir = path.resolve(environment,'node_modules/electron')
  try {
    const args = process.argv.slice(2)
    if (!allowDiagnostics && ["--help","-h"].includes(args[0]) && args.length === 1) {
      console.log(command+" [--check]（Windows Wi-Fi Direct）"); return
    }
    if (args.length > 1 || (args.length && !['--check','--help','-h', ...(allowDiagnostics ? ['--diagnostics'] : [])].includes(args[0]))) {
      console.error(`使い方: ${command} [--check | --diagnostics]`)
      process.exitCode = 2
      return
    }
    if (args[0] === '--help' || args[0] === '-h') {
      console.log(`${command} [--check | --diagnostics]\n--check  起動ファイルの確認\n--diagnostics  PC の Bluetooth 環境診断（車体には接続しません）`)
      return
    }
    if (args[0] === '--diagnostics') return diagnostics(command).catch(fail)
    const entry = fs.readFileSync(path.join(dir,'path.txt'),'utf8').trim()
    const electron = path.join(dir,'dist',entry)
    if (!entry || path.isAbsolute(entry) || entry.split(/[\\/]/).includes('..') ||
        ![electron, ...appFiles.map(file => path.join(appDir,file)),
          ...['main.cjs','preload.cjs','title.js','device-picker.js','bluetooth.cjs','sd-write.cjs'].map(file => path.join(__dirname,file)),
          ...checkFiles].every(file => fs.statSync(file).isFile())) {
      throw Error('Electron または起動ファイルがありません。')
    }
    if (args[0] === '--check') {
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
