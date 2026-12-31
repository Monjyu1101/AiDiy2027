const api = window.リモコン
const $ = id => document.getElementById(id)
const 操作 = [...document.querySelectorAll('[data-dir]')]
const 速度 = [...document.querySelectorAll('[data-speed]')]
const 復旧 = createRoboBluetoothReconnect()
const 接続記録 = (段階,値) => api.BT記録?.(段階,値)
let 復旧中 = false, ログ取得中 = false, 登録中止
let 本体 = null, 速さ = '1', 選択中 = false, 操縦 = null, 機器選択中
let タイヤ = true, タイヤ変更中 = false
const タイヤ欄 = $('wheels-enabled')
タイヤ欄.onchange = async event => {
  if (!event.isTrusted || タイヤ欄.disabled || !document.hasFocus() || document.hidden) return 表示更新()
  const 車 = 本体
  タイヤ = タイヤ欄.checked
  if (!車?.接続済) return 表示更新()
  タイヤ変更中 = true
  表示更新()
  try {
    await 車.タイヤを設定(タイヤ)
    if (車 === 本体) 案内(タイヤ ? '次の操縦からタイヤを駆動します。' : '車体側でタイヤの駆動を止めました。')
  } catch {
    if (車 === 本体) {
      タイヤ = false
      切断('タイヤの応答がないため切断します。本体の停止を確認してください。', true)
    }
  } finally {
    タイヤ変更中 = false
    表示更新()
  }
}
let 無線の問題 = null, 無線確認中 = false
let 映像番号 = 0, 映像中 = false, 受信中 = false, 枚数, 開始時刻, 最終表示
const 名称 = RoboVehicleBT.labels
const キー = RoboVehicleBT.keys

function 案内(text, error=false) {
  delete $('message').dataset.pc
  $('message').title = $('message').textContent = text
  $('message').classList.toggle('error', error)
}

