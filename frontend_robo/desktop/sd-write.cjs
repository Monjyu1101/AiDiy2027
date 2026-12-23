const {spawn} = require('node:child_process')
const {randomUUID} = require('node:crypto')
const path = require('node:path')
const {createInterface} = require('node:readline')

const IMAGER = 'https://www.raspberrypi.com/software/'
const SHA = /^[a-f0-9]{64}$/
const size = bytes => (bytes / 1e9).toFixed(2) + ' GB'
const clean = value => String(value).replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').slice(0,100)

function runHelper(environment, args, progress) {
  return new Promise((resolve, reject) => {
    const python = path.join(environment, 'venv', 'Scripts', 'python.exe')
    const child = spawn(python, ['-I','-S','-B','-X','utf8',path.join(__dirname,'sd_card.py'),...args], {
      windowsHide:true, stdio:['ignore','pipe','ignore'],
    })
    let result
    const lines = createInterface({input:child.stdout})
    lines.on('line', line => {
      let data
      try { data = JSON.parse(line) } catch { return }
      if (data.phase) progress?.(data)
      else result = data
    })
    child.once('error', () => reject(Error('専用の Python を起動できません。該当機種の _setup.py を実行してください。')))
    child.once('close', code => {
      if (code === 0 && result) resolve(result)
      else reject(Error(result?.error || 'SD処理が中断されました。ドライブと実行環境を確認してください。'))
    })
  })
}

function createSdWriter({kind, environment, win, dialog, shell, send, canPrepare, platform = process.platform, run = runHelper}) {
  const direct = kind === 'piecar-direct'
  if (!direct && kind !== 'piecar') throw Error('PieCar 専用です。')
  const product = direct ? 'piecar_direct' : 'piecar_bt'
  const image = product + '.img'
  const note = direct ? 'イメージだけでは接続できません。初回設定は日本（JP）・11chで、模擬か実車を選べます。以前のPC認証情報は退避し、新しいカード用に切り替えます。' :
    '実機版は Pi の起動時に車輪が回ります。初回は車輪を浮かせてください。'
  const choices = new Map()
  let pending = false
  let writing = false
  const available = () => !win.isDestroyed() && canPrepare()
  const progress = ({phase, percent}) => {
    send('PieCarSD進捗', {phase,percent})
    const step = ['check','write','verify'].indexOf(phase)
    if (!win.isDestroyed()) win.setProgressBar(step < 0 ? 2 : (step + percent/100) / 3)
  }
  async function list() {
    if (pending || !available()) return false
    choices.clear()
    pending = true
    try {
      if (platform !== 'win32') {
        const {response} = await dialog.showMessageBox(win, {
          type:'info', title:'SD書き込み', message:'リモコンからのSD書き込みは Windows 用です。',
          detail:'Raspberry Pi Imager で ~/.aidiy/bin/' + product + '/' + image + ' を選んでください。\n' + note,
          buttons:['公式 Imager のページを開く','閉じる'], defaultId:1, cancelId:1,
        })
        if (response === 0) await shell.openExternal(IMAGER)
        return false
      }
      const data = await run(environment, ['list', product])
      if (data.image !== image || !Number.isSafeInteger(data.bytes) || data.bytes <= 0) throw Error('起動イメージを確認できません。')
      if (data.error || !SHA.test(data.sha)) {
        return {image, note, error:(data.error || '起動イメージを確認できません。') +
          '\nfrontend_robo/' + product + ' で python _build.py を実行してください。'}
      }
      const cards = data.cards.map(card => {
        if (!SHA.test(card.id) || !Number.isSafeInteger(card.bytes) || card.bytes <= 0 ||
            !Number.isInteger(card.number) || card.number < 0) throw Error('ドライブ情報を取得できません。')
        const key = randomUUID()
        const item = {key, drives:clean(card.drives), name:clean(card.name), number:card.number,
          size:size(card.bytes), small:card.bytes < data.bytes}
        if (!item.small) choices.set(key, {...item, id:card.id, sha:data.sha})
        return item
      })
      return {image, note, size:size(data.bytes), cards}
    } catch (error) {
      choices.clear()
      return {image, note, error:error.message}
    } finally { pending = false }
  }
  async function write(key) {
    // 画面は直近の一覧で発行した一時 ID だけを返す。パス、物理番号、コマンドは受け取らない。
    const card = choices.get(key)
    if (!card || pending || !available()) return false
    pending = true
    try {
      const {response} = await dialog.showMessageBox(win, {
        type:'warning', title:'SD書き込みの最終確認', noLink:true,
        message:card.drives + ' のカード全体を消去して書き込みますか？',
        detail:'ディスク ' + card.number + '　' + card.name + '　' + card.size + '\n' +
          '書き込むイメージ　' + image + '\n\n全パーティションのデータが失われます。元に戻せません。\n' + note,
        buttons:direct ? ['キャンセル','消去して初回設定まで行う','消去してイメージのみ書き込む'] :
          ['キャンセル','消去して書き込む'], defaultId:0, cancelId:0,
      })
      if (!(response === 1 || (direct && response === 2)) || !available()) return {cancelled:true}
      const setup = direct && response === 1
      let drive = false
      if (setup) {
        const choice = await dialog.showMessageBox(win, {
          type:'warning', title:'Wi-Fi Direct の初回設定', noLink:true,
          message:'センサーと走行のモードを選んでください',
          detail:card.drives + ' のカード全体を消去して設定します。起動・接続時は停止します。\n\n' +
            '実車は OSOYOO V4.0（Model X ＋ PWM HAT V1.0）専用です。配線とセンサーを確認し、初回は車輪を浮かせてください。\n' +
            '模擬では車載カメラと通信だけを確認でき、車輪は回りません。',
          buttons:['キャンセル','模擬・走行なし','実車・センサーと手動走行'],defaultId:0,cancelId:0,
        })
        if (![1,2].includes(choice.response) || !available()) return {cancelled:true}
        drive = choice.response === 2
      }
      choices.clear()
      writing = true
      const action = drive ? 'write-setup-drive' : setup ? 'write-setup' : 'write'
      const result = await run(environment, [action,product,card.id,card.sha], progress)
      if (result.done !== true) throw Error('読み戻しの完了を確認できません。')
      if (setup && (result.configured !== true || result.drive !== drive)) throw Error('初回設定の完了を確認できません。SDを再消去せずに「使い方」を確認してください。')
      return direct ? {done:true, configured:setup, drive} : {done:true}
    } catch (error) {
      choices.clear()
      return {error:error.message}
    } finally {
      pending = writing = false
      if (!win.isDestroyed()) win.setProgressBar(-1)
    }
  }
  return {list, write, get writing() { return writing }}
}
module.exports = {createSdWriter, runHelper}
