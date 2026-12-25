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
  const direct = kind === 'piecar-wifi'
  if (!direct && kind !== 'piecar') throw Error('PieCar 専用です。')
  const product = direct ? 'piecar_wifi' : 'piecar_bt'
  const image = product + '.img'
  const note = (direct ? 'このPCとのペアリングに必要な設定と認証情報を書き込みます（日本・チャンネル自動）。実車のセンサーと手動走行が有効になります。' : '') +
    '車両ブート時に少し車輪が動きます。微動が止まってから接続してください。接続時は車輪を停止したまま、前方距離計が左、右、中央に動きます。'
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
        if (direct) {
          await dialog.showMessageBox(win, {
            type:'info', title:'SD書き込み', message:'接続に使う Windows PC で SD を作成してください。',
            detail:note, buttons:['閉じる'], defaultId:0, cancelId:0,
          })
          return false
        }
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
      // 作成と再作成は別の操作。照合側の案内に通常ビルドの指示を重ねない。
      if (data.error) return {image, note, error:data.error}
      if (!SHA.test(data.sha)) {
        return {image, note, error:'起動イメージを確認できません。\nfrontend_robo/' + product +
          ' で python _build.py --check を実行してください。'}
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
          '書き込むイメージ　' + image + '\n\n全パーティションのデータが失われます。元に戻せません。\n' + note +
          (direct ? '\n以前のPC認証情報を退避し、新しいカード用に切り替えます。\n' +
            'OSOYOO V4.0（Model X ＋ PWM HAT V1.0）専用です。タイヤから手や配線を離してください。' : ''),
        buttons:['キャンセル','消去して書き込む'], defaultId:0, cancelId:0,
      })
      if (response !== 1 || !available()) return {cancelled:true}
      choices.clear()
      writing = true
      const action = direct ? 'write-setup-drive' : 'write'
      const result = await run(environment, [action,product,card.id,card.sha], progress)
      if (result.done !== true) throw Error('読み戻しの完了を確認できません。')
      if (direct && (result.configured !== true || result.drive !== true)) throw Error('実車用の初回設定の完了を確認できません。再消去や起動をせず「使い方」の初回設定を確認してください。')
      return direct ? {done:true, configured:true, drive:true} : {done:true}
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