function 接続案内(text,error=false) {
  const 欄 = $('status')
  欄.title = 欄.textContent = text
  欄.scrollTop = 0
  欄.classList.toggle('error',error)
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

const 顔表示 = ['追跡オフ','待機中','顔を確認中','顔は左側','顔は中央','顔は右側']
// 状態表示の読み上げやレイアウト計算を、同じ受信値で繰り返さない。
function 値を表示(id,値) {
  const 欄 = $(id)
  if (欄.textContent !== 値) 欄.textContent = 値
}
function 追跡表示(状態) {
  const 接続済 = !!本体?.接続済
  const 有効 = 接続済 && 状態 > 0
  値を表示('faceState',接続済 ? 顔表示[状態] || '確認中' : '未接続')
  $('faceState').classList.toggle('live',有効)
  $('faceStop').disabled = !有効 || !!操縦 || ログ取得中
  値を表示('faceHelp',
    接続済 && 状態 === 0 ? '車体の追跡はオフです。再接続すると顔の確認に戻ります。' :
    外部選択 ? '外部カメラの映像は使いません。別の端末で車載映像を受信中は回転することがあります。' :
    映像停止中 ? 'PC の映像は停止中です。別の端末で車載映像を受信中は回転することがあります。' :
    '映像の受信中、5 秒間操作がないと顔の方向へ短く旋回します。本体 A で停止します。')
}
function 操縦応答表示() {
  const 欄 = $('motion')
  const 結果 = 本体?.接続済 && 本体.操縦応答
  値を表示('motion',!本体?.接続済 ? '未接続' : !結果 ? (操縦 ? '応答待ち' : '未取得') :
    結果.停止結果 ? '停止異常' : 結果.駆動結果 ? '駆動異常' : '正常')
  欄.classList.toggle('warn',!!結果 && !!(結果.停止結果 || 結果.駆動結果))
  const 説明 = 結果 ? '直近のモーター出力（I²C）　駆動 '+結果.駆動結果+' ／ 停止 '+結果.停止結果+'　0 は正常。車輪の回転は測定していません。' :
    '停止後に本体から届くモーター出力の結果です。'
  if (欄.title !== 説明) 欄.title = 説明
}
function 映像上限() {
  return 受信中 && 映像中 ? RoboVehicleBT.videoLimit(performance.now()-最終表示) : 100
}
function センサー表示() {
  追跡表示(本体?.顔状態)
  操縦応答表示()
  値を表示('activity',操縦 || (!本体?.接続済 ? '待機中' : 本体.顔状態 >= 3 ? '顔追跡中' : 本体.顔状態 === 2 ? '顔待機中' : '停止中'))
  const 値 = 本体?.センサー値()
  const 微速 = 本体?.接続済 && 本体.微速条件?.(値)
  const 上限 = 映像上限()
  const 制限中 = 微速 || (操縦 && 本体?.微速保持) || 上限 === 5
  if (上限 < 100) 値を表示('videoState','映像遅延・'+(上限 === 5 ? '微速5％以下' : '低速10％以下'))
  値を表示('drive-hint',!本体?.接続済 ? '接続後、映像とセンサーを確認してください' :
    タイヤ変更中 ? 'タイヤ設定を確認中' : !タイヤ ? 'タイヤオフ・操縦指令のみ' :
    制限中 ? RoboVehicleBT.crawlLabel :
    'ボタンや方向キーを押している間だけ操縦')
  $('drive-hint').classList.toggle('warn',!!制限中 || !タイヤ)
  値を表示('distance',!値 ? (本体?.接続済 ? '未受信' : '—') :
    値.前方距離cm === null ? '測定不可' : 値.前方距離cm + ' cm')
  $('distance').classList.toggle('warn',値?.前方距離cm != null && 値.前方距離cm <= RoboVehicleBT.crawlDistanceCm)
  値を表示('temperature',値 ? 値.本体温度 + ' ℃' : '—')
  for (const [id, 色] of [['leftLine',値?.左ライン],['rightLine',値?.右ライン]]) {
    値を表示(id,色 || '—')
    if (色) {
      if ($(id).dataset.color !== 色) $(id).dataset.color = 色
    }
    else delete $(id).dataset.color
  }
}
setInterval(()=>{ if (本体?.接続済) センサー表示() }, 200)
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
  表示更新()
  $('fxResult').textContent = text
  if (!$('effects').open) 案内(text,error)
}
function 演出送信(指定) {
  if (操縦 || !本体?.接続済 || 応答待ち || !document.hasFocus()) return false
  const cmd = 演出命令(指定)
  if (!cmd) {
    結果表示('入力内容を確認してください。',true)
    return false
  }
  応答待ち = {指定,先頭:cmd[0]}
  表示更新()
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
  if (!本体?.接続済 || 操縦) return
  停止(true)
  $('fxResult').textContent = '設定は接続中のみ有効です。'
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

const ログ画面=setupRoboLogPanel({
  get:$,
  canRead:()=>!!本体?.接続済 && !操縦 && !音声処理 && !応答待ち && !本体.初期化中,
  request:()=>本体.getLogs(),
  cancel:()=>本体?.cancelLogs(),
  save:rows=>api.ログ保存(rows),
  busy:value=>{ ログ取得中=value; 表示更新() },
  description:()=>'Bluetooth　起動と直近の履歴',
  unsupported:'この機体ではログを取得できません。接続を切り、同梱のリモコン複合版に更新してください。'
})

function 表示更新() {
  センサー表示()
  const ready = !!本体?.接続済
  $('fold').classList.toggle('online',ready)
  const 処理中 = 本体 || 選択中 || 復旧.pending
  タイヤ欄.checked = タイヤ
  タイヤ欄.disabled = タイヤ変更中 || !!処理中 && !ready || !!音声処理 || ログ取得中
  $('carState').textContent = ready ? '接続済み' : 本体?.初期化中 ? '初期化中' : 復旧中 ? '復旧中' : 処理中 ? '接続中' : '未接続'
  $('carState').classList.toggle('live', ready)
  $('connect').classList.toggle('active', ready)
  $('connect').querySelector('span').textContent = ready ? '切断' : 処理中 ? '中止' :
    無線確認中 ? '確認中' : 無線の問題 ? '再確認' : '接続'
  $('status').hidden = ready
  $('initialize').hidden = !ready
  $('initialize').disabled = !ready || !!操縦 || !!音声処理 || !!応答待ち || ログ取得中
  $('log-open').disabled = $('initialize').disabled
  $('log-open').title = ready ? '停止中の機体からログを取得し、顔追跡を解除します' : '接続後にログを取得できます'
  速度.forEach(b => b.disabled = !ready || ログ取得中)
  for (const id of ['effectsStop','pcStop']) $(id).disabled = !ready
  for (const id of ['effectsOpen','hazard']) $(id).disabled = !ready || !!操縦
  操作.forEach(b => b.disabled = !ready)
}

let 音声処理 = null
function 音声状態(処理, 説明) {
  音声処理 = 処理
  表示更新()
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
  if (音声処理 || 操縦 || !車?.接続済 || 応答待ち || !document.hasFocus()) return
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

const 単発操縦 = new ステップ操作((cmd, 正常終了) => {
  if (cmd !== 'STOP#') {
    画像世代++
    if ($('log-panel').open || ログ取得中 || 保持操縦.active || !document.hasFocus() || document.hidden || !本体?.接続済) return false
    if (受信中 && !映像中) {
      案内('映像の更新を待っています。手動操作だけ行う場合は「映像を停止」を押してください。',true)
      return false
    }
  }
  return 本体?.送る(cmd, 正常終了, 映像上限())
}, (dir, 現在, 合計, 休止) => {
  操縦 = dir ? (休止 ? '休止' : 名称[dir]) : null
  操作.forEach(b => b.classList.toggle('pressed',!休止 && b.dataset.dir === dir))
  表示更新()
})
let 画像世代 = 0
const 保持操縦=createRoboMotionTimer({
  directions:new Set(Object.keys(名称)),
  send: (dir,最初) => {
    if (!document.hasFocus() || document.hidden || document.querySelector('main')?.inert || !本体?.接続済) return false
    if (受信中 && !映像中) return false
    if (本体.busy || (最初 && 本体.操縦待機.resting())) return 'busy'
    return 本体.送る(最初 ? {方向:dir,速度:速さ,単発:false} : 'KEEP#',false,映像上限())
  },
  onFailure: () => 停止(true),
})
const 押下 = createRoboHold({events:window, start:開始, stop:停止})
function 停止(force=false) {
  const 操縦中 = !!保持操縦.active
  押下.clear()
  保持操縦.cancel()
  画像世代++
  単発操縦.停止(force || 操縦中)
}
function 開始(dir) {
  if (dir === '0') return 停止(true)
  if ($('log-panel').open || ログ取得中 || !本体?.接続済 || !document.hasFocus() || 操縦 || document.querySelector('main')?.inert) return false
  if (受信中 && !映像中) {
    案内('映像の更新を待っています。手動操作だけ行う場合は「映像を停止」を押してください。',true)
    return false
  }
  if (!保持操縦.start(dir) || !保持操縦.active) return false
  画像世代++
  単発操縦.画像=単発操縦.判断待ち=null
  操縦=名称[dir]
  操作.forEach(b=>b.classList.toggle('pressed',b.dataset.dir===dir))
  表示更新()
  return true
}

$('faceStop').onclick = () => {
  if (!$('faceStop').disabled) 停止(true)
}
for (const btn of 操作) {
  if (btn.dataset.dir === '0') btn.onclick = () => 開始(btn.dataset.dir)
  else 押下.pointer(btn,btn.dataset.dir)
}
for (const btn of 速度) btn.onclick = () => {
  停止()
  速さ = btn.dataset.speed
  速度.forEach(b => b.setAttribute('aria-pressed',String(b===btn)))
}
function 復旧中止() {
  if (!復旧中 && !(本体 && !本体.接続済)) return false
  切断('接続処理を中止しました。')
  return true
}
window.addEventListener('keydown',e => {
  if ((e.code === 'Escape' || e.code === 'Space') && 復旧中止()) { e.preventDefault(); return }
  if (e.code === 'Space' && e.target.closest?.('header button, #transfer') && !操縦 && !本体?.接続済) return
  if ($('select').open) return
  if ($('effects').open || $('pcReport').open || $('log-panel').open) {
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
  if (e.isComposing || e.defaultPrevented || e.target instanceof HTMLInputElement ||
      e.target.closest?.('textarea, [contenteditable]') || e.ctrlKey || e.altKey || e.metaKey || !キー[e.code]) return
  e.preventDefault()
  if (!e.repeat) 押下.press("key:"+e.code,キー[e.code])
})
window.addEventListener('blur',() => 停止())
document.addEventListener('visibilitychange',() => {
  if (document.hidden) { 復旧中止(); 停止(); 映像解放(); 待機表示() }
  else 映像開始()
})
api.停止(() => {
  if ((登録中止 || 復旧中 || 本体?.初期化中) && 復旧中止()) return
  if (音声処理 && 本体?.音声) 音声中止()
  else 停止(true)
})
api.終了前(() => { 映像解放(); 切断('停止・消灯して終了します。') })
document.querySelectorAll('[data-window]').forEach(btn => btn.onclick = () => { 停止(); api.窓(btn.dataset.window) })

const 機器を選ぶ = setupRoboPicker(document,api)

function 速度表示(設定) {
  for (const b of 速度) {
    const 段階 = Number(b.dataset.speed)
    b.title = RoboVehicleBT.speedTitle(設定, 段階)
    b.dataset.percent = RoboVehicleBT.buttonPower('前進',設定,段階) + '%'
  }
}
function 初期速度() {
  速さ = '1'
  速度.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.speed === 速さ)))
  速度表示(本体.出力率)
}
// 起動時は表示用に参照する。接続時には設定を再読込し、異常なら操縦を禁止する。
api.Tinybit速度(true).then(設定 => { if (!本体) 速度表示(設定) }).catch(() => {})

