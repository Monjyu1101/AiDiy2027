// 本文・機器 ID・アドレスを送らず、処理段階と判定結果だけを端末内に保存する。
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')

function createLog(directory = path.join(os.homedir(),'.aidiy','logs','piecar')) {
  const name = 'PieCar-PC-' + new Date().toISOString().replace(/[:.]/g,'-') + '.log'
  const file = path.join(directory,name)
  const rows = []
  let writing = Promise.resolve(), created = false
  function report() { return 'AiDiy PieCar BT / PC / UTC\r\n'+rows.join('\r\n')+'\r\n' }
  function record(topic, value) {
    if (typeof topic !== 'string' || !/^(app|bluetooth|pairing|connect|error|write|notify|protocol|sensors|camera|pi|disconnect)$/.test(topic) ||
        typeof value !== 'string' || !/^[A-Za-z0-9 ._=/+-]{1,120}$/.test(value)) return
    rows.push(new Date().toISOString() + ' ' + topic + ' ' + value)
    if (rows.length > 300) rows.splice(1,1)
    // ファイル操作は GATT の応答待ち・停止処理から切り離す。
    writing = writing.then(async () => {
      if (!created) await fs.mkdir(directory,{recursive:true,mode:0o700})
      await fs.writeFile(file,report(),{encoding:'utf8',mode:0o600,flag:created?'w':'wx'})
      created = true
    }).catch(() => {}) // 書き込み不可でも画面からの保存は可能。
  }
  record('app',process.platform+' Electron '+(process.versions.electron || 'test'))
  return {record,report,file,flush:()=>writing}
}

function features({win,ipcMain,trusted}) {
  const {app,dialog} = require('electron')
  const log = createLog()
  ipcMain.on('PieCar記録',(event,topic,value) => {
    if (trusted(event)) log.record(topic,value)
  })
  let saving = false
  ipcMain.handle('PieCarログ保存', async event => {
    if (!trusted(event) || saving) return 'cancelled'
    saving = true
    try {
      const {canceled,filePath} = await dialog.showSaveDialog(win,{
        title:'PieCar の診断ログを保存',
        defaultPath:path.join(app.getPath('downloads'),path.basename(log.file,'.log')+'.txt'),
        filters:[{name:'テキスト',extensions:['txt']}]
      })
      if (canceled || !filePath) return 'cancelled'
      await fs.writeFile(filePath,log.report(),{encoding:'utf8',mode:0o600})
      return 'saved'
    } catch { return 'error' }
    finally { saving=false }
  })
}
module.exports = {features,createLog}
