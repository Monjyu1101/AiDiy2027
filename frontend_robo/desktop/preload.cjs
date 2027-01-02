const { contextBridge, ipcRenderer } = require('electron')
const 受信 = key => fn => {
  const listener = (_, ...args) => fn(...args)
  ipcRenderer.on(key, listener)
  return () => { ipcRenderer.removeListener(key, listener) }
}
const piecar = process.argv.includes('--robo-product=piecar')
if (piecar) ipcRenderer.on('wifi:decodeSpeech', async (event, bytes) => {
  const [port] = event.ports
  if (!port) return
  try {
    const audio = new OfflineAudioContext(1, 1, 16000)
    const decoded = await audio.decodeAudioData(bytes)
    if (decoded.sampleRate !== 16000 || !decoded.numberOfChannels) throw Error('音声形式エラー')
    const count = Math.min(decoded.length, 12 * 16000)
    const channels = Array.from({length:decoded.numberOfChannels}, (_,i) => decoded.getChannelData(i))
    const pcm = new DataView(new ArrayBuffer(count * 2))
    for (let i=0; i<count; i++) {
      let sample = 0
      for (const channel of channels) sample += channel[i]
      const value = Math.round(sample / channels.length * 32768)
      pcm.setInt16(i * 2, Math.max(-32768, Math.min(32767, value)), true)
    }
    // MessagePortMain では転送リストの ArrayBuffer を受け取れないので、構造化クローンで返す。
    port.postMessage(pcm.buffer)
  } catch { port.postMessage(null) }
  finally { port.close() }
})
if (piecar) contextBridge.exposeInMainWorld('piecar', {
  connect: (recover=false,camera=true,mic=true,wheels=true,preferences) => ipcRenderer.invoke('wifi:connect',recover===true,camera===true,mic===true,wheels===true,preferences),
  wheels: enabled => ipcRenderer.invoke('wifi:wheels',enabled),
  media: (device,enabled) => ipcRenderer.invoke('wifi:media',device,enabled),
  disconnect: () => ipcRenderer.invoke('wifi:disconnect'),
  接続進捗: 受信('wifi:progress'),
  音声受信: 受信('wifi:audio'),
  btProof: challenge => ipcRenderer.invoke('wifi:btProof',challenge),
  btLog: (stage,value) => ipcRenderer.send('piecar:btLog',stage,value),
  frame: after => ipcRenderer.invoke('wifi:frame', after), shown: id => ipcRenderer.invoke('wifi:shown', id),
  preference: (key,value) => ipcRenderer.invoke('wifi:preference',key,value),
  pilot: (enabled,holdOnly=false,gestures=true,audioMode,follow=true) => ipcRenderer.invoke('wifi:pilot',enabled,holdOnly===true,gestures===true,audioMode,follow===true),
  echo: enabled => ipcRenderer.invoke('wifi:echo',enabled),
  follow: enabled => ipcRenderer.invoke('wifi:follow',enabled),
  gesture: enabled => ipcRenderer.invoke('wifi:gesture',enabled),
  audioMode: (mode,preferenceOnly=false) => ipcRenderer.invoke('wifi:audioMode',mode,preferenceOnly===true),
  autonomyAvailable: () => ipcRenderer.invoke('wifi:autonomyAvailable'),
  ask: (text,autonomous) => ipcRenderer.invoke('wifi:ask',text,autonomous),
  依頼結果: 受信('wifi:pilotReport'),
  repeat: enabled => ipcRenderer.invoke('wifi:repeat',enabled),
  pauseRepeat: () => ipcRenderer.invoke('wifi:pauseRepeat'),
  反復状態: 受信('wifi:repeatState'),
  codexReview: () => ipcRenderer.invoke('wifi:codexReview'),
  codexResolve: (id,accept) => ipcRenderer.invoke('wifi:codexResolve',id,accept),
  getLogs: () => ipcRenderer.invoke('wifi:getLogs'),
  testSpeaker: () => ipcRenderer.invoke('wifi:testSpeaker'),
  saveLogs: rows => ipcRenderer.invoke('robo:saveLogs',rows),
  initialize: () => ipcRenderer.invoke('wifi:initialize'),
  moduleStatus: device => ipcRenderer.invoke('wifi:moduleStatus',device),
  updateModule: device => ipcRenderer.invoke('wifi:updateModule',device),
  removeModule: (device,expected) => ipcRenderer.invoke('wifi:removeModule',device,expected),
  status: () => ipcRenderer.invoke('wifi:status'), command: cmd => ipcRenderer.invoke('wifi:command', cmd),
})
contextBridge.exposeInMainWorld('リモコン', {
  ログ保存: rows => ipcRenderer.invoke('robo:saveLogs',rows),
  ...(piecar ? {
    SDドライブ: () => ipcRenderer.invoke('PieCarSDドライブ'),
    SD書き込み: key => ipcRenderer.invoke('PieCarSD書き込み',key),
    SD進捗: 受信('PieCarSD進捗'),
  } : {}),
  ...(process.argv.includes('--robo-product=tinybit') ? {
    ...(process.platform==='win32'?{
      本体登録: () => ipcRenderer.invoke('tinybit認証'),
      接続確認終了: () => ipcRenderer.send('tinybit接続確認終了'),
    }:{}),
    Tinybit速度: 表示だけ => ipcRenderer.invoke('Tinybit速度',表示だけ===true),
    プログラム転送: () => ipcRenderer.invoke('プログラム転送'),
    PC環境: ip => ipcRenderer.invoke('PC環境',ip),
    音声準備: 文章 => ipcRenderer.invoke('音声準備',文章),
    映像: (id,ip) => ipcRenderer.send('カメラ',id,ip),
    画像: 受信('画像'), 映像エラー: 受信('映像エラー'),
  } : {}),
  ...(process.argv.includes('--robo-product=esp32dsp') ? {
    ...(process.platform==='win32'?{
      本体登録: () => ipcRenderer.invoke('esp32dsp認証'),
      USB一覧: () => ipcRenderer.invoke('esp32dspUSB一覧'),
      プログラム転送: port => ipcRenderer.invoke('esp32dspUSB転送',port),
      USB進捗: 受信('esp32dspUSB進捗'),
      USB変更: 受信('esp32dspUSB変更'),
    }:{}),
    本体更新案内: 受信('esp32dsp本体更新案内'),
    接続確認終了: () => ipcRenderer.send('esp32dsp接続確認終了'),
    内蔵フォント: () => ipcRenderer.invoke('esp32dsp内蔵フォント'),
    表示復元: () => ipcRenderer.invoke('esp32dsp表示復元'),
    表示保存: value => ipcRenderer.invoke('esp32dsp表示保存',value),
  } : {}),
  窓: action => ipcRenderer.send('窓',action),
  ...(!piecar ? {BT記録: (stage,value) => ipcRenderer.send('BT記録',stage,value)} : {}),
  Bluetooth確認: () => ipcRenderer.invoke('Bluetooth確認'),
  ...(process.platform === 'win32' ? {Bluetooth設定: () => ipcRenderer.send('窓','Bluetooth設定')} : {}),
  ...(piecar ? {
    PieCar速度: 表示だけ => ipcRenderer.invoke('PieCar速度',表示だけ===true),
    PieCar登録確認: () => ipcRenderer.invoke('PieCar登録確認'),
    ...(process.platform === 'win32' ? {
      PieCar認証: () => ipcRenderer.invoke('PieCar認証'),
      PieCar認証中止: () => ipcRenderer.send('PieCar認証中止')
    } : {}),
    PieCarBT終了: () => ipcRenderer.send('PieCarBT終了'),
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
