// micro:bit の Nordic UART。世代による送受信 UUID の違いは属性で判別する。
const TINYBIT_NAME = 'AiDiy Tiny Bit'
const UART = '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
const 送信用 = new TextEncoder()
const 再接続時刻 = new Map()
const 接続所有者 = new WeakMap()
const ログ仕様 = typeof module === 'undefined' ? RoboLogs : require('../../../protocol/robo_logs.js')
const 車体通信 = typeof module === 'undefined' ? RoboVehicleBT : require('../../../protocol/robo_vehicle_bt.js')
const ログ項目 = [
  null, ['車体','起動'], ['BT','接続'], ['車体','接続初期化'], ['BT','切断'],
  ['操縦部','出力開始','DEBUG'], ['操縦部','停止','DEBUG'], ['床面センサー','黒線検出','WARNING'],
  ['前方距離計','接近検出','WARNING'], ['操縦部','保持期限切れ','WARNING'], ['操縦部','停止要求'],
  ['音声','再生'], ['車体','出力失敗','ERROR'], ['車体','本体ボタンで停止','WARNING'],
  ['車体','停止・消灯'], ['BT','通信期限切れ','WARNING'], ['演出','設定反映','DEBUG'],
  ['操縦部','距離未取得で減速'], ['操縦部','ライン検出で減速'], ['BT','操縦 V4 開始'],
  ['操縦部','前方接近で減速'], ['操縦部','タイヤオン'], ['操縦部','タイヤオフ'],
  ['操縦部','操縦指令のみ','DEBUG']
]
function ログ復元(番号,本体,時刻) {
  const code=parseInt(本体.slice(2,4),16)
  const 定義=ログ項目[code&127], next=parseInt(本体.slice(0,2),16)
  if (!定義 || (next!==0 && (next!==番号+1 || next>16))) throw Error('ログの番号が不正です。')
  const 起動秒=parseInt(本体.slice(4),16)/1000
  const ms=parseInt(時刻.slice(8,11),16)
  if(ms>999) throw Error('ログの時刻が不正です。')
  const stamp=時刻==='00000000000000' ? 起動秒 : ログ仕様.local(
    parseInt(時刻.slice(0,8),16)*1000+ms,parseInt(時刻.slice(11),16)-1024)
  const [機器名,イベント,レベル='INFO']=定義
  const row={時刻:stamp,レベル,機器名,イベント,起動秒,通信:'BT'}
  if(code&128) row.時刻補正=true
  return {page:番号,entries:[row],next:next||null}
}
const 通信エラー = typeof module === 'undefined' ? roboTransientBluetooth : require('../../../desktop/reconnect.js').roboTransientBluetooth
const 通信エラー種別 = typeof module === 'undefined' ? roboBluetoothError : require('../../../desktop/reconnect.js').roboBluetoothError

// 点灯・表示・音だけを組み立てる。画像判断からも操縦命令や区切りは渡せない。
function 演出命令(指定) {
  if (!指定 || typeof 指定 !== 'object') return null
  const 範囲 = (n,max) => Number.isInteger(n) && n >= 0 && n <= max
  const 桁 = (n,len) => String(n).padStart(len,'0')
  switch (指定.種類) {
    case '照明': {
      const {モード,色='FF6600',明るさ=45,間隔=200} = 指定
      const 値 = new Map([['連動','A'],['左点滅','L'],['右点滅','R'],['ハザード','H'],
        ['両側','B'],['左','C'],['右','D'],['消灯','O']]).get(モード)
      if (!値 || typeof 色 !== 'string' || !/^[0-9a-f]{6}$/i.test(色) ||
        !範囲(明るさ,100) || !範囲(間隔,2000) || 間隔 < 100 || 間隔 % 100) return null
      return 'I'+値+色.toUpperCase()+桁(明るさ,3)+桁(間隔/100,2)+'#'
    }
    case '左右反転': return typeof 指定.有効 === 'boolean' ? (指定.有効 ? 'K1#':'K0#') : null
    case '絵': return 範囲(指定.点,0x1ffffff) ? 'D'+指定.点.toString(16).padStart(7,'0').toUpperCase()+'#' : null
    case '表示連動': return 'DA#'
    case '文字': return typeof 指定.文字 === 'string' && /^[a-z0-9 !?.-]{1,16}$/i.test(指定.文字) && 指定.文字.trim() ? 'T'+指定.文字.toUpperCase()+'#' : null
    case '効果音': return 範囲(指定.番号,3) ? 'Z'+指定.番号+'#' : null
    case '距離警告': return 範囲(指定.cm,99) && typeof 指定.音 === 'boolean' ? 'W'+桁(指定.cm,2)+Number(指定.音)+'#' : null
    case '連動に戻す': return 'V#'
    default: return null
  }
}

