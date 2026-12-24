const { contextBridge, ipcRenderer } = require('electron')
const 受信 = key => fn => ipcRenderer.on(key, (_, ...args) => fn(...args))
const direct = process.argv.includes('--robo-product=piecar-direct')
if (direct) contextBridge.exposeInMainWorld('piecar', {
  connect: () => ipcRenderer.invoke('wifi:connect'), disconnect: () => ipcRenderer.invoke('wifi:disconnect'),
  frame: after => ipcRenderer.invoke('wifi:frame', after), shown: id => ipcRenderer.invoke('wifi:shown', id),
  status: () => ipcRenderer.invoke('wifi:status'), command: cmd => ipcRenderer.invoke('wifi:command', cmd),
})
contextBridge.exposeInMainWorld('リモコン', {
  ...(direct || process.argv.includes('--robo-product=piecar') ? {
    SDドライブ: () => ipcRenderer.invoke('PieCarSDドライブ'),
    SD書き込み: key => ipcRenderer.invoke('PieCarSD書き込み',key),
    SD進捗: 受信('PieCarSD進捗'),
  } : {}),
  ...(process.argv.includes('--robo-product=tinybit') ? {
    プログラム転送: () => ipcRenderer.invoke('プログラム転送'),
    PC環境: ip => ipcRenderer.invoke('PC環境',ip),
    音声準備: 文章 => ipcRenderer.invoke('音声準備',文章),
    映像: (id,ip) => ipcRenderer.send('カメラ',id,ip),
    画像: 受信('画像'), 映像エラー: 受信('映像エラー'),
  } : {}),
  ...(process.argv.includes('--robo-product=esp32dsp') ? {
    ペアリング開始: 受信('esp32dspペアリング開始'),ペアリング終了: 受信('esp32dspペアリング終了'),
    ペアリング応答: (id,pin) => ipcRenderer.send('esp32dspペアリング応答',id,pin),
    表示復元: () => ipcRenderer.invoke('esp32dsp表示復元'),
    表示保存: value => ipcRenderer.invoke('esp32dsp表示保存',value),
  } : {}),
  窓: action => ipcRenderer.send('窓',action),
  Bluetooth確認: () => ipcRenderer.invoke('Bluetooth確認'),
  ...(process.platform === 'win32' ? {Bluetooth設定: () => ipcRenderer.send('窓','Bluetooth設定')} : {}),
  ...(process.argv.includes('--robo-product=piecar') ? {
    PieCar速度: () => ipcRenderer.invoke('PieCar速度'),
    PieCar登録確認: () => ipcRenderer.invoke('PieCar登録確認'),
    ...(process.platform === 'win32' ? {
      PieCar認証: () => ipcRenderer.invoke('PieCar認証'),
      PieCar認証中止: () => ipcRenderer.send('PieCar認証中止')
    } : {}),
    PieCar記録: (topic,value) => ipcRenderer.send('PieCar記録',topic,value),
    PieCarログ保存: () => ipcRenderer.invoke('PieCarログ保存')
  } : {}),
  機器選択: id => ipcRenderer.send('決定',id),
  機器一覧: 受信('機器'),
  停止: 受信('停止'), 終了前: 受信('終了前'), 最大化: 受信('最大化'),
  pinState: () => ipcRenderer.invoke('タイトル操作','固定状態'),
  togglePin: () => ipcRenderer.invoke('タイトル操作','固定切替'),
  collapsePanel: value => ipcRenderer.invoke('タイトル操作','折り畳み',value),
  beginWindowMove: () => ipcRenderer.invoke('タイトル操作','移動開始'),
  moveWindow: token => ipcRenderer.invoke('タイトル操作','移動',token),
  endWindowMove: token => ipcRenderer.invoke('タイトル操作','移動終了',token)
})
