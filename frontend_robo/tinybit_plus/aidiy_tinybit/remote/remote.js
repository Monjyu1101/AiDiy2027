const api = window.リモコン
const $ = id => document.getElementById(id)
const 操作 = [...document.querySelectorAll('[data-dir]')]
const 速度 = [...document.querySelectorAll('[data-speed]')]
const 回数ボタン = [...document.querySelectorAll('[data-count]')]
let ステップ数 = 1
let 本体 = null, 速さ = '1', 選択中 = false, 走行 = null, 探索期限
let 映像番号 = 0, 映像中 = false, 受信中 = false, 枚数, 開始時刻, 最終表示
const 名称 = { A:'前進', B:'後退', C:'左折', D:'右折', E:'左回転', F:'右回転' }
const キー = { ArrowUp:'A', ArrowDown:'B', ArrowLeft:'C', ArrowRight:'D',
  KeyW:'A', KeyS:'B', KeyA:'C', KeyD:'D', KeyQ:'E', KeyE:'F' }

function 案内(text, error=false) {
  delete $('message').dataset.pc
  $('message').textContent = text
  $('message').classList.toggle('error', error)
}

// 起動時だけ表示し、接続を取り消しても再表示しない。
const USB転送対応 = new URLSearchParams(window.location.search).get('usbTransfer') === '1'
const 転送期限 = USB転送対応 ? setTimeout(転送ボタンを隠す, 30000) : null
$('transfer').hidden = !USB転送対応
function 転送ボタンを隠す() {
  clearTimeout(転送期限)
  $('transfer').hidden = true
}
$('transfer').onclick = async () => {
  if (!USB転送対応 || $('transfer').hidden || 本体 || 選択中 || 受信中) return
  転送ボタンを隠す()
  $('connect').disabled = $('pcCheck').disabled = true
  案内('USB 書き込み画面を閉じると、リモコンに戻ります。')
  try {
    const 正常終了 = await api.プログラム転送()
    if (正常終了) 案内('書き込み画面を閉じました。Bluetooth で接続できます。')
    else 案内('書き込み画面を開けない場合は、Python と「かんたん起動.cmd」を確認してください。',true)
  } catch {
    案内('書き込み画面を開けません。「かんたん起動.cmd」をお試しください。',true)
  } finally {
    $('connect').disabled = $('pcCheck').disabled = false
  }
}