function 接続エラー(理由,説明) {
  return Object.assign(Error(説明),{理由})
}

class 車体 {
  constructor(異常, 演出応答 = () => {}, 境界検出 = () => {}, 記録 = () => {}) {
    this.記録 = 記録
    this.段階 = 'device_selected'
    this.境界検出 = 境界検出
    this.演出応答 = 演出応答
    this.切断中 = false
    this.異常 = 異常
    this.有効 = true
    this.接続済 = false
    this.予約 = []
    this.受信文字 = ''
    this.ログ通番 = 0
    this.操縦待機 = 車体通信.driveGate()
    this.測定 = null
    this.操縦応答 = null
    this.微速保持 = false
  }

  段階を記録(段階) {
    this.段階 = 段階
    this.記録('connect',段階)
  }

  async 接続(device, 進捗 = () => {}, 復旧 = false, タイヤ = true) {
    this.device = device
    接続所有者.set(device,this)
    // Windows の手動再接続は直前の切断処理を待つ。通信断の再試行は共通の 4・8・16 秒だけ。
    const 待機 = (再接続時刻.get(device.id) || 0) - performance.now()
    if (待機 > 0) {
      進捗('前の接続が終了するまで少し待ってから、自動でつなぎます。')
      await new Promise(resolve => setTimeout(resolve, 待機))
    }
    if (!this.有効) return
    進捗('Bluetooth の送受信を準備しています。')
    const gatt = await device.gatt.connect()
    if (!this.有効) {
      if (接続所有者.get(device) === this) gatt.disconnect()
      return
    }
    this.段階を記録('gatt_connected')
    this.切断通知 = () => this.失敗('Bluetooth が切断されました。',true,'gatt_disconnected')
    device.addEventListener('gattserverdisconnected', this.切断通知, {once:true})
    const service = await gatt.getPrimaryService(UART)
    if (!this.有効) return
    this.段階を記録('service_found')
    const 特性 = await service.getCharacteristics()
    if (!this.有効) return
    this.tx = 特性.find(c => c.properties.write || c.properties.writeWithoutResponse)
    const rx = 特性.find(c => c.properties.notify || c.properties.indicate)
    if (!this.tx || !rx) throw 接続エラー('protocol_mismatch','Bluetooth の送受信に対応していません。')
    this.段階を記録('characteristics_found')
    await rx.startNotifications()
    if (!this.有効) return
    if (gatt.connected === false) return this.切断通知()
    this.rx = rx
    this.通知 = e => this.受信(e.target.value)
    rx.addEventListener('characteristicvaluechanged', this.通知)
    this.段階を記録('notifications_enabled')
    this.識別中 = true
    進捗('リモコン複合版からの応答を待っています。')
    await this.通信開始(復旧,タイヤ)
  }

