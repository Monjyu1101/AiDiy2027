// 3 機種とも対象の専用環境にある Electron から起動する。
const {spawn} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

async function diagnostics(command) {
  const {checkBluetooth,checkPiecarPairing} = require('./bluetooth.cjs')
  const [bluetooth_le,pairing] = await Promise.all([
    checkBluetooth(), command === 'aidiy_piecar' && process.platform === 'win32' ? checkPiecarPairing() : undefined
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

// AIDE と同様、表示完了までは起動結果を待ち、その後は端末から独立させる。
async function launchDetached(electron, appDir, command, env, appArgs = []) {
  const child = spawn(electron,[appDir,...appArgs],{
    detached:true, windowsHide:false, stdio:['ignore','ignore','ignore','ipc'], env
  })
  try {
    const result = await new Promise((resolve,reject) => {
      const timer = setTimeout(() => finish(Error('Electron の表示がタイムアウトしました。')),30000)
      function finish(error,value) {
        clearTimeout(timer)
        child.off('message',message)
        child.off('exit',exit)
        child.off('error',failure)
        child.off('disconnect',disconnect)
        error ? reject(error) : resolve(value)
      }
      function message(value) {
        if (value?.windowShown === true || value?.alreadyRunning === true) finish(null,value)
        else if (typeof value?.launchError === 'string') finish(Error(value.launchError))
      }
      const exit = code => finish(Error(`Electron が起動前に終了しました（終了コード: ${code}）。`))
      const failure = error => finish(error)
      const disconnect = () => finish(Error('Electron の起動確認が切断されました。'))
      child.on('message',message)
      child.once('exit',exit)
      child.once('error',failure)
      child.once('disconnect',disconnect)
    })
    if (child.connected) child.disconnect()
    child.unref()
    console.log(result.alreadyRunning ? `${command} はすでに起動中です。` : `${command} を起動しました。`)
  } catch (error) {
    if (child.connected) child.disconnect()
    child.kill()
    throw error
  }
}

function launch({appDir, environment, command, checkFiles = [], appFiles = ["package.json","main.cjs","index.html","view.js","view.css"], allowDiagnostics = true}) {
  const dir = path.resolve(environment,'node_modules/electron')
  try {
    const args = process.argv.slice(2)
    const piecar = command === 'aidiy_piecar'
    const wheelsOff = piecar && args[0] === '--wheels-off'
    const usage = `${command} [--check${allowDiagnostics?' | --diagnostics':''}${piecar?' | --wheels-off':''} | --foreground | --wait]`
    if (args.length > 1 || (args.length && !wheelsOff && !['--check','--help','-h','--foreground','--wait', ...(allowDiagnostics ? ['--diagnostics'] : [])].includes(args[0]))) {
      console.error(`使い方: ${usage}`)
      process.exitCode = 2
      return
    }
    if (args[0] === '--help' || args[0] === '-h') {
      console.log(usage+'\n--check  起動ファイルの確認'+(allowDiagnostics?'\n--diagnostics  PC の Bluetooth 環境診断（機器には接続しません）':'\nWindows Wi-Fi Direct 専用')+
        (piecar?'\n--wheels-off  今回だけタイヤをオフにしてリモコンを起動します。':'')+
        '\n通常起動は画面表示後にコマンドラインへ戻ります。--foreground / --wait は終了まで待機します。')
      return
    }
    if (args[0] === '--diagnostics') return diagnostics(command).catch(fail)
    const entry = fs.readFileSync(path.join(dir,'path.txt'),'utf8').trim()
    const electron = path.join(dir,'dist',entry)
    if (!entry || path.isAbsolute(entry) || entry.split(/[\\/]/).includes('..') ||
        ![electron, ...appFiles.map(file => path.join(appDir,file)),
          ...['main.cjs','preload.cjs','device-picker.js','bluetooth.cjs','reconnect.js',
            'connection-log.cjs','save-logs.cjs','../protocol/robo_logs.js','../protocol/robo_time.js',
            'ウィンドウ/最前面ピン.cjs','ウィンドウ/パネル折り畳み.cjs','ウィンドウ/長押し窓移動.cjs',
            'ウィンドウ/code-drag.cjs','ウィンドウ/窓移動表示.cjs','ウィンドウ/全画面横断.cjs',
            ...(command === 'aidiy_piecar' ?
              ['piecar-speed.cjs','sd-write.cjs','sd_card.py','sd_windows.py','../piecar/sd_image.py'] : [])
          ].map(file => path.join(__dirname,file)),
          ...checkFiles].every(file => fs.statSync(file).isFile())) {
      throw Error('Electron または起動ファイルがありません。')
    }
    if (args[0] === '--check') {
      console.log(`${command} / Electron ${require(path.join(dir,'package.json')).version}`)
      return
    }
    const env = {...process.env}
    delete env.ELECTRON_RUN_AS_NODE
    if (!args.length || wheelsOff) return launchDetached(electron,appDir,command,env,args).catch(fail)
    const child = spawn(electron,[appDir],{stdio:'inherit',env})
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
