const { app, BrowserWindow, ipcMain, screen, shell, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const { 書込ツール, 環境確認 } = require('./environment.cjs')
const { 音声準備 } = require('./voice.cjs')
const { カメラ開始 } = require('./camera.cjs')
const { createWindowPins } = require('./デスクトップ/最前面ピン.cjs')
const { attachNativeWindowMove } = require('./デスクトップ/長押し窓移動.cjs')

const {createPanelCollapse} = require('./デスクトップ/パネル折り畳み.cjs')
const {createCodeDrag} = require('./デスクトップ/code-drag.cjs')

app.setName('AiDiy Tiny:bit Plus Control')
const 専用環境 = path.resolve(__dirname,'../../.tinybit')
const 起動印 = path.join(専用環境,'running')
const プロファイル = path.join(専用環境,'profile')
fs.mkdirSync(プロファイル,{recursive:true})
app.setPath('userData',プロファイル)
app.commandLine.appendSwitch('enable-web-bluetooth')
const pins = createWindowPins()
let win
if (!app.requestSingleInstanceLock()) app.quit()
else {
  fs.writeFileSync(起動印,String(process.pid),'utf8')
  app.on('will-quit', () => fs.rmSync(起動印,{force:true}))
  app.on('second-instance', () => { win?.restore(); win?.focus() })
  app.whenReady().then(開く)
}
app.on('window-all-closed', () => app.quit())

function 開く() {
  const {width, height} = screen.getPrimaryDisplay().workAreaSize
  win = new BrowserWindow({
    width: Math.min(1190,width), height: Math.min(790,height),
    minWidth: 750, minHeight: 600, frame: false, show: false, backgroundColor: '#101722',
    title: app.getName(), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname,'preload.cjs'), sandbox: true,
      nodeIntegration: false, contextIsolation: true, backgroundThrottling: true }
  })
  const web = win.webContents
  web.setWindowOpenHandler(() => ({action:'deny'}))
  web.on('will-navigate', e => e.preventDefault())
  pins.register(win)
  attachNativeWindowMove(win,screen,'tinybit')
  const 送信 = (key,...args) => { if (!web.isDestroyed()) web.send(key,...args) }
  const panel = {window:win,kind:'tinybit',revision:0}
  const 折り畳み = createPanelCollapse({trustedEvent:()=>panel})
  const 移動 = createCodeDrag({screen,trustedEvent:()=>null}).forRecord(panel)
  ipcMain.handle('タイトル操作',(e,action,value) => {
    if (e.sender !== web || e.senderFrame !== web.mainFrame) return false
    switch (action) {
      case '固定状態': return pins.state(win)
      case '固定切替': return pins.toggle(win)
      case '折り畳み': return 折り畳み(e,value)
      case '移動開始': return 移動.begin()
      case '移動': return typeof value === 'string' && 移動.move(value)
      case '移動終了': if (typeof value === 'string') 移動.end(value); return true
    }
    return false
  })
  win.on('maximize',()=>送信('最大化',true))
  win.on('unmaximize',()=>送信('最大化',false))
  web.on('did-finish-load',()=>送信('最大化',win.isMaximized()))
  let 選択, 機器 = [], 終了
  function 決定(id) {
    const fn = 選択
    選択 = null
    const 登録済み = 機器.some(x => x.deviceId === id)
    機器 = []
    fn?.(登録済み ? id : '')
  }
  web.on('select-bluetooth-device', (e, list, callback) => {
    e.preventDefault()
    選択 = callback
    機器 = list.filter(x => /micro:bit/i.test(x.deviceName))
    送信('機器', 機器)
  })
  ipcMain.on('決定', (_, id) => 決定(id))
  ipcMain.on('カメラ', (_, id, ip) => {
    終了?.()
    終了 = null
    if (ip == null) return
    try {
      終了 = カメラ開始(ip,
        frame => 送信('画像', id, frame, Date.now()),
        msg => 送信('映像エラー', id, msg))
    } catch (err) { 送信('映像エラー',id,err.message) }
  })
  let 転送画面中 = false
  ipcMain.handle('PC環境', (e,ip) => {
    if (e.sender !== web || e.senderFrame !== web.mainFrame || 転送画面中) return null
    return 環境確認(ip)
  })
  const USB転送対応 = process.platform === 'win32'
  ipcMain.handle('プログラム転送', async e => {
    if (!USB転送対応 || e.sender !== web || e.senderFrame !== web.mainFrame || 転送画面中) return false
    転送画面中 = true
    // 最前面固定したリモコンの後ろに USB の確認画面が隠れないようにする。
    const 固定中 = pins.state(win).pinned
    if (固定中) win.minimize()
    try {
      return (await 書込ツール('--remote')).成功
    } finally {
      転送画面中 = false
      if (固定中 && !win.isDestroyed() && win.isMinimized()) win.restore()
    }
  })
  let 変換中 = false
  ipcMain.handle('音声準備',async (e,文章) => {
    if (e.sender !== web || 変換中) return {エラー:'音声を準備中です。'}
    変換中 = true
    try {
      if (文章 === null) {
        const result = await dialog.showOpenDialog(win,{title:'4 秒以内の音声を選択',properties:['openFile'],
          filters:[{name:'音声',extensions:['wav','mp3']}]})
        if (result.canceled) return null
        return await 音声準備({ファイル:result.filePaths[0]})
      }
      if (typeof 文章 !== 'string' || !文章.trim() || 文章.length > 40) return {エラー:'1〜40 文字で入力してください。'}
      return await 音声準備({文章})
    } finally { 変換中 = false }
  })
  let 閉じる = false
  win.on('close', e => {
    if (転送画面中) {
      e.preventDefault()
      dialog.showMessageBox(win,{message:'先に USB 書き込み画面を閉じてください。転送中は完了までお待ちください。'})
      return
    }
    if (閉じる || web.isDestroyed() || web.isCrashed()) return
    e.preventDefault()
    閉じる = true
    送信('終了前')
    決定('')
    終了?.()
    setTimeout(() => { if (!win.isDestroyed()) win.destroy() }, 1150)
  })
  web.on('render-process-gone', () => win.destroy())
  win.on('closed', () => 終了?.())
  win.on('blur', () => 送信('停止'))
  ipcMain.on('窓', (_, action) => {
    if (action === '終了') win.close()
    if (action === '最小') win.minimize()
    if (action === '最大' && !panel.panelCollapsed) win.isMaximized() ? win.unmaximize() : win.maximize()
    if (action === '説明') shell.openPath(path.resolve(__dirname,'../_index.html'))
  })
  win.once('ready-to-show', () => win.show())
  win.loadFile(path.join(__dirname,'index.html'), {query:{usbTransfer: USB転送対応 ? '1' : '0'}})
}