const 顔表示 = ['顔追跡オフ','5秒後に顔確認','顔を確認中','顔は左側','顔は中央','顔は右側']
function センサー表示() {
  const 状態 = 本体?.接続済 && 本体.顔対応 ? 顔表示[本体.顔状態] : null
  $('faceState').textContent = 状態 ? (外部選択 ? '車載・' : '') + 状態 : ''
  $('faceState').hidden = !状態
  $('activity').textContent = 走行 || (本体?.接続済 ? (本体.顔状態 >= 2 ? '顔追跡中' : '停止中') : '待機中')
  const 値 = 本体?.センサー値()
  $('distance').textContent = !値 ? (本体?.接続済 ? '未受信' : '—') :
    値.前方距離cm === null ? '測定不可' : 値.前方距離cm + ' cm'
  $('temperature').textContent = 値 ? 値.本体温度 + ' ℃' : '—'
  for (const [id, 色] of [['leftLine',値?.左ライン],['rightLine',値?.右ライン]]) {
    $(id).textContent = 色 || '—'
    if (色) $(id).dataset.color = 色
    else delete $(id).dataset.color
  }
}
setInterval(センサー表示, 200)
const 初期照明 = {種類:'照明',モード:'連動',色:'FF6600',明るさ:45,間隔:200}
let 現在照明 = 初期照明
let 応答待ち = null
let 演出期限
function 光の表示(値) {
  $('mode').value = 値.モード
  $('tint').value = '#'+値.色
  $('level').value = 値.明るさ
  $('period').value = 値.間隔
  $('levelOut').textContent = 値.明るさ+'%'
  $('periodOut').textContent = (値.間隔/1000).toFixed(1)+' 秒'
}
function 初期表示() {
  現在照明 = 初期照明
  光の表示(初期照明)
  $('hazard').setAttribute('aria-pressed','false')
  $('warnCm').value = 0
  $('warnSound').checked = false
}
function 結果表示(text,error=false) {
  $('fxResult').textContent = text
  if (!$('effects').open) 案内(text,error)
}
function 演出送信(指定) {
  if (走行 || !本体?.拡張 || !本体.接続済 || 応答待ち || !document.hasFocus()) return false
  const cmd = 演出命令(指定)
  if (!cmd) {
    結果表示('入力内容を確認してください。',true)
    return false
  }
  応答待ち = {指定,先頭:cmd[0]}
  結果表示('車体の応答を待っています…')
  演出期限 = setTimeout(() => {
    応答待ち = null
    結果表示('応答を確認できません。接続を確認してください。',true)
  },1600)
  if (!本体.演出を反映(指定)) {
    clearTimeout(演出期限)
    応答待ち = null
    結果表示('送信中です。少し待ってから操作してください。',true)
    return false
  }
  return true
}
function 演出確認(先頭) {
  if (応答待ち?.先頭 !== 先頭) return
  const {指定} = 応答待ち
  clearTimeout(演出期限)
  応答待ち = null
  if (指定.種類 === '照明') {
    現在照明 = 指定
    光の表示(指定)
    $('hazard').setAttribute('aria-pressed',String(指定.モード === 'ハザード'))
  }
  if (指定.種類 === '連動に戻す') 初期表示()
  結果表示('車体が受け付けました。'+(指定.モード || 指定.種類))
}
$('effectsOpen').onclick = () => {
  if (!本体?.拡張 || 走行) return
  停止(true)
  $('fxResult').textContent = '設定は接続中のみ有効です。'
  $('voicePanel').hidden = !本体.音声対応
  $('voiceOld').hidden = !!本体.音声対応
  音声状態(null,本体.起動音確認 === false ? '起動時の再生を確認できませんでした。「起動」を押してお試しください。' : '定型の声はすぐに鳴ります。')
  $('effects').showModal()
}
$('effectsClose').onclick = () => $('effects').close()
$('effectsStop').onclick = () => {
  if (音声処理) 音声中止()
  else 停止(true)
}
$('level').oninput = () => $('levelOut').textContent = $('level').value+'%'
$('period').oninput = () => $('periodOut').textContent = (+$('period').value/1000).toFixed(1)+' 秒'
$('swap').onchange = () => {
  if (!演出送信({種類:'左右反転',有効:$('swap').checked})) $('swap').checked = !$('swap').checked
}
$('sendLed').onclick = () => 演出送信({種類:'照明',モード:$('mode').value,色:$('tint').value.slice(1),
  明るさ:+$('level').value,間隔:+$('period').value})
$('hazard').onclick = () => 演出送信({...初期照明,モード:現在照明.モード === 'ハザード' ? '連動':'ハザード'})
$('sendWarn').onclick = () => 演出送信({種類:'距離警告',cm:$('warnCm').valueAsNumber,音:$('warnSound').checked})
$('sendText').onclick = () => 演出送信({種類:'文字',文字:$('marquee').value})
$('resetFx').onclick = () => 演出送信({種類:'連動に戻す'})
$('autoDots').onclick = () => 演出送信({種類:'表示連動'})
for (const btn of document.querySelectorAll('[data-tone]')) btn.onclick = () => 演出送信({種類:'効果音',番号:+btn.dataset.tone})
const 絵柄 = {笑顔:'0000001010000001000101110',泣き顔:'0000001010000000111010001',ハート:'0101011111111110111000100',空白:'0'.repeat(25)}
let 絵 = parseInt(絵柄.笑顔,2)
function 絵を描く() {
  Array.from($('dots').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(!!(絵 & (1<<(24-i))))))
}
for (let i=0;i<25;i++) {
  const b = document.createElement('button')
  b.setAttribute('aria-label',(Math.floor(i/5)+1)+' 行 '+(i%5+1)+' 列')
  b.onclick = () => { 絵 ^= 1<<(24-i); 絵を描く() }
  $('dots').append(b)
}
絵を描く()
for (const btn of document.querySelectorAll('[data-face]')) btn.onclick = () => {
  絵 = parseInt(絵柄[btn.dataset.face],2)
  絵を描く()
}
$('sendDots').onclick = () => 演出送信({種類:'絵',点:絵})