$('initialize').onclick = async e => {
  const 車 = 本体
  if (!e.isTrusted || !車?.接続済 || $('initialize').disabled || document.hidden || !document.hasFocus()) return
  停止()
  const 結果 = 車.初期化()
  表示更新()
  接続案内('車体を停止・消灯して初期化しています…')
  try {
    await 結果
    if (本体 !== 車 || !車.接続済) return
    初期速度()
    初期表示()
    $('swap').checked = true
    表示更新()
    案内('車体をリセットしました。停止中・低速・顔追跡オフ。')
  } catch (err) {
    if (本体 === 車) 切断('車体リセット失敗。'+err.message,true)
  }
}

function 切断(text, error=false, 通常切断=false, 再試行待ち=false) {
  if (登録中止) {
    接続記録('pairing','cancelled')
    登録中止()
  }
  ログ画面.disconnect()
  接続記録('end')
  復旧中 = 再試行待ち
  if (!再試行待ち) 復旧.cancel()
  clearTimeout(演出期限)
  応答待ち = null
  音声処理 = null
  $('effects').close()
  初期表示()
  $('swap').checked = false
  const old = 本体
  const 追跡継続 = 通常切断 && old?.接続済 && !操縦 && old.顔状態 > 0
  停止(!追跡継続)
  本体 = null
  映像解放()
  待機表示()
  if (old) $('connect').disabled = true
  if (old) old.切断する(追跡継続).then(ok => {
    if (本体 || 選択中 || error) return
    if (ok === true) 接続案内(追跡継続 ? 'Bluetooth を切断しました。映像を受信していると、約5秒後から顔追跡で回転することがあります。本体 A で停止します。' : '停止と前照灯の消灯を車体が受け付け、Bluetooth を切断しました。')
    if (ok === false) 接続案内('消灯の応答を確認できません。白い前照灯が残る場合は車体の電源を切ってください。',true)
  }).finally(() => { $('connect').disabled = false })
  表示更新()
  接続案内(text,error)
  案内(再試行待ち ? '操縦を取り消しました。復旧後も停止を維持します。' : '接続状態は車体操作欄で確認できます。')
}