  // micro:bit を再起動せず、複合版の停止・消灯とセッションの初期化を確認する。
  async 初期化() {
    if (!this.有効 || !this.接続済 || this.初期化中 || this.ログ取得中) throw Error('接続を確認してください。')
    this.初期化中 = true
    this.接続済 = false
    clearInterval(this.監視)
    this.音声終了('車体リセットのため転送を中止しました。')
    this.測定 = null
    this.操縦応答 = null
    this.顔状態 = 0
    this.接近通知 = false
    this.微速保持 = false
    try {
      await new Promise((resolve,reject) => {
        this.中止 = reject
        this.待ち = setTimeout(() => reject(Error('停止・消灯の応答がありません。')),1800)
        this.初期応答 = ok => {
          clearTimeout(this.待ち)
          this.初期応答 = null
          if (ok) resolve()
          else reject(Error('車体が停止・消灯に失敗しました。'))
        }
        this.予約 = ['STOP#','INIT#']
        this.書込()
      })
      if (this.有効) this.監視開始()
    } finally {
      clearTimeout(this.待ち)
      this.初期応答 = null
      this.初期化中 = false
    }
  }

  // 書き込み完了ではなく、今回の要求に対する本体の応答を期限内に受け取って次へ進む。
  async 設定確認(cmd,応答,理由,説明) {
    const 期限 = performance.now()+2500
    try {
      await new Promise((resolve,reject) => {
        this.中止 = reject
        const 時間切れ = () => reject(接続エラー(理由,説明))
        this.待ち = setTimeout(時間切れ,2500)
        this.設定待ち = {応答,受理:()=>performance.now()>=期限 ? 時間切れ() : resolve()}
        this.予約 = [...this.予約.filter(v=>v==='STOP#' || v==='END#'),cmd]
        this.書込()
      })
    } finally {
      clearTimeout(this.待ち)
      this.設定待ち = null
    }
  }

  async タイヤを設定(有効) {
    if (!this.有効 || this.切断中 || this.設定待ち || this.初期化中 || this.音声 || this.ログ取得中)
      throw Error('タイヤを設定できません。')
    const cmd = 車体通信.btWheels(有効)
    this.記録('write',有効 ? 'wheel_on' : 'wheel_off')
    try {
      await this.設定確認(cmd,cmd.slice(0,-1),'wheel_timeout','タイヤ設定の応答がありません。同梱のリモコン複合版に更新してください。')
    } catch (e) {
      this.記録('write',['wheel_timeout','wheel_rejected'].includes(e?.理由) ? e.理由 : 'wheel_write_failed')
      throw e
    }
    this.記録('write','wheel_confirmed')
    this.タイヤ = 有効
  }

  async 通信開始(停止維持,タイヤ=true) {
    this.ログ対応 = false
    this.操縦機能 = new Set()
    await new Promise((resolve,reject) => {
      const 識別 = ['HG','TB9','VO1']
      const 期限 = performance.now()+4500
      const 時間切れ = () => reject(接続エラー('hello_no_reply','複合版の応答がありません。本体に「リモコン複合版」を書き込んでください。'))
      this.確認 = msg => {
        if (performance.now()>=期限) return 時間切れ()
        if (msg !== 識別.shift()) {
          clearTimeout(this.待ち)
          this.確認 = null
          return reject(接続エラー('protocol_mismatch','複合版の識別応答が一致しません。同梱のリモコン複合版を確認してください。'))
        }
        if (識別.length) return
        clearTimeout(this.待ち)
        this.確認 = null
        this.最終応答 = performance.now()
        resolve()
      }
      this.中止 = reject
      this.待ち = setTimeout(時間切れ,4500)
      this.予約 = [車体通信.hello()]
      this.書込()
    })
    if (!this.有効) return
    // PieCar と共通の方向表記。車体からの V4 応答までは操縦を許可しない。
    if (!車体通信.capabilities.every(v=>this.操縦機能.has(v)))
      throw 接続エラー('protocol_mismatch','複合版の操縦機能が一致しません。車体を最新版に更新してください。')
    this.記録('notify','TB9')
    await this.設定確認('V4#','V4','V4_timeout','複合版の V4 応答がありません。')
    if (!this.有効) return
    this.段階を記録('version_ok')
    if (停止維持) {
      // V4 の直後は本体が顔追跡を許可する。STOP の成功を確認するまで次へ進まない。
      await this.設定確認('STOP#','OK','stop_timeout','複合版の停止応答がありません。')
      if (!this.有効) return
      this.顔状態 = 0
      this.段階を記録('stopped')
    }
    await this.タイヤを設定(タイヤ)
    if (!this.有効) return
    // 先頭の LED を右側に指定し、機体の応答を受けるまで操作を受け付けない。
    await this.設定確認(演出命令({種類:'左右反転',有効:true}),'XK','indicator_timeout','ウィンカーの設定に応答がありません。')
    if (!this.有効) return
    this.識別中 = false
    this.監視開始()
  }

