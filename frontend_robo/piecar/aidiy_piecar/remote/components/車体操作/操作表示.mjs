// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// Wi-Fi Direct と Bluetooth のどちらでも、同じパネルの状態を更新する。
// 通信オブジェクトや入力のタイマーは Vue のリアクティブな状態に含めない。
export function 操作表示を作成(接続, 機能, wheels) {
  let 出力
  function 速度表示(values) {
    if (!values || 出力 === values) return
    出力 = values
    接続.速度一覧 = [0, 1, 2, 3].map(stage => ({
      説明: wheels.speedTitle(values, stage),
      出力: wheels.buttonPower('前進', values, stage) + '%',
    }))
  }

  function 接続解除() {
    機能.距離 = '未取得'
    機能.ライン = '-----'
    機能.距離注意 = 機能.ライン注意 = false
    機能.応答 = '未接続'
    機能.通信方式 = 接続.BT ? 'Bluetooth LE' : 'Wi-Fi Direct'
    接続.プログラム = 'PieCar Control'
    接続.版の説明 = ''
    接続.版の注意 = false
  }

  const BT表示 = {
    status(text) { 接続.案内 = text },
    sensors(range, lines) {
      機能.距離 = range
      if (lines !== undefined) 機能.ライン = lines
    },
    render({ connected, ready, movable, hint, warn, near, lineWarning, direction, speed, power }) {
      接続.接続不可 = connected
      接続.切断表示 = ready ? '切断' : '中止'
      接続.方向不可 = !movable
      接続.方向 = direction
      接続.操縦案内 = hint
      接続.操縦注意 = warn
      接続.速度 = speed
      接続.速度不可 = !ready
      接続.動作 = direction || (ready ? '停止中' : '待機中')
      接続.プログラム = ready ? 'BT · 車載プログラム' : 'Bluetooth LE'
      機能.応答 = ready ? direction || '停止' : '未接続'
      機能.距離注意 = near
      機能.ライン注意 = lineWarning
      速度表示(power)
    },
  }

  接続解除()
  return { 速度表示, 接続解除, BT表示 }
}
