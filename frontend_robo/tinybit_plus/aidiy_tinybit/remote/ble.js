// micro:bit の Nordic UART。世代による送受信 UUID の違いは属性で判別する。
const UART = '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
const 送信用 = new TextEncoder()
const 再接続時刻 = new Map()

// 点灯・表示・音だけを組み立てる。画像判断からも走行命令や区切りは渡せない。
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

class 車体 {
  constructor(異常, 演出応答 = () => {}, 境界検出 = () => {}, 保持終了 = () => {}) {
    this.境界検出 = 境界検出
    this.保持終了 = 保持終了
    this.押下対応 = false
    this.演出応答 = 演出応答
    this.拡張 = false
    this.消灯対応 = false
    this.切断中 = false
    this.異常 = 異常
    this.有効 = true
    this.接続済 = false
    this.予約 = []
    this.受信文字 = ''
    this.測定 = null
  }

  async 通信準備(device) {
    const gatt = await device.gatt.connect()
    if (!this.有効) { gatt.disconnect(); return }
    const service = await gatt.getPrimaryService(UART)
    if (!this.有効) return
    const 特性 = await service.getCharacteristics()
    if (!this.有効) return
    this.tx = 特性.find(c => c.properties.write || c.properties.writeWithoutResponse)
    const rx = 特性.find(c => c.properties.notify || c.properties.indicate)
    if (!this.tx || !rx) throw Error('Bluetooth の送受信に対応していません。')
    await rx.startNotifications()
    if (!this.有効) return
    if (gatt.connected === false) throw Error('Bluetooth の準備中に切断されました。')
    this.rx = rx
    this.通知 = e => this.受信(e.target.value)
    rx.addEventListener('characteristicvaluechanged', this.通知)
  }

  async 接続(device, 進捗 = () => {}) {
    this.device = device
    // Windows は切断直後でも connect() が成功し、サービス取得時に切れることがある。
    const 待機 = (再接続時刻.get(device.id) || 0) - performance.now()
    if (待機 > 0) {
      進捗('前の接続が終了するまで少し待ってから、自動でつなぎます。')
      await new Promise(resolve => setTimeout(resolve, 待機))
    }
    for (let n = 0; n < 2; n++) {
      if (!this.有効) return
      進捗(n ? 'Bluetooth にもう一度接続しています。' : 'Bluetooth の送受信を準備しています。')
      try {
        await this.通信準備(device)
        break
      } catch (err) {
        if (!this.有効) return
        // 最初の識別命令より前に切れた場合に限定。走行命令は再送しない。
        if (n || (device.gatt.connected !== false && err.name !== 'NetworkError')) throw err
        if (device.gatt.connected) device.gatt.disconnect()
        進捗('接続の準備中に切れたため、同じ機体にもう一度接続します。')
        await new Promise(resolve => setTimeout(resolve, 1800))
      }
    }
    if (!this.有効) return
    this.切断通知 = () => this.失敗('Bluetooth が切断されました。')
    device.addEventListener('gattserverdisconnected', this.切断通知, {once:true})
    進捗('リモコン複合版からの応答を待っています。')
    await new Promise((resolve,reject) => {
      this.確認 = resolve
      this.中止 = reject
      this.待ち = setTimeout(() => reject(Error('複合版の応答がありません。本体に「リモコン複合版」を書き込んでください。')), 4500)
      this.送る('?#')
    })
    if (!this.有効) return
    // 既に書き込まれた TB4 でも、先頭の LED を右側として接続ごとに指定する。
    // K1 は反転の切り替えではなく絶対指定なので、補正済み基板でも二重反転しない。
    if (this.拡張) {
      await new Promise((resolve,reject) => {
        this.方向確認 = resolve
        this.中止 = reject
        this.待ち = setTimeout(() => reject(Error('ウィンカーの設定に応答がありません。')), 2500)
        this.予約 = [演出命令({種類:'左右反転',有効:true})]
        this.書込()
      })
      if (!this.有効) return
    }
    this.接続済 = true
    let 前回 = -Infinity
    this.監視 = setInterval(() => {
      if (this.消灯対応 && !this.音声 && !this.busy && performance.now()-前回 >= 850 && performance.now()-this.最終応答 < 1200) {
        前回 = performance.now()
        this.予約 = ['H#']
        this.書込()
      }
      if (performance.now() - this.最終応答 > 2200) this.失敗('本体から応答がありません。接続し直してください。')
    }, 250)
  }