  監視開始() {
    this.中止 = null
    this.最終応答 = performance.now()
    this.接続済 = true
    let 前回 = -Infinity
    this.監視 = setInterval(() => {
      const now = performance.now()
      if (!this.応答期限内(now)) return
      // 停止直後の押し直しに長い照会が重ならないよう、必要なら監視を1回だけ次の周期に譲る。
      const 照会時期 = now - 前回 >= 850 && (!this.操縦待機.resting() || now - 前回 >= 1100)
      // 分割ログの書き込みが連続しても次のページの前に1件だけ照会する。STOP は予約を破棄できる。
      if (!this.音声 && (!this.busy || this.ログ取得中) && 照会時期 && now-this.最終応答 < 1200 &&
          !this.予約.includes('PING#')) {
        前回 = now
        this.予約.push('PING#')
        this.書込()
      }
    }, 250)
  }

  // タイマーより先に遅延した通知が来ても以前の接続を復活させない。
  応答期限内(now = performance.now()) {
    if (!this.接続済 || !Number.isFinite(this.最終応答) || now-this.最終応答 < 2200) return true
    this.失敗('本体から応答がありません。',true,'heartbeat_timeout')
    return false
  }

  受信(value) {
    if (!this.有効) return
    this.受信文字 += new TextDecoder().decode(value)
    const parts = this.受信文字.split('#')
    this.受信文字 = parts.pop().slice(-32)
    // 本体ロックは同じ通知内の遅れたセンサー値より優先し、自動で再接続しない。
    if (parts.some(part => part.trim() === 'LOCK')) return this.失敗('本体の A ボタンで停止しました。接続し直してください。',false,'device_stop')
    if (!this.応答期限内()) return
    for (const part of parts) {
      const msg = part.trim()
      // TB9 は停止後にだけ駆動・停止出力の I²C 結果を通知する。車輪の実測値ではない。
      if (msg.startsWith('M,')) {
        const m = /^M,(\d{1,3}),(-?\d{1,10}),(-?\d{1,10})$/.exec(msg)
        if (m && !this.切断中 && !this.初期応答 && !this.確認) {
          this.操縦応答 = Object.freeze({駆動番号:+m[1],駆動結果:+m[2],停止結果:+m[3]})
        }
        continue
      }
      if (msg.startsWith('S,')) {
        const sample = 車体通信.sample(msg+'#',2)
        if (!sample || sample.sonar || sample.temperature == null) continue
        const 色 = bit => bit === '-' ? null : bit === '1' ? '黒' : '白'
        this.最終応答 = performance.now()
        this.測定 = Object.freeze({
          受信時刻: this.最終応答, 前方距離cm: sample.distance === '--' ? null : Number(sample.distance),
          左ライン: 色(sample.lines[0]), 右ライン: 色(sample.lines[1]), 本体温度: sample.temperature
        })
        if (this.微速条件(this.測定)) this.微速保持 = true
        continue
      }
      if (this.切断中) {
        if (msg === 'OFF' || msg === 'ERR') {
          this.消灯応答 = msg === 'OFF'
          if (!this.busy) this.消灯結果?.(this.消灯応答)
        }
        continue
      }
      if (this.初期応答 && /^INIT,(OK|NG)$/.test(msg)) {
        this.初期応答(msg === 'INIT,OK')
        continue
      }
      if (this.確認 && 車体通信.capabilities.includes(msg)) {
        this.操縦機能.add(msg)
        continue
      }
      if (msg === 'WHEEL,NG' && this.設定待ち?.応答.startsWith('WHEEL,')) {
        this.中止?.(接続エラー('wheel_rejected','タイヤの切り替えに失敗しました。本体の停止を確認してください。'))
        continue
      }
      if (msg === this.設定待ち?.応答) {
        this.設定待ち.受理()
        continue
      }
      if (this.確認 && /^(?:HG|TB\d+|VO\d+)$/.test(msg)) {
        this.確認(msg)
        continue
      }
      if (msg === 'LOG') { this.ログ対応 = true; continue }
      if (this.ログ待ち && /^(?:LOG|[DE])/.test(msg) && msg.replace(/^(?:LOG|[DE])/,'').startsWith(this.ログ待ち.id)) {
        this.ログ待ち.accept(msg)
        continue
      }
      if (/^X[TBCE]$/.test(msg)) {
        this.微速保持 = false
        if (msg === 'XC') return this.失敗('車体の通信期限が切れました。',true,'heartbeat_timeout')
        if (msg === 'XE') return this.失敗('操縦命令を確認できません。車体を停止しました。',false,'drive_failed')
        this.境界検出(msg === 'XT' ? '保持期限' : '休止中')
        continue
      }
      if (/^AUDIO[01]{2}$/.test(msg)) this.起動音確認 = msg === 'AUDIO01'
      if (['XU','XY','XQ','BAD'].includes(msg)) this.音声応答(msg)
      if (msg === 'NEAR') this.接近通知 = true
      if (msg === 'EDGE') {
        this.境界検出(this.接近通知 ? '前方接近' : '黒線')
        this.接近通知 = false
      }
      if (/^X[IKDTZWV]$/.test(msg)) this.演出応答(msg[1])
      if (/^F[0-5]$/.test(msg)) this.顔状態 = Number(msg[1])
      if (msg === 'OK') this.最終応答 = performance.now()
    }
  }