function 表示更新() {
  センサー表示()
  const ready = !!本体?.接続済
  $('fold').classList.toggle('online',ready)
  $('carState').textContent = ready ? '接続済み' : (本体 || 選択中) ? '接続中' : '未接続'
  $('carState').classList.toggle('live', ready)
  $('connect').classList.toggle('active', ready)
  $('connect').querySelector('span').textContent = ready ? 'Bluetooth を切断' : (本体 || 選択中) ? '接続を中止' : 'Bluetooth で接続'
  const 拡張画面 = !ready || 本体.拡張
  for (const id of ['effectsStop','pcStop']) $(id).disabled = !ready
  for (const id of ['effectsOpen','hazard']) {
    $(id).hidden = !拡張画面
    $(id).disabled = !ready || !!走行
  }
  for (const b of 操作) if (['L','M'].includes(b.dataset.dir)) b.hidden = 拡張画面
  操作.forEach(b => b.disabled = !ready)
}

let 音声処理 = null
function 音声状態(処理, 説明) {
  音声処理 = 処理
  $('voiceInput').disabled = !!処理
  $('voiceState').textContent = 説明
}
function 音声中止() {
  音声状態(null,'停止しました。')
  停止(true)
}
$('voiceStop').onclick = 音声中止
$('effects').addEventListener('close',()=>{ if (音声処理) 音声中止() })

async function 話す(指定) {
  const 車 = 本体
  if (音声処理 || 走行 || !車?.接続済 || !車.音声対応 || 応答待ち || !document.hasFocus()) return
  const 処理 = {}
  音声状態(処理,指定 === null ? '音声ファイルを選んでください。' : '音声を準備中…')
  try {
    let データ = 指定
    if (typeof 指定 !== 'number') {
      const 結果 = await api.音声準備(指定)
      if (音声処理 !== 処理 || 本体 !== 車) return
      if (!結果) return 音声状態(null,'選択を取り消しました。')
      if (結果.エラー) throw Error(結果.エラー)
      データ = 結果.データ
    }
    if (!$('effects').open || !document.hasFocus()) throw Error('画面を開き直してください。')
    $('voiceState').textContent = '本体へ送信中…'
    await 車.音声再生(データ,(済,全体)=>{
      $('voiceState').textContent = '転送中 '+Math.floor(済*100/全体)+'%　音声 '+(全体/100).toFixed(2)+' 秒'
    })
    if (音声処理 === 処理) 音声状態(null,'本体が再生を受け付けました。')
  } catch (err) {
    if (音声処理 === 処理) 音声状態(null,err.message)
  }
}
for (const b of document.querySelectorAll('[data-voice]')) b.onclick = () => 話す(+b.dataset.voice)
$('voiceSend').onclick = () => 話す($('speech').value.trim())
$('voiceFile').onclick = () => 話す(null)

const 運転 = new ステップ操作((cmd, 正常終了) => {
  if (cmd !== '0#') {
    画像世代++
    if (!document.hasFocus() || document.hidden || !本体?.接続済) return false
    if (受信中 && (!映像中 || performance.now() - 最終表示 > 950)) {
      案内('映像の更新を待っています。映像なしで操作する場合は「映像なし」を選んでください。',true)
      return false
    }
  }
  return 本体?.送る(cmd, 正常終了)
}, (dir, 現在, 合計, 休止) => {
  走行 = dir ? (休止 ? '休止' : 名称[dir]) + ' ' + 現在 + '/' + 合計 : null
  操作.forEach(b => b.classList.toggle('pressed',!休止 && b.dataset.dir === dir))
  表示更新()
})
let 画像世代 = 0
function 停止(force=false) { 画像世代++; 運転.停止(force) }
function 開始(dir) {
  if (dir === '0') return 停止(true)
  if (!本体?.接続済 || !document.hasFocus() || 走行 || document.querySelector('main').inert) return
  if (dir === 'L' || dir === 'M') { 本体.送る(dir+'#'); return }
  運転.実行(dir,速さ,ステップ数)
}