  受信(value) {
    if (!this.有効) return
    this.受信文字 += new TextDecoder().decode(value)
    const parts = this.受信文字.split('#')
    this.受信文字 = parts.pop().slice(-32)
    for (const part of parts) {
      const msg = part.trim()
      if (msg.startsWith('S,')) {
        const m = /^S,(-1|[1-9]\d{0,2}),(-1|[01]),(-1|[01]),(-?\d{1,3})$/.exec(msg)
        if (!m || +m[1] > 500 || +m[4] < -40 || +m[4] > 125) continue
        this.測定 = Object.freeze({
          受信時刻: performance.now(), 前方距離cm: m[1] === '-1' ? null : +m[1],
          左ライン: m[2] === '-1' ? null : m[2] === '1' ? '黒' : '白', 右ライン: m[3] === '-1' ? null : m[3] === '1' ? '黒' : '白',
          本体温度: +m[4]
        })
        continue
      }
      if (this.切断中) {
        if (msg === 'OFF' || msg === 'ERR') {
          this.消灯応答 = msg === 'OFF'
          if (!this.busy) this.消灯結果?.(this.消灯応答)
        }
        continue
      }
      if (msg === 'HG') this.押下対応 = true
      if (msg === 'HX') this.保持終了()
      if (msg === 'VO1') this.音声対応 = true
      if (/^AUDIO[01]{2}$/.test(msg)) this.起動音確認 = msg === 'AUDIO01'
      if (['XU','XY','XQ','BAD'].includes(msg)) this.音声応答(msg)
      if (this.顔対応 && msg === 'NEAR') this.接近通知 = true
      if (this.顔対応 && msg === 'EDGE') {
        this.境界検出(this.接近通知 ? '前方接近' : '黒線')
        this.接近通知 = false
      }
      if (msg === 'LOCK') return this.失敗('本体の A ボタンで停止しました。接続し直してください。')
      if (msg === 'TB2') return this.中止?.(Error('旧複合版です。「かんたん起動」で最新のリモコン複合版を書き込んでください。'))
      if (msg === 'XK' && this.方向確認) {
        clearTimeout(this.待ち)
        this.最終応答 = performance.now()
        this.方向確認()
        this.方向確認 = null
        continue
      }
      if (/^X[IKDTZWV]$/.test(msg)) this.演出応答(msg[1])
      if (this.顔対応 && /^F[0-5]$/.test(msg)) this.顔状態 = Number(msg[1])
      if (msg === 'OK') this.最終応答 = performance.now()
      if (['TB3','TB4','TB5','TB6','TB7','TB8','TB9'].includes(msg) && this.確認) {
        this.最終応答 = performance.now()
        this.拡張 = msg !== 'TB3'
        this.自動追跡 = msg === 'TB9'
        this.顔対応 = ['TB6','TB7','TB8','TB9'].includes(msg)
        this.消灯対応 = msg === 'TB5' || this.顔対応
        clearTimeout(this.待ち)
        this.確認()
        this.確認 = null
      } else if (this.確認 && /^TB[0-9]+$/.test(msg)) {
        this.中止?.(Error('複合版 '+msg+' に対応していません。最新版のリモコンを開き直してください。'))
      }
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
      if (!this.音声対応 || !this.接続済 || !this.有効 || this.切断中) throw Error('音声対応版で接続してください。')
      if (this.音声 || this.予約.length) throw Error('送信中です。少し待ってください。')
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

  演出を反映(指定) {
    if (!this.拡張 || !this.接続済 || !this.有効 || this.busy || this.音声) return false
    const cmd = 演出命令(指定)
    if (!cmd) return false
    this.予約 = [cmd]
    this.書込()
    return true
  }

  送る(cmd, 正常終了 = false) {
    if (!this.有効 || this.切断中 || (!this.接続済 && cmd !== '?#')) return false
    if (typeof cmd !== 'string' || !/^(?:[?0LMR]|[PG][A-F][123])#$/.test(cmd)) return false
    if ((cmd[0] === 'G' || cmd === 'R#') && !this.押下対応) return false
    // 走行は予約しない。送信中に受け付けるのは停止だけ。
    if ((this.busy || this.音声) && cmd !== '0#') return false
    if (cmd === '0#') this.音声終了('転送を中止しました。')
    this.予約 = [cmd === '0#' && 正常終了 && this.顔対応 ? 'N#' : cmd]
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
        if (cmd[0] === 'J' && this.音声) {
          this.音声待ち()
          this.音声.進捗(this.音声.件数 - this.予約.length + 1, this.音声.件数)
          const delay = 22 - (performance.now()-start)
          if (delay > 0) await new Promise(resolve=>setTimeout(resolve,delay))
        }
      }
    } catch { this.失敗('Bluetooth 送信エラー。車体の停止を確認してください。') }
    finally {
      this.busy = false
      // OFF の通知が GATT 書き込みの完了より早い場合にも転送完了を待つ。
      if (this.切断中 && this.消灯応答 !== undefined) this.消灯結果?.(this.消灯応答)
    }
  }

  async 切断する(追跡継続 = false) {
    if (!this.有効 || this.切断中) return null
    if (!this.接続済) { this.終了(); return null }
    this.音声終了('切断のため中止しました。')
    this.切断中 = true
    this.接続済 = false
    clearInterval(this.監視)
    // 走行を新たに受理せず、送信中の書き込みの直後に停止・消灯する。
    let timer
    try {
      return await new Promise(resolve => {
        this.消灯結果 = resolve
        timer = setTimeout(()=>resolve(this.消灯対応 ? false : null),this.消灯対応 ? 900 : 180)
        this.予約 = 追跡継続 && this.自動追跡 && !this.busy ? ['!F#'] :
          this.消灯対応 ? ['0#','!#'] : ['0#']
        this.書込()
      })
    } finally {
      clearTimeout(timer)
      this.消灯結果 = null
      this.終了()
    }
  }

  失敗(msg) {
    if (!this.有効) return
    if (this.切断中) { this.消灯結果?.(false); return }
    this.終了()
    this.異常(msg)
  }

  終了() {
    this.音声終了('接続が終了しました。')
    this.有効 = this.接続済 = false
    this.測定 = null
    clearTimeout(this.待ち)
    clearInterval(this.監視)
    this.中止?.(Error('接続を中止しました。'))
    if (this.切断通知) this.device.removeEventListener?.('gattserverdisconnected',this.切断通知)
    if (this.rx) this.rx.removeEventListener?.('characteristicvaluechanged',this.通知)
    if (this.device?.id) 再接続時刻.set(this.device.id,performance.now()+3600)
    if (this.device?.gatt.connected) this.device.gatt.disconnect()
  }
}
if (typeof module !== 'undefined') module.exports = { 車体, 演出命令 }