  cancelLogs() {
    if (!this.ログ取得中) return
    this.ログ取消済=true
    this.ログ待ち?.fail()
    this.予約=this.予約.filter(cmd=>!cmd.startsWith('LOG,'))
  }

  async getLogs() {
    if (!this.ログ対応) throw ログ仕様.unsupported()
    if (!this.有効 || !this.接続済 || this.切断中 || this.初期化中 || this.音声 || this.ログ取得中)
      throw Error('停止と接続を確認してください。')
    this.ログ取得中=true
    this.ログ取消済=false
    this.ログ通番=this.ログ通番%99+1
    try {
      const rows=await ログ仕様.collect(page=>new Promise((resolve,reject)=>{
        // 前ページの通知受信から次の要求までの間に停止・画面終了が入る場合も中止する。
        if (this.ログ取消済) return reject(Error('ログ取得中止'))
        if (!this.有効 || !this.接続済 || this.切断中 || page>16) return reject(Error('BT 切断'))
        const request=ログ仕様.request(this.ログ通番,page)
        const id=request.slice(4,6)+request.slice(7,9)
        let body=''
        const finish=()=>{
          clearTimeout(timer)
          this.ログ待ち=null
        }
        const fail=()=>{finish();reject(Error('ログの応答を確認できません。'))}
        const timer=setTimeout(fail,1800)
        this.ログ待ち={id,fail,accept:msg=>{
          if (!body && /^LOG[0-9A-F]{16}$/.test(msg)) {body=msg.slice(7);return}
          if (!body || !/^D[0-9A-F]{18}$/.test(msg)) return fail()
          finish()
          try {resolve(ログ復元(page,body,msg.slice(5)))} catch(error){reject(error)}
        }}
        this.予約.push(request)
        this.書込()
      }))
      if (this.ログ取消済) throw Error('ログ取得中止')
      return rows
    } finally {
      this.予約=this.予約.filter(cmd=>!cmd.startsWith('LOG,'))
      this.ログ取得中=false
    }
  }