for (const btn of 操作) {
  btn.onpointerdown = e => {
    if (e.button === 0) 開始(btn.dataset.dir)
  }
  btn.onpointercancel = () => 停止()
  btn.oncontextmenu = e => e.preventDefault()
  btn.onclick = e => {
    if (e.detail === 0 && '0LM'.includes(btn.dataset.dir)) 開始(btn.dataset.dir)
  }
}
for (const btn of 速度) btn.onclick = () => {
  停止()
  速さ = btn.dataset.speed
  速度.forEach(b => b.setAttribute('aria-pressed',String(b===btn)))
}
for (const btn of 回数ボタン) btn.onclick = () => {
  停止()
  ステップ数 = Number(btn.dataset.count)
  回数ボタン.forEach(b => b.setAttribute('aria-pressed',String(b===btn)))
}
window.addEventListener('keydown',e => {
  if (e.code === 'Space' && e.target.closest?.('header button, #transfer') && !走行 && !本体?.接続済) return
  if ($('select').open) return
  if ($('effects').open || $('pcReport').open) {
    // 入力欄の空白・ボタンのキーボード操作は奪わない。Escape は既定の画面終了も行う。
    const 停止キー = e.code === 'Escape' ||
      e.code === 'Space' && !e.target.closest?.('input, textarea, select, button, summary, a, [contenteditable]')
    if (停止キー) {
      if (e.code === 'Space') e.preventDefault()
      if (!e.repeat) {
        if (音声処理) 音声中止()
        else 停止(true)
      }
    }
    return
  }
  if (e.target instanceof HTMLSelectElement && e.code !== 'Escape') return
  if (e.code === 'Space' || e.code === 'Escape') {
    e.preventDefault()
    if (!e.repeat) 停止(true)
    return
  }
  if (e.target instanceof HTMLInputElement || e.ctrlKey || e.altKey || e.metaKey || !キー[e.code]) return
  e.preventDefault()
  if (!e.repeat) 開始(キー[e.code])
})
window.addEventListener('blur',() => 停止())
document.addEventListener('visibilitychange',() => {
  if (document.hidden) { 停止(); 映像解放(); 待機表示() }
  else 映像開始()
})
api.停止(() => {
  if (音声処理 && 本体?.音声) 音声中止()
  else 停止(true)
})
api.終了前(() => { 映像解放(); 切断('停止・消灯して終了します。') })
document.querySelectorAll('[data-window]').forEach(btn => btn.onclick = () => { 停止(); api.窓(btn.dataset.window) })

function 選ぶ(id) {
  clearTimeout(探索期限)
  $('select').close()
  api.機器選択(id)
}
api.機器一覧(list => {
  if (!選択中 || !$('select').open || !list.length) return
  if ($('devices').dataset.list === JSON.stringify(list)) return
  $('devices').dataset.list = JSON.stringify(list)
  $('devices').replaceChildren(...list.map(device => {
    const b = document.createElement('button')
    b.textContent = device.deviceName + '  ·  ' + device.deviceId.slice(-5)
    b.onclick = () => 選ぶ(device.deviceId)
    return b
  }))
})
$('cancel').onclick = () => 選ぶ('')
$('select').oncancel = e => { e.preventDefault(); 選ぶ('') }

