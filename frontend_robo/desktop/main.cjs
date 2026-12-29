// Shared desktop shell. Product modules supply their device filter and hardware features.
const {app, BrowserWindow, dialog, ipcMain, screen, shell} = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {checkBluetooth,checkPiecarPairing,pairSelectedPiecar,pairSelectedEsp32dsp,pairSelectedTinybit} = require('./bluetooth.cjs')
const desktop = '../tinybit/aidiy_tinybit/remote/デスクトップ'
const {createWindowPins} = require(desktop+'/最前面ピン.cjs')
const {attachNativeWindowMove} = require(desktop+'/長押し窓移動.cjs')
const {createPanelCollapse} = require(desktop+'/パネル折り畳み.cjs')
const {createCodeDrag} = require(desktop+'/code-drag.cjs')

function startDesktop({title, kind, environment, appDir, guide, assemblyGuide, manufacturerGuide, deviceMatches, query, windowSize, features = () => ({})}) {
  const piecar = kind === "piecar"
  app.setName(title)
  const running = path.join(environment,'running')
  const profile = path.join(environment,'profile')
  fs.mkdirSync(profile,{recursive:true})
  app.setPath('userData',profile)
  app.setPath('sessionData',profile)
  app.commandLine.appendSwitch('enable-web-bluetooth')
  let win
  // 起動元 IPC は表示を確認するためだけに使う。表示後の切断では終了しない。
  const launcher = typeof process.send === 'function' && process.connected
  const abandoned = () => app.quit()
  if (launcher) process.once('disconnect',abandoned)
  function notifyLauncher(message, done) {
    if (!launcher) { done?.(); return }
    process.removeListener('disconnect',abandoned)
    if (!process.connected) { app.quit(); return }
    process.send(message,error => {
      if (error) app.quit()
      else done?.()
    })
  }
  if (!app.requestSingleInstanceLock()) { notifyLauncher({alreadyRunning:true},()=>app.quit()); return }
  fs.writeFileSync(running,String(process.pid),'utf8')
  const clearRunning = () => fs.rmSync(running,{force:true})
  app.on('will-quit',clearRunning)
  app.on('second-instance', () => { win?.restore(); win?.focus() })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(open).catch(error => { console.error(error); clearRunning(); notifyLauncher({launchError:error.message},()=>app.exit(1)) })

  async function open() {
    const {width,height} = screen.getPrimaryDisplay().workAreaSize
    const entry = path.join(appDir,'index.html')
    const localPage = pathToFileURL(entry)
    const initialWidth = Math.min(windowSize?.width ?? 1190, width, windowSize?.nearSquare ? height : width)
    const initialHeight = Math.min(windowSize?.height ?? 790, height)
    win = new BrowserWindow({
      width: initialWidth, height: initialHeight,
      minWidth: windowSize ? Math.min(700,initialWidth) : 750,
      minHeight: windowSize ? Math.min(600,initialHeight) : 600,
      frame: false, show: false, alwaysOnTop: false, backgroundColor: '#101722',
      title, autoHideMenuBar: true, webPreferences: {
        preload:path.join(__dirname,'preload.cjs'), additionalArguments:[`--robo-product=${kind}`],
        sandbox:true, nodeIntegration:false, contextIsolation:true, backgroundThrottling:true
      }
    })
    const web = win.webContents
    function isPage(url) {
      try {
        const u = new URL(url)
        return u.protocol === 'file:' && u.host === localPage.host && u.pathname === localPage.pathname
      } catch { return false }
    }
    const isLocalRequest = url => {
      try { const parsed = new URL(url); return parsed.protocol === 'file:' && parsed.host === localPage.host }
      catch { return false }
    }
    const trusted = event => event.sender === web && event.senderFrame === web.mainFrame && isPage(event.senderFrame.url)
    let checkingBluetooth
    ipcMain.handle('Bluetooth確認', event => {
      if (!trusted(event)) return 'unknown'
      checkingBluetooth ??= checkBluetooth().finally(() => { checkingBluetooth = null })
      return checkingBluetooth
    })
    const nativePair = piecar ? pairSelectedPiecar : process.platform==='win32'
      ? {esp32dsp:pairSelectedEsp32dsp,tinybit:pairSelectedTinybit}[kind] : null
    let chosenDevice, pairingTask
    function cancelPairing() {
      chosenDevice = null
      pairingTask?.abort()
      pairingTask = null
    }
    if (piecar) {
      let checkingPairing
      ipcMain.handle('PieCar登録確認', event => {
        if (!trusted(event)) return 'unknown'
        checkingPairing ??= checkPiecarPairing().finally(() => { checkingPairing = null })
        return checkingPairing
      })
    }
    if (nativePair) {
      ipcMain.handle(piecar?'PieCar認証':kind+'認証', async event => {
        // 認証先を IPC の引数で指定させない。直前に一覧で選択された1台だけを一度使う。
        if (!trusted(event) || !chosenDevice || pairingTask) return 'cancelled'
        const selected = chosenDevice
        chosenDevice = null
        if (Date.now() - selected.at > 30000) return 'cancelled'
        const controller = new AbortController()
        pairingTask = controller
        try { return await nativePair(selected.id,controller.signal) }
        finally { if (pairingTask === controller) pairingTask = null }
      })
      ipcMain.on(piecar?'PieCar認証中止':kind+'接続確認終了', event => { if (trusted(event)) cancelPairing() })
      web.on('did-start-navigation',cancelPairing)
      win.on('closed',cancelPairing)
    }
    web.setWindowOpenHandler(() => ({action:'deny'}))
    web.on('will-navigate', event => event.preventDefault())
    web.on('will-attach-webview', event => event.preventDefault())
    // The renderer only requests video after the user selects External Camera.
    web.session.setPermissionCheckHandler((contents,permission,_origin,details) =>
      contents === web && isPage(web.getURL()) && details.isMainFrame !== false &&
      permission === 'media' && details.mediaType === 'video')
    web.session.setPermissionRequestHandler((contents,permission,callback,details) => callback(
      contents === web && isPage(web.getURL()) && details.isMainFrame === true &&
      isLocalRequest(details.requestingUrl) && permission === 'media' &&
      details.mediaTypes?.length === 1 && details.mediaTypes[0] === 'video'))
    const pins = createWindowPins()
    pins.register(win)
    const panelKind = kind
    attachNativeWindowMove(win,screen,panelKind)
    const send = (key,...args) => { if (!web.isDestroyed()) web.send(key,...args) }
    const panel = {window:win,kind:panelKind,revision:0}
    const collapse = createPanelCollapse({trustedEvent:()=>panel})
    const move = createCodeDrag({screen,trustedEvent:()=>null}).forRecord(panel)
    ipcMain.handle('タイトル操作',(e,action,value) => {
      if (!trusted(e)) return false
      switch(action) {
        case '固定状態': return pins.state(win)
        case '固定切替': return pins.toggle(win)
        case '折り畳み': return collapse(e,value)
        case '移動開始': return move.begin()
        case '移動': return typeof value === 'string' && move.move(value)
        case '移動終了': if (typeof value === 'string') move.end(value); return true
        default: return false
      }
    })
    win.on('maximize',()=>send('最大化',true))
    win.on('unmaximize',()=>send('最大化',false))
    web.on('did-finish-load',()=>send('最大化',win.isMaximized()))
    let sd, select, candidates = []
    function choose(id) {
      const callback = select
      select = null
      const selected = candidates.find(device => device.deviceId === id)
      candidates = []
      if (nativePair && callback) {
        cancelPairing()
        if (selected && id) chosenDevice = {id,at:Date.now()}
      }
      if (callback) product.onBluetoothChoice?.(selected)
      callback?.(selected ? id : '')
    }
    web.on('select-bluetooth-device',(e,devices,callback) => {
      e.preventDefault()
      if (sd?.writing || !isPage(web.getURL()) || (piecar && !product.beginBluetooth())) return callback('')
      select = callback
      candidates = devices.filter(deviceMatches)
      send('機器',candidates)
    })
    ipcMain.on('決定',(e,id) => { if (trusted(e)) choose(id) })
    if (!piecar) require('./connection-log.cjs').installBluetoothLog({kind,win,ipcMain,trusted})
    require('./save-logs.cjs').install({kind,win,ipcMain,dialog,trusted,sdBusy:()=>!!sd?.writing})
    const product = features({win,web,ipcMain,send,trusted,pins,sdBusy:()=>!!sd?.writing})
    if (piecar) ipcMain.on('PieCarBT終了', event => {
      if (!trusted(event)) return
      choose('')
      cancelPairing()
      product.endBluetooth()
    })
    let closing = false
    win.on('close', e => {
      if (sd?.writing) { e.preventDefault(); return }
      if (product.beforeClose && !product.beforeClose()) { e.preventDefault(); return }
      if (closing || web.isDestroyed() || web.isCrashed()) return
      e.preventDefault()
      closing = true
      cancelPairing()
      send('終了前')
      choose('')
      product.dispose?.()
      setTimeout(() => { if (!win.isDestroyed()) win.destroy() },1150)
    })
    web.on('render-process-gone', () => { if (!sd?.writing) win.destroy() })
    win.on('closed', () => { choose(''); product.dispose?.() })
    win.on('blur', () => send('停止'))
    ipcMain.on('窓',(e,action) => {
      if (!trusted(e)) return
      if (action === '終了') win.close()
      if (action === '最小') win.minimize()
      if (action === '最大' && !panel.panelCollapsed) win.isMaximized() ? win.unmaximize() : win.maximize()
      if (action === '説明') shell.openPath(guide)
      if (action === 'Bluetooth設定' && process.platform === 'win32') {
        shell.openExternal('ms-settings:bluetooth').catch(() =>
          dialog.showErrorBox('設定を開けませんでした', 'Windows の設定から「Bluetooth とデバイス」を開いてください。'))
      }
      // リンク先は機種ごとの固定値だけを使い、画面から URL を受け取らない。
      const url = action === '組み立て' ? assemblyGuide : action === 'メーカー資料' ? manufacturerGuide : null
      if (url) {
        const name = action === '組み立て' ? '組み立てガイド' : 'メーカー資料'
        shell.openExternal(url).catch(() =>
          dialog.showErrorBox(name+'を開けませんでした', 'ブラウザーで次のページを開いてください。\n'+url))
      }
    })
    if (piecar || kind === 'tinybit') {
      ipcMain.handle(piecar ? 'PieCar速度' : 'Tinybit速度',(event,表示だけ)=>{
        if (!trusted(event)) throw Error('Invalid window')
        return require('./piecar-speed.cjs').readMotorPower(undefined,kind,表示だけ!==true)
      })
    }
    if (piecar) {
      sd = require('./sd-write.cjs').createSdWriter({kind,environment,win,dialog,shell,send,
        canPrepare:() => !closing && !select && !pairingTask && product.canPrepareSd?.(),
      })
      ipcMain.handle('PieCarSDドライブ', event => trusted(event) && sd.list())
      ipcMain.handle('PieCarSD書き込み', async (event,key) => {
        if (!trusted(event)) return false
        try { return await sd.write(key) }
        finally { if (!win.isDestroyed() && web.isCrashed() && !sd.writing) win.destroy() }
      })
    }
    const shown = new Promise(resolve => win.once('ready-to-show',()=>{win.show();resolve()}))
    await win.loadFile(entry,query ? {query} : undefined)
    await shown
    notifyLauncher({windowShown:true})
  }
}
module.exports = {startDesktop}