  音声終了(理由) {
    const 送信 = this.音声
    if (!送信) return
    this.音声 = null
    clearTimeout(送信.期限)
    if (理由) {
      this.予約 = []
      送信.reject(Error(理由))
    } else 送信.resolve()
  }

  音声再生(指定, 進捗 = () => {}) {
    return new Promise((resolve,reject) => {
      if (!this.接続済 || !this.有効 || this.切断中) throw Error('機体に接続してください。')
      if (this.音声 || this.ログ取得中 || this.予約.length) throw Error('送信中です。少し待ってください。')
      const 定型 = Number.isInteger(指定) && 指定 >= 0 && 指定 <= 4
      if (!定型 && (typeof 指定 !== 'string' || !指定.length || 指定.length > 6400 ||
        指定.length % 16 || /[^A-Za-z0-9+/]/.test(指定))) throw Error('音声データの形式が違います。')
      const 件数 = 定型 ? 0 : 指定.length / 16
      this.音声 = {resolve,reject,進捗,件数,指定,応答:定型 ? 'XQ' : 'XU'}
      this.音声待ち()
      this.予約 = [定型 ? 'Q'+指定+'#' : 'U'+String(件数).padStart(3,'0')+'#']
      this.書込()
    })
  }

  音声待ち() {
    clearTimeout(this.音声.期限)
    this.音声.期限 = setTimeout(()=>this.音声終了('本体から音声の応答がありません。'),2200)
  }

  音声応答(msg) {
    const 送信 = this.音声
    if (!送信) return
    if (msg === 'BAD') return this.音声終了('音声を受信できませんでした。停止中にもう一度お試しください。')
    if (msg !== 送信.応答) return
    if (msg !== 'XU') return this.音声終了()
    送信.応答 = 'XY'
    const 表 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    for (let i = 0; i < 送信.件数; i++) {
      this.予約.push('J'+表[i >> 6]+表[i & 63]+送信.指定.slice(i*16,i*16+16)+'#')
    }
    this.予約.push('Y#')
    this.音声待ち()
    this.書込()
  }

  センサー値(時刻 = performance.now()) {
    if (!this.接続済 || !this.測定) return null
    const 経過 = 時刻 - this.測定.受信時刻
    return 経過 >= 0 && 経過 < 1000 ? this.測定 : null
  }

  微速条件(値 = this.センサー値()) {
    return 値?.前方距離cm == null || 値.前方距離cm <= 車体通信.crawlDistanceCm ||
      値.左ライン === '黒' || 値.右ライン === '黒' ||
      値.左ライン == null || 値.右ライン == null
  }

  演出を反映(指定) {
    if (!this.接続済 || !this.有効 || this.busy || this.音声 || this.ログ取得中) return false
    const cmd = 演出命令(指定)
    if (!cmd) return false
    this.予約 = [cmd]
    this.書込()
    return true
  }