function 切断(text, error=false, 通常切断=false) {
  clearTimeout(演出期限)
  応答待ち = null
  音声処理 = null
  $('effects').close()
  初期表示()
  $('swap').checked = false
  const old = 本体
  const 追跡継続 = 通常切断 && old?.自動追跡 && !走行 && old.顔状態 > 0
  停止(!追跡継続)
  本体 = null
  映像解放()
  待機表示()
  if (old) $('connect').disabled = true
  if (old) old.切断する(追跡継続).then(ok => {
    if (本体 || 選択中 || error) return
    if (ok === true) 案内(追跡継続 ? 'Bluetooth を切断しました。映像を受信していると、約5秒後から顔追跡で回転することがあります。本体 A で停止します。' : '停止と前照灯の消灯を車体が受け付け、Bluetooth を切断しました。')
    if (ok === false) 案内('消灯の応答を確認できません。白い前照灯が残る場合は車体の電源を切ってください。',true)
  }).finally(() => { $('connect').disabled = false })
  表示更新()
  案内(text,error)
}
$('connect').onclick = async () => {
  if ($('connect').disabled) return
  転送ボタンを隠す()
  if (本体) return 切断('Bluetooth の接続を終了しました。',false,true)
  if (選択中) return 選ぶ('')
  if (!navigator.bluetooth) return 案内('この環境で Bluetooth を利用できません。Windows の Bluetooth 設定を確認してください。',true)
  選択中 = true
  表示更新()
  $('devices').dataset.list = ''
  $('devices').textContent = '近くの micro:bit を探しています…'
  $('select').showModal()
  let timeout = false
  探索期限 = setTimeout(() => { timeout = true; 選ぶ('') },30000)
  let device
  try {
    device = await navigator.bluetooth.requestDevice({
      filters: [{namePrefix:'BBC micro:bit'}, {namePrefix:'micro:bit'}, {services:[UART]}],
      optionalServices:[UART]
    })
  } catch (e) {
    案内(timeout ? '見つかりません。機体の電源、複合版の書き込み、PC の Bluetooth 設定を確認してください。' :
      e.name === 'NotFoundError' ? '機器が選択されませんでした。' : 'Bluetooth を使えません。PC の設定で Bluetooth をオンにしてください。',true)
    return
  } finally {
    clearTimeout(探索期限)
    $('select').close()
    選択中 = false
    表示更新()
  }
  const この車 = new 車体(msg => { if (本体 === この車) 切断(msg,true) }, key => { if (本体 === この車) 演出確認(key) }, 原因 => {
    if (本体 !== この車) return
    運転.境界で中断()
    const 検出 = 原因 === '前方接近' ? '前方 2 cm 以内に物を検出しました。' : '黒い境界を検出しました。'
    案内(検出+'残りの動作を取り消しました。車体と周囲を確認してください。',true)
  })
  本体 = この車
  表示更新()
  案内('リモコン複合版からの応答を待っています。')
  const timer = setTimeout(() => { if (本体===この車) 切断('接続がタイムアウトしました。機体の電源を確認してください。',true) },18500)
  try {
    await この車.接続(device, msg => { if (本体 === この車) 案内(msg) })
    if (本体 !== この車) return
    $('swap').checked = この車.拡張
    案内(この車.顔対応 ? '5秒間操作がないと顔を確認し、顔の方向に短く回ります。自動回転を止めるには「停止」を押します。' : device.name + (この車.拡張 ? ' に接続しました。前照灯は自動点灯します。「光と音」で設定できます。' : ' に接続しました。光と音には新版の書き込みが必要です。'))
    表示更新()
    映像開始()
  } catch (e) {
    if (本体===この車) 切断(/複合版|ウィンカー/.test(e.message) ? e.message : 'Bluetooth の接続準備に失敗しました。機体の電源と、ほかの端末が接続していないかを確認してください。',true)
  } finally { clearTimeout(timer) }
}

const 外部入力 = new 外部カメラ($('pcFeed'),navigator.mediaDevices)
const JPEG変換 = 画像変換器($('pcFeed'))
let 外部選択 = false, 映像なし = true, 一覧番号 = 0, 表示期限, decoding = null

async function 機器更新() {
  if (!外部選択) return
  const id = ++一覧番号
  const devices = await 外部入力.一覧().catch(()=>[])
  if (!外部選択 || id !== 一覧番号) return
  const el = $('pcDevice')
  const selected = el.value
  const options = devices.map((d,i)=>new Option(d.label || 'カメラ '+(i+1),d.deviceId))
  el.replaceChildren(new Option('既定のカメラ',''),...options)
  if (devices.some(d=>d.deviceId===selected)) el.value = selected
}
navigator.mediaDevices?.addEventListener('devicechange',機器更新)

function 映像解放() {
  const 車載受信 = !外部選択 && 受信中
  映像番号++
  clearTimeout(表示期限)
  decoding = null
  受信中 = 映像中 = false
  if (車載受信) api.映像(映像番号,null)
  外部入力.閉じる()
  プレビュー消去()
}
function 映像終了(msg) {
  停止()
  映像解放()
  待機表示(msg)
}
function プレビュー消去() {
  $('feed').hidden = $('fps').hidden = true
  $('pcFeed').dataset.waiting = ''
  $('feed').removeAttribute('src')
}
function 待機表示(msg, state='未接続') {
  $('placeholder').hidden = false
  $('videoMessage').textContent = msg || (映像なし ? '映像なし' :
    外部選択 ? 'Bluetooth 接続後に外部カメラを表示' : '車載カメラは Wi-Fi で接続')
  $('videoState').textContent = state
  $('videoState').classList.remove('live')
  $('videoHint').hidden = 外部選択 || 映像なし
  $('pcHint').hidden = !外部選択
}