function 通信失敗(車,device,msg,再試行,理由) {
  if (本体 !== 車) return
  接続記録(理由==='gatt_disconnected' ? 'disconnect' : 'error',理由)
  if (再試行 && !車.初期化中 && !車.識別中) {
    const 計画 = 復旧.schedule(device,同じ機体 => 車体接続(同じ機体,true),復旧中止)
    if (計画) {
      接続記録('retry',String(計画.seconds))
      return 切断(msg+' '+計画.seconds+'秒後に再接続（'+計画.attempt+'/'+計画.limit+'）',true,false,true)
    }
    msg += ' 自動復旧を終了しました。'
  }
  切断(msg,true)
}

$('connect').onclick = async () => {
  if ($('connect').disabled || 復旧中止()) return
  if (!本体 && !選択中 && 無線確認中) return
  if (!本体 && !選択中 && 無線の問題) return PC環境を確認()
  転送ボタンを隠す()
  if (本体) return 切断('Bluetooth の接続を終了しました。',false,true)
  if (選択中) return 機器選択中?.cancel()
  if (!navigator.bluetooth) return 接続案内('この環境で Bluetooth を利用できません。Windows の Bluetooth 設定を確認してください。',true)
  選択中 = true
  接続記録('connect','select')
  接続案内('接続する機体を選んでください。')
  表示更新()
  let device
  try {
    機器選択中 = 機器を選ぶ(navigator.bluetooth,{
      filters:[{name:TINYBIT_NAME}],
      optionalServices:[UART]
    })
    device = await 機器選択中
  } catch (e) {
    接続記録('error','select '+通信エラー種別(e))
    接続記録('end')
    接続案内(e.name === 'NotFoundError'
      ? '機器が選択されませんでした。機体の電源、複合版の書き込み、PC の Bluetooth 設定を確認してください。'
      : 'Bluetooth を使えません。PC の設定で Bluetooth をオンにしてください。',true)
    return
  } finally {
    機器選択中 = null
    選択中 = false
    表示更新()
  }
  if (document.hidden) return 切断('接続を中止しました。')
  return 車体接続(device)
}

