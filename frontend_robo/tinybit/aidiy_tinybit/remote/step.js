// 1 ステップは車体側でも約 200 ms に制限する。次の指令は停止を挟んでから送る。
const 動作時間 = 200
const 休止時間 = 200
const 操作方向 = (typeof module === 'undefined' ? RoboVehicleBT : require('../../../protocol/robo_vehicle_bt.js')).labels
const 方向表 = new Map(Object.entries(操作方向).map(([id,label])=>[label,id]))

class ステップ操作 {
  constructor(送る, 状態変更, 時計 = () => performance.now()) {
    this.送る = 送る
    this.状態変更 = 状態変更
    this.時計 = 時計
    this.再開時刻 = 0
    this.実行中 = null
    this.番号 = 0
    this.画像 = null
  }

  停止(強制 = false, 正常終了 = false) {
    this.画像 = null
    this.判断待ち = null
    clearTimeout(this.タイマー)
    const 中断 = this.実行中
    this.実行中 = null
    if (中断 || 強制) this.送る('STOP#', 正常終了)
    if (中断) this.再開時刻 = this.時計() + 150
    this.状態変更(null)
  }

  境界で中断() {
    // 基板がすでに停止・退避を制御しているので STOP# は送らない。
    this.実行中 = null
    this.停止()
  }

  実行(dir, 速度, 回数 = 1) {
    if (this.実行中 || this.時計() < this.再開時刻) return false
    if (!Number.isInteger(回数) || 回数 < 1 || 回数 > 5) return false
    if (!Object.hasOwn(操作方向,dir) || !['0','1','2','3'].includes(速度)) return false
    this.画像 = this.判断待ち = null
    const 計画 = {完了:0}
    this.実行中 = 計画
    const 動かす = () => {
      if (this.実行中 !== 計画) return false
      if (!this.送る({方向:dir,速度,単発:true})) {
        this.停止()
        return false
      }
      if (this.実行中 !== 計画) return false
      計画.停止予定 = this.時計() + 動作時間
      this.タイマー = setTimeout(一区切り, 動作時間)
      this.状態変更(dir, 計画.完了 + 1, 回数, false)
      return true
    }
    const 一区切り = () => {
      if (this.実行中 !== 計画) return
      計画.完了++
      if (this.時計() - 計画.停止予定 > 150) return this.停止()
      if (計画.完了 === 回数) return this.停止(false, true)
      if (!this.送る('STOP#', true)) return this.停止()
      this.状態変更(dir, 計画.完了, 回数, true)
      const 再開予定 = this.時計() + 休止時間
      this.タイマー = setTimeout(() => {
        if (this.実行中 !== 計画) return
        // スリープ復帰などで遅れた操作を後から再生しない。
        if (this.時計() - 再開予定 > 150) return this.停止()
        動かす()
      }, 休止時間)
    }
    return 動かす()
  }

  // デコードに成功した最新の 1 枚だけをメモリに保持。停止前・操縦中の画像は再利用しない。
  受信(jpeg, 受信時刻, センサー = null, 入力元 = '車載カメラ') {
    if (this.実行中 || !Number.isFinite(受信時刻) || 受信時刻 < this.再開時刻) return
    if (!['車載カメラ','外部カメラ'].includes(入力元)) return
    this.画像 = {番号: ++this.番号, 受信時刻, jpeg, センサー, 入力元}
  }

  最新画像() {
    const 画像 = this.画像
    if (!画像 || this.時計() - 画像.受信時刻 > 1000) return null
    this.判断待ち = 画像
    this.画像 = null
    const 値 = 画像.センサー
    const センサー = 値 && this.時計() - 値.受信時刻 < 1000 ? 値 : null
    return {番号:画像.番号, 入力元:画像.入力元, 受信時刻:画像.受信時刻, jpeg:Uint8Array.from(画像.jpeg), センサー}
  }

  // 生の Bluetooth 命令を外から受けず、画像 1 枚につき低速で 1 回だけ動かす。
  判断を反映(番号, 操作) {
    if (操作 === '停止') { this.停止(true); return true }
    const 画像 = this.判断待ち
    if (!画像 || 画像.番号 !== 番号) return false
    this.判断待ち = null
    if (this.時計() - 画像.受信時刻 > 1000) return false
    return this.実行(方向表.get(操作), '1', 1)
  }
}
if (typeof module !== 'undefined') module.exports = { ステップ操作 }