function 入力切替(source) {
  const pc = source === 'pc', off = source === 'off'
  if (pc !== 外部選択 || off !== 映像なし) {
    停止()
    映像解放()
    外部選択 = pc
    映像なし = off
    $('product').hidden = pc || off
    $('pcExamples').hidden = !pc
    $('onboard').setAttribute('aria-pressed',String(!pc && !off))
    $('pc').setAttribute('aria-pressed',String(pc))
    $('noCamera').setAttribute('aria-pressed',String(off))
    $('ipLabel').hidden = $('ip').hidden = pc || off
    $('pcLabel').hidden = $('pcDevice').hidden = !pc
    待機表示()
    機器更新()
  }
  映像開始()
}
$('onboard').onclick = () => 入力切替('onboard')
$('pc').onclick = () => 入力切替('pc')
$('noCamera').onclick = () => 入力切替('off')

function 描画通知(時刻) {
  $('placeholder').hidden = true
  $('videoState').textContent = '受信中'
  $('videoState').classList.add('live')
  最終表示 = 時刻
  映像中 = true
  clearTimeout(表示期限)
  const id = 映像番号
  表示期限 = setTimeout(() => {
    if (id !== 映像番号) return
    停止()
    映像中 = false
    プレビュー消去()
    待機表示('次の画像を待っています','画像待ち')
    開始時刻 = performance.now()
    枚数 = 0
  },3500)
  枚数++
  if (時刻 - 開始時刻 >= 1000) {
    $('fps').hidden = false
    $('fps').textContent = Math.round(1000 * 枚数 / (時刻 - 開始時刻)) + ' fps'
    開始時刻 = 時刻
    枚数 = 0
  }
}

async function 外部画像(id,時刻) {
  if (id !== 映像番号 || !受信中 || !外部選択) return
  if (!映像中) 機器更新()
  delete $('pcFeed').dataset.waiting
  描画通知(時刻)
  const 車 = 本体, 世代 = 画像世代
  if (!車?.接続済 || 走行 || document.hidden) return
  const 値 = 車.センサー値(時刻)
  try {
    const jpeg = await JPEG変換(時刻)
    if (jpeg && id === 映像番号 && 世代 === 画像世代 && 車 === 本体 && 車.接続済 && performance.now()-時刻 < 950)
      運転.受信(jpeg,時刻,値,'外部カメラ')
  } catch {
    if (id === 映像番号) 映像終了('外部カメラの画像を読み取れませんでした。')
  }
}

function 映像開始() {
  if (映像なし || 受信中 || !本体?.接続済 || document.hidden) return
  転送ボタンを隠す()
  受信中 = true
  $('videoState').textContent = '接続中'
  $('videoMessage').textContent = (外部選択 ? '外部カメラ' : '車載カメラ')+'に接続しています…'
  枚数 = 0
  開始時刻 = performance.now()
  const id = ++映像番号
  $('pcFeed').dataset.waiting = ''
  if (外部選択) {
    外部入力.開く($('pcDevice').value,時刻=>外部画像(id,時刻),msg=>{
      if (id === 映像番号) 映像終了(msg)
    })
  } else api.映像(id,$('ip').value.trim())
}
function 設定反映() {
  if (映像なし) return
  if (受信中) { 停止(); 映像解放() }
  映像開始()
}
$('camera').onsubmit = e => e.preventDefault()
$('ip').onchange = () => { if (!外部選択) 設定反映() }
$('pcDevice').onchange = () => { if (外部選択) 設定反映() }
window.addEventListener('pagehide',映像解放)
api.映像エラー((id,msg) => { if (id===映像番号) 映像終了(msg) })
api.画像(async (id,bytes,受信日時) => {
  if (id !== 映像番号 || decoding === id || 外部選択 || !受信中) return
  const 受信時刻 = performance.now() - (Date.now() - 受信日時)
  const 受信元 = 本体, 世代 = 画像世代
  const センサー = 受信元?.センサー値(受信時刻)
  decoding = id
  const url = URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}))
  const img = new Image()
  img.src = url
  try {
    await img.decode()
    if (id!==映像番号 || performance.now() - 受信時刻 > 950) return
    $('feed').src = url
    $('feed').hidden = false
    描画通知(受信時刻)
    if (本体?.接続済 && 受信元 === 本体 && 世代 === 画像世代) 運転.受信(bytes,受信時刻,センサー,'車載カメラ')
  } catch { if (id===映像番号) 映像終了('映像を読み取れませんでした。') }
  finally { if (decoding === id) decoding = null; setTimeout(() => URL.revokeObjectURL(url), 1000) }
})
表示更新()