// 登録中は GATT を開かない。中止後の完了通知は次の機体に引き継がない。
async function 車体登録(車) {
  接続案内('Bluetooth 登録を確認しています。Windows の確認画面が出たら「'+TINYBIT_NAME+'」を確認してください。')
  接続記録('pairing','checking')
  const 結果 = await new Promise(resolve => {
    let 完了済み = false
    const 期限 = setTimeout(() => 完了('timeout'),85000)
    function 完了(結果) {
      if (完了済み) return
      完了済み = true
      clearTimeout(期限)
      登録中止 = null
      api.接続確認終了?.()
      resolve(結果)
    }
    登録中止 = () => 完了('cancelled')
    try { Promise.resolve(api.本体登録()).then(完了,() => 完了('failed')) }
    catch { 完了('failed') }
  })
  if (本体 !== 車 || !車.有効) return false
  if (結果 === 'paired' || 結果 === 'registered') {
    接続記録('pairing',結果)
    return true
  }
  const {reason,message} = roboBluetoothPairingFailure(結果)
  接続記録('pairing',reason)
  切断(message,reason !== 'cancelled')
  return false
}

async function 車体接続(device,自動=false) {
  if (!自動) 復旧.select(device)
  接続記録('connect','device_selected')
  const この車 = new 車体((msg,再試行,理由) => 通信失敗(この車,device,msg,再試行,理由), key => { if (本体 === この車) 演出確認(key) }, 原因 => {
    if (本体 !== この車) return
    押下.clear()
    保持操縦.cancel()
    単発操縦.境界で中断()
    if (原因 === '保持期限') return 案内('操縦の継続が途切れたので停止しました。',true)
    if (原因 === '休止中') return 案内('操縦中または停止直後です。ボタンを離してから操作してください。',true)
    const 検出 = 原因 === '前方接近' ? '前方 2 cm 以内に物を検出しました。' : '黒い境界を検出しました。'
    案内(検出+'残りの動作を取り消しました。車体と周囲を確認してください。',true)
  },接続記録)
  本体 = この車
  表示更新()
  if (!自動 && api.本体登録) {
    if (!await 車体登録(この車) || 本体 !== この車 || !この車.有効) return
    if (document.hidden) return 切断('接続を中止しました。')
  }
  接続案内('リモコン複合版からの応答を待っています。')
  const timer = setTimeout(() => 通信失敗(この車,device,'接続がタイムアウトしました。',!!この車.device,'prepare_timeout'),18500)
  try {
    try { この車.出力率 = await api.Tinybit速度() }
    catch { return 通信失敗(この車,device,'tinybit_speed.json の低速・中速・高速を 1～100 の整数で昇順に設定してください。',false,'speed_invalid') }
    if (本体 !== この車 || !この車.有効) return
    if (document.hidden) return 切断('接続を中止しました。')
    await この車.接続(device, msg => { if (本体 === この車) 接続案内(msg) },自動,タイヤ)
    if (本体 !== この車 || !この車.接続済) return
    復旧中 = false
    復旧.connected()
    接続記録('connect','ready')
    if (自動) ログ画面.reconnected()
    $('swap').checked = true
    初期速度()
    案内(自動 ? '同じ機体に再接続しました。停止中・低速・顔追跡オフ。' : 'Bluetooth で接続しました。')
    表示更新()
    映像開始()
  } catch (e) {
    通信失敗(この車,device,/複合版|ウィンカー/.test(e.message) ? e.message :
      'Bluetooth の接続準備に失敗しました。機体の電源と、ほかの端末が接続していないかを確認してください。',通信エラー(e),e.理由 || この車.段階+' '+通信エラー種別(e))
  } finally { clearTimeout(timer) }
}