  送る(cmd, 正常終了 = false, 上限 = 100) {
    if (!this.有効 || this.切断中 || !this.接続済) return false
    // 操縦は予約しない。送信中に受け付けるのは停止だけ。
    if (cmd !== 'STOP#' && (this.busy || this.音声 || this.ログ取得中 || !this.応答期限内())) return false
    if (cmd === 'STOP#') {
      this.cancelLogs()
      this.音声終了('転送を中止しました。')
      this.微速保持 = false
      this.操縦応答 = null
    } else if (cmd === 'KEEP#') {
      if (上限 === 車体通信.crawlPercent) this.微速保持 = true
      cmd = 車体通信.btKeep(上限)
    } else {
      if (!cmd || typeof cmd !== 'object' || !Object.hasOwn(車体通信.labels,cmd.方向) ||
          !['0','1','2','3'].includes(cmd.速度) || typeof cmd.単発 !== 'boolean' || !this.出力率) return false
      this.操縦応答 = null
      this.微速保持 = 上限 === 車体通信.crawlPercent || this.微速条件()
      cmd = 車体通信.btCommand(cmd.方向,this.出力率,Number(cmd.速度),this.微速保持,cmd.単発,上限)
    }
    const 未送信設定 = this.予約.filter(v=>v.startsWith('WHEEL,'))
    this.予約 = [cmd === 'STOP#' && 正常終了 ? 'END#' : cmd,...未送信設定]
    this.書込()
    return true
  }

  async 書込() {
    if (this.busy) return
    this.busy = true
    try {
      while (this.有効 && this.予約.length) {
        const cmd = this.予約.shift()
        const start = performance.now()
        const data = 送信用.encode(cmd)
        if (this.tx.properties.write) await this.tx.writeValueWithResponse(data)
        else await this.tx.writeValueWithoutResponse(data)
        this.操縦待機.written(cmd)
        if (cmd[0] === 'J' && this.音声) {
          this.音声待ち()
          this.音声.進捗(this.音声.件数 - this.予約.length + 1, this.音声.件数)
          const delay = 22 - (performance.now()-start)
          if (delay > 0) await new Promise(resolve=>setTimeout(resolve,delay))
        }
      }
    } catch (err) { this.失敗('Bluetooth 送信エラー。車体の停止を確認してください。',通信エラー(err),'write '+通信エラー種別(err)) }
    finally {
      this.busy = false

      // OFF の通知が GATT 書き込みの完了より早い場合にも転送完了を待つ。
      if (this.切断中 && this.消灯応答 !== undefined) this.消灯結果?.(this.消灯応答)
    }
  }

  async 切断する(追跡継続 = false) {
    if (!this.有効 || this.切断中) return null
    if (!this.接続済) { this.終了(); return null }
    this.cancelLogs()
    this.音声終了('切断のため中止しました。')
    this.切断中 = true
    this.接続済 = false
    clearInterval(this.監視)
    // 操縦を新たに受理せず、送信中の書き込みの直後に停止・消灯する。
    let timer
    try {
      return await new Promise(resolve => {
        this.消灯結果 = resolve
        timer = setTimeout(()=>resolve(false),900)
        this.予約 = 追跡継続 && this.タイヤ !== false && !this.設定待ち && !this.busy ? ['!F#'] : ['STOP#','!#']
        this.書込()
      })
    } finally {
      clearTimeout(timer)
      this.消灯結果 = null
      this.終了()
    }
  }

  失敗(msg,再試行=false,理由) {
    if (!this.有効) return
    if (this.切断中) { this.消灯結果?.(false); return }
    this.終了()
    this.異常(msg,再試行 && !this.初期化中 && !this.識別中,理由)
  }

  終了() {
    if (!this.有効) return
    this.予約 = []
    this.cancelLogs()
    this.音声終了('接続が終了しました。')
    this.有効 = this.接続済 = false
    this.測定 = null
    this.操縦応答 = null
    clearTimeout(this.待ち)
    clearInterval(this.監視)
    this.中止?.(Error('接続を中止しました。'))
    if (this.切断通知) this.device.removeEventListener?.('gattserverdisconnected',this.切断通知)
    if (this.rx) this.rx.removeEventListener?.('characteristicvaluechanged',this.通知)
    if (this.device?.id) 再接続時刻.set(this.device.id,performance.now()+3600)
    if (this.device?.gatt.connected && (接続所有者.get(this.device) ?? this) === this) this.device.gatt.disconnect()
  }
}
if (typeof module !== 'undefined') module.exports = { 車体, 演出命令, TINYBIT_NAME }
