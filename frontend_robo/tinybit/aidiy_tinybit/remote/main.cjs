const path = require('node:path')
const {dialog} = require('electron')
const {startDesktop} = require('../../../desktop/main.cjs')
const {書込ツール,環境確認} = require('./environment.cjs')
const {音声準備} = require('./voice.cjs')
const {カメラ開始} = require('./camera.cjs')
const {TINYBIT_NAME} = require('./ble.js')

const USB転送対応 = process.platform === 'win32'
startDesktop({
  title:'AiDiy Tiny:bit Plus Control', kind:'tinybit', appDir:__dirname,
  environment:path.resolve(__dirname,'../../.tinybit'),
  guide:path.resolve(__dirname,'../_index.html'), query:{usbTransfer:USB転送対応?'1':'0'},
  deviceMatches:device => device.deviceName === TINYBIT_NAME,
  features
})

function features({win,ipcMain,send,trusted,pins}) {
  let 終了
  ipcMain.on('カメラ', (e, id, ip) => {
    if (!trusted(e)) return
    終了?.()
    終了 = null
    if (ip == null) return
    try {
      終了 = カメラ開始(ip,
        frame => send('画像', id, frame, Date.now()),
        msg => send('映像エラー', id, msg))
    } catch (err) { send('映像エラー',id,err.message) }
  })
  let 転送画面中 = false
  ipcMain.handle('PC環境', (e,ip) => {
    if (!trusted(e) || 転送画面中) return null
    return 環境確認(ip)
  })
  ipcMain.handle('プログラム転送', async e => {
    if (!USB転送対応 || !trusted(e) || 転送画面中) return false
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
    if (!trusted(e) || 変換中) return {エラー:'音声を準備中です。'}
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
  return {
    beforeClose() {
      if (!転送画面中) return true
      dialog.showMessageBox(win,{message:'先に USB 書き込み画面を閉じてください。転送中は完了までお待ちください。'})
      return false
    },
    dispose() { 終了?.(); 終了 = null }
  }
}