const 外部入力 = new 外部カメラ($('pcFeed'),navigator.mediaDevices)
const JPEG変換 = 画像変換器($('pcFeed'))
let 外部選択 = false, 映像停止中 = false, 一覧番号 = 0, 表示期限, decoding = null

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
function 待機表示(msg, state=映像停止中 ? '停止中' : '未接続') {
  $('placeholder').hidden = false
  $('videoMessage').textContent = msg || (映像停止中 ? '映像を停止中' :
    外部選択 ? 'Bluetooth 接続後に外部カメラを表示' : '車体は Bluetooth、映像は Wi-Fi')
  $('videoState').textContent = state
  $('videoState').classList.remove('live')
  $('videoHint').hidden = 外部選択 || 映像停止中
  $('pcHint').hidden = !外部選択 || 映像停止中
  $('pauseHint').hidden = !映像停止中
  追跡表示(本体?.顔状態)
}

function 入力切替(source) {
  const pc = source === 'pc'
  if (pc !== 外部選択) {
    停止()
    映像解放()
    外部選択 = pc
    $('product').hidden = pc
    $('pcExamples').hidden = !pc
    $('onboard').setAttribute('aria-pressed',String(!pc))
    $('pc').setAttribute('aria-pressed',String(pc))
    $('ipLabel').hidden = $('ip').hidden = pc
    $('pcLabel').hidden = $('pcDevice').hidden = !pc
    待機表示()
    機器更新()
  }
  映像開始()
}
$('onboard').onclick = () => 入力切替('onboard')
$('pc').onclick = () => 入力切替('pc')
$('pauseVideo').onclick = () => {
  停止()
  映像解放()
  映像停止中 = !映像停止中
  $('pauseVideo').textContent = 映像停止中 ? '映像を再開' : '映像を停止'
  $('pauseVideo').classList.toggle('paused',映像停止中)
  待機表示()
  映像開始()
}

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
    // 表示済みの画像を残す。ボタン操作の速度上限と、画像を使う判断の期限は別に扱う。
    $('videoState').classList.remove('live')
    $('fps').hidden = true
    センサー表示()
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
  if (!車?.接続済 || 操縦 || document.hidden) return
  const 値 = 車.センサー値(時刻)
  try {
    const jpeg = await JPEG変換(時刻)
    if (jpeg && id === 映像番号 && 世代 === 画像世代 && 車 === 本体 && 車.接続済 && performance.now()-時刻 < 950)
      if (!保持操縦.active) 単発操縦.受信(jpeg,時刻,値,'外部カメラ')
  } catch {
    if (id === 映像番号) 映像終了('外部カメラの画像を読み取れませんでした。')
  }
}

function 映像開始() {
  if (映像停止中 || 受信中 || !本体?.接続済 || document.hidden) return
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
  if (映像停止中) return
  if (受信中) { 停止(); 映像解放() }
  映像開始()
}
$('camera').onsubmit = e => e.preventDefault()
$('ip').onchange = () => { if (!外部選択) 設定反映() }
$('pcDevice').onchange = () => { if (外部選択) 設定反映() }
window.addEventListener('pagehide',() => { 復旧中止(); 映像解放() })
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
    if (!保持操縦.active && 本体?.接続済 && 受信元 === 本体 && 世代 === 画像世代) 単発操縦.受信(bytes,受信時刻,センサー,'車載カメラ')
  } catch { if (id===映像番号) 映像終了('映像を読み取れませんでした。') }
  finally { if (decoding === id) decoding = null; setTimeout(() => URL.revokeObjectURL(url), 1000) }
})
表示更新()
