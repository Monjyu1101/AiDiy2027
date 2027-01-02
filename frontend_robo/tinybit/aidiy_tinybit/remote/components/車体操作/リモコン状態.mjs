// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { 光と音を作成 } from '../光と音/光と音状態.mjs'
import { PC環境を作成 } from '../PC環境/PC環境状態.mjs'
import { 映像を作成 } from '../車体状況/映像状態.mjs'
import { センサーを反映 } from '../車体状況/センサー表示.mjs'
import { ログを作成 } from '../ログ/ログ状態.mjs'

export function 初期状態() {
  return {
    速さ: '1', 速度: [], 操縦: null, 方向: null, タイヤ: true, タイヤ変更中: false,
    案内: 'PC環境を確認しています…', 起動案内: true, エラー: false,
    接続案内: '接続を押して機体を選んでください', 接続エラー: false,
    接続済み: false, 切断中: false, 転送中: false, 転送表示: false, 制限中: false,
    映像: { IP: '192.168.4.1', 機器ID: '', 機器: [], 画像: null, 待機: true, 受信中: false,
      映像中: false, 停止中: false, 外部選択: false, 受信表示: false, fps: '' },
    センサー: {}, 追跡: {}, 演出: {}, ログ: {},
    環境: { 確認中: false, 無線確認中: false, 無線の問題: null, 判定: '', 結果: [] },
  }
}

// BluetoothDevice とカメラは生のまま扱う。Vue の監視対象は画面に表示する値だけにする。
export function リモコンを作成(画面, 通信, {
  車体, ステップ操作, 外部カメラ, 画像変換器, RoboVehicleBT, RoboLogs, TINYBIT_NAME, UART,
  演出命令, 通信エラー, 通信エラー種別, 機器を選ぶ, 選択画面, 演出画面, 環境画面, video,
}, host = globalThis) {
  const { window, document, navigator, HTMLInputElement, HTMLSelectElement, setTimeout, clearTimeout,
    setInterval, clearInterval, createRoboBluetoothReconnect, createRoboMotionTimer, createRoboHold,
    roboBluetoothPairingFailure } = host
  const api = window.リモコン
  const { 映像, 環境 } = 画面
  const 名称 = RoboVehicleBT.labels
  const キー = RoboVehicleBT.keys
  const 復旧 = createRoboBluetoothReconnect()
  const 接続記録 = (段階, 値) => api.BT記録?.(段階, 値)
  const USB転送対応 = new URLSearchParams(window.location.search).get('usbTransfer') === '1'
  let 復旧中 = false, 登録中止, 選択中 = false, 機器選択中, 転送期限, 更新タイマー
  let 停止解除, 終了解除, 終了済み = false
  通信.画像世代 = 0

  function 案内(text, error = false) {
    画面.起動案内 = false
    画面.案内 = text
    画面.エラー = error
  }

  function 接続案内(text, error = false) {
    画面.接続案内 = text
    画面.接続エラー = error
  }

  async function タイヤ変更(event) {
    if (!event.isTrusted || 画面.タイヤ変更不可 || !document.hasFocus() || document.hidden) {
      event.target.checked = 画面.タイヤ
      return
    }
    const 車 = 通信.本体
    画面.タイヤ = event.target.checked
    if (!車?.接続済) return 表示更新()
    画面.タイヤ変更中 = true
    表示更新()
    try {
      await 車.タイヤを設定(画面.タイヤ)
      if (車 === 通信.本体) 案内(画面.タイヤ ? '次の操縦からタイヤを駆動します。' : '車体側でタイヤの駆動を止めました。')
    } catch {
      if (車 === 通信.本体) {
        画面.タイヤ = false
        切断('タイヤの応答がないため切断します。本体の停止を確認してください。', true)
      }
    } finally {
      画面.タイヤ変更中 = false
      表示更新()
    }
  }
  function 転送ボタンを隠す() {
    clearTimeout(転送期限)
    画面.転送表示 = false
  }
  async function プログラム転送() {
    if (!USB転送対応 || !画面.転送表示 || 通信.本体 || 選択中 || 映像.受信中) return
    転送ボタンを隠す()
    画面.転送中 = true
    案内('USB 書き込み画面を閉じると、リモコンに戻ります。')
    try {
      const 正常終了 = await api.プログラム転送()
      if (正常終了) 案内('書き込み画面を閉じました。Bluetooth で接続できます。')
      else 案内('書き込み画面を開けない場合は、Python と「かんたん起動.cmd」を確認してください。',true)
    } catch {
      案内('書き込み画面を開けません。「かんたん起動.cmd」をお試しください。',true)
    } finally {
      画面.転送中 = false
    }
  }

  const 光と音 = 光と音を作成(画面, 通信, { 演出命令, 表示更新, 停止, 案内, dialog: 演出画面 }, host)
  const PC環境 = PC環境を作成(画面, { USB転送対応, 表示更新, 停止, dialog: 環境画面 }, host)
  const ログ = ログを作成(画面.ログ, {
    validate: RoboLogs.jsonl,
    canRead: () => !!通信.本体?.接続済 && !画面.操縦 && !光と音.処理中 && !通信.本体.初期化中,
    request: () => 通信.本体.getLogs(),
    cancel: () => 通信.本体?.cancelLogs(),
    save: rows => api.ログ保存(rows),
    busy: 表示更新,
    description: () => 'Bluetooth　起動と直近の履歴',
    unsupported: 'この機体ではログを取得できません。接続を切り、同梱のリモコン複合版に更新してください。',
  })

  function センサー表示() {
    センサーを反映(画面, 通信.本体, 映像操作.映像上限(), RoboVehicleBT)
  }

  function 表示更新() {
    センサー表示()
    const ready = !!通信.本体?.接続済
    const 処理中 = 通信.本体 || 選択中 || 復旧.pending
    画面.接続済み = ready
    画面.タイヤ変更不可 = 画面.タイヤ変更中 || !!処理中 && !ready || 画面.演出.音声処理中 || 画面.ログ.取得中
    画面.接続状態 = ready ? '接続済み' : 通信.本体?.初期化中 ? '初期化中' : 復旧中 ? '復旧中' : 処理中 ? '接続中' : '未接続'
    画面.接続操作 = ready ? '切断' : 処理中 ? '中止' : 環境.無線確認中 ? '確認中' : 環境.無線の問題 ? '再確認' : '接続'
    画面.初期化不可 = !ready || !!画面.操縦 || 光と音.処理中 || 画面.ログ.取得中
  }

  const 単発操縦 = new ステップ操作((cmd, 正常終了) => {
    if (cmd !== 'STOP#') {
      通信.画像世代++
      if (ログ.表示中 || 画面.ログ.取得中 || 保持操縦.active || !document.hasFocus() || document.hidden || !通信.本体?.接続済) return false
      if (映像.受信中 && !映像.映像中) {
        案内('映像の更新を待っています。手動操作だけ行う場合は「映像を停止」を押してください。',true)
        return false
      }
    }
    return 通信.本体?.送る(cmd, 正常終了, 映像操作.映像上限())
  }, (dir, 現在, 合計, 休止) => {
    画面.操縦 = dir ? (休止 ? '休止' : 名称[dir]) : null
    画面.方向 = 休止 ? null : dir
    表示更新()
  })
  const 保持操縦=createRoboMotionTimer({
    directions:new Set(Object.keys(名称)),
    send: (dir,最初) => {
      if (!document.hasFocus() || document.hidden || 画面.制限中 || !通信.本体?.接続済) return false
      if (映像.受信中 && !映像.映像中) return false
      if (通信.本体.busy || (最初 && 通信.本体.操縦待機.resting())) return 'busy'
      return 通信.本体.送る(最初 ? {方向:dir,速度:画面.速さ,単発:false} : 'KEEP#',false,映像操作.映像上限())
    },
    onFailure: () => 停止(true),
  })
  const 押下 = createRoboHold({events:window, start:開始, stop:停止})
  function 停止(force=false) {
    const 操縦中 = !!保持操縦.active
    押下.clear()
    保持操縦.cancel()
    通信.画像世代++
    単発操縦.停止(force || 操縦中)
  }
  function 開始(dir) {
    if (dir === '0') return 停止(true)
    if (ログ.表示中 || 画面.ログ.取得中 || !通信.本体?.接続済 || !document.hasFocus() || 画面.操縦 || 画面.制限中) return false
    if (映像.受信中 && !映像.映像中) {
      案内('映像の更新を待っています。手動操作だけ行う場合は「映像を停止」を押してください。',true)
      return false
    }
    if (!保持操縦.start(dir) || !保持操縦.active) return false
    通信.画像世代++
    単発操縦.画像=単発操縦.判断待ち=null
    画面.操縦=名称[dir]
    画面.方向 = dir
    表示更新()
    return true
  }

  const 映像操作 = 映像を作成(画面, 通信, { RoboVehicleBT, 画像変換器, 外部カメラ, video,
    単発操縦, 保持操縦, 停止, センサー表示, 転送ボタンを隠す }, host)

  function 追跡停止() {
    if (!画面.追跡.停止不可) 停止(true)
  }
  function 速度切替(値) {
    停止()
    画面.速さ = 値
  }
  function 復旧中止() {
    if (!復旧中 && !(通信.本体 && !通信.本体.接続済)) return false
    切断('接続処理を中止しました。')
    return true
  }
  function キー操作(e) {
    if ((e.code === 'Escape' || e.code === 'Space') && 復旧中止()) { e.preventDefault(); return }
    if (e.code === 'Space' && e.target.closest?.('header button, #transfer') && !画面.操縦 && !通信.本体?.接続済) return
    if (選択画面()) return
    if (演出画面().open || 環境画面().open || ログ.表示中) {
      // 入力欄の空白・ボタンのキーボード操作は奪わない。Escape は既定の画面終了も行う。
      const 停止キー = e.code === 'Escape' ||
        e.code === 'Space' && !e.target.closest?.('input, textarea, select, button, summary, a, [contenteditable]')
      if (停止キー) {
        if (e.code === 'Space') e.preventDefault()
        if (!e.repeat) {
          光と音.停止()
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
  }

  function 速度表示(設定) {
    画面.速度 = [0, 1, 2, 3].map(段階 => ({
      説明: RoboVehicleBT.speedTitle(設定, 段階),
      出力: RoboVehicleBT.buttonPower('前進', 設定, 段階) + '%',
    }))
  }
  function 初期速度() {
    画面.速さ = '1'
    速度表示(通信.本体.出力率)
  }

  async function 初期化(e) {
    const 車 = 通信.本体
    if (!e.isTrusted || !車?.接続済 || 画面.初期化不可 || document.hidden || !document.hasFocus()) return
    停止()
    const 結果 = 車.初期化()
    表示更新()
    接続案内('車体を停止・消灯して初期化しています…')
    try {
      await 結果
      if (通信.本体 !== 車 || !車.接続済) return
      初期速度()
      光と音.初期化(true)
      表示更新()
      案内('車体をリセットしました。停止中・低速・顔追跡オフ。')
    } catch (err) {
      if (通信.本体 === 車) 切断('車体リセット失敗。'+err.message,true)
    }
  }

  function 切断(text, error=false, 通常切断=false, 再試行待ち=false) {
    if (登録中止) {
      接続記録('pairing','cancelled')
      登録中止()
    }
    ログ.切断()
    接続記録('end')
    復旧中 = 再試行待ち
    if (!再試行待ち) 復旧.cancel()
    光と音.切断()
    const old = 通信.本体
    const 追跡継続 = 通常切断 && old?.接続済 && !画面.操縦 && old.顔状態 > 0
    停止(!追跡継続)
    通信.本体 = null
    映像操作.映像解放()
    映像操作.待機表示()
    if (old) 画面.切断中 = true
    if (old) old.切断する(追跡継続).then(ok => {
      if (通信.本体 || 選択中 || error) return
      if (ok === true) 接続案内(追跡継続 ? 'Bluetooth を切断しました。映像を受信していると、約5秒後から顔追跡で回転することがあります。本体 A で停止します。' : '停止と前照灯の消灯を車体が受け付け、Bluetooth を切断しました。')
      if (ok === false) 接続案内('消灯の応答を確認できません。白い前照灯が残る場合は車体の電源を切ってください。',true)
    }).finally(() => { 画面.切断中 = false })
    表示更新()
    接続案内(text,error)
    案内(再試行待ち ? '操縦を取り消しました。復旧後も停止を維持します。' : '接続状態は車体操作欄で確認できます。')
  }

  function 通信失敗(車,device,msg,再試行,理由) {
    if (通信.本体 !== 車) return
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

  async function 接続切替() {
    if (画面.切断中 || 画面.転送中 || 復旧中止()) return
    if (!通信.本体 && !選択中 && 環境.無線確認中) return
    if (!通信.本体 && !選択中 && 環境.無線の問題) return PC環境.確認()
    転送ボタンを隠す()
    if (通信.本体) return 切断('Bluetooth の接続を終了しました。',false,true)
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
    if (終了済み) return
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
    if (通信.本体 !== 車 || !車.有効) return false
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
    const この車 = new 車体((msg,再試行,理由) => 通信失敗(この車,device,msg,再試行,理由), key => { if (通信.本体 === この車) 光と音.確認(key) }, 原因 => {
      if (通信.本体 !== この車) return
      押下.clear()
      保持操縦.cancel()
      単発操縦.境界で中断()
      if (原因 === '保持期限') return 案内('操縦の継続が途切れたので停止しました。',true)
      if (原因 === '休止中') return 案内('操縦中または停止直後です。ボタンを離してから操作してください。',true)
      const 検出 = 原因 === '前方接近' ? '前方 2 cm 以内に物を検出しました。' : '黒い境界を検出しました。'
      案内(検出+'残りの動作を取り消しました。車体と周囲を確認してください。',true)
    },接続記録)
    通信.本体 = この車
    表示更新()
    if (!自動 && api.本体登録) {
      if (!await 車体登録(この車) || 通信.本体 !== この車 || !この車.有効) return
      if (document.hidden) return 切断('接続を中止しました。')
    }
    接続案内('リモコン複合版からの応答を待っています。')
    const timer = setTimeout(() => 通信失敗(この車,device,'接続がタイムアウトしました。',!!この車.device,'prepare_timeout'),18500)
    try {
      try { この車.出力率 = await api.Tinybit速度() }
      catch { return 通信失敗(この車,device,'tinybit_speed.json の低速・中速・高速を 1～100 の整数で昇順に設定してください。',false,'speed_invalid') }
      if (通信.本体 !== この車 || !この車.有効) return
      if (document.hidden) return 切断('接続を中止しました。')
      await この車.接続(device, msg => { if (通信.本体 === この車) 接続案内(msg) },自動,画面.タイヤ)
      if (通信.本体 !== この車 || !この車.接続済) return
      復旧中 = false
      復旧.connected()
      接続記録('connect','ready')
      if (自動) ログ.再接続()
      画面.演出.反転 = true
      初期速度()
      案内(自動 ? '同じ機体に再接続しました。停止中・低速・顔追跡オフ。' : 'Bluetooth で接続しました。')
      表示更新()
      映像操作.映像開始()
    } catch (e) {
      通信失敗(この車,device,/複合版|ウィンカー/.test(e.message) ? e.message :
        'Bluetooth の接続準備に失敗しました。機体の電源と、ほかの端末が接続していないかを確認してください。',通信エラー(e),e.理由 || この車.段階+' '+通信エラー種別(e))
    } finally { clearTimeout(timer) }
  }

  function 表示切替() {
    if (document.hidden) { 復旧中止(); 停止(); 映像操作.映像解放(); 映像操作.待機表示() }
    else 映像操作.映像開始()
  }
  function 無線更新() { if (!通信.本体 && !選択中) void PC環境.確認() }
  function 離脱() { 復旧中止(); 映像操作.映像解放() }
  function フォーカス解除() { 停止() }
  function 起動() {
    映像操作.開始()
    表示更新()
    // 接続を取り消しても転送ボタンは再表示しない。
    if (USB転送対応) {
      画面.転送表示 = true
      転送期限 = setTimeout(転送ボタンを隠す, 30000)
    }
    更新タイマー = setInterval(() => { if (通信.本体?.接続済) センサー表示() }, 200)
    window.addEventListener('keydown', キー操作)
    window.addEventListener('blur', フォーカス解除)
    window.addEventListener('pagehide', 離脱)
    document.addEventListener('visibilitychange', 表示切替)
    navigator.bluetooth?.addEventListener?.('availabilitychanged', 無線更新)
    停止解除 = api.停止(() => {
      if ((登録中止 || 復旧中 || 通信.本体?.初期化中) && 復旧中止()) return
      if (画面.演出.音声処理中 && 通信.本体?.音声) 光と音.音声中止()
      else 停止(true)
    })
    終了解除 = api.終了前(() => 切断('停止・消灯して終了します。'))
    // 起動時は表示用。接続時には設定を再読込し、異常なら操縦を禁止する。
    api.Tinybit速度(true).then(設定 => { if (!通信.本体) 速度表示(設定) }).catch(() => {})
    void PC環境.確認()
  }
  function 終了() {
    終了済み = true
    機器選択中?.cancel()
    切断('停止・消灯して終了します。')
    clearInterval(更新タイマー)
    clearTimeout(転送期限)
    押下.dispose()
    映像操作.終了()
    window.removeEventListener('keydown', キー操作)
    window.removeEventListener('blur', フォーカス解除)
    window.removeEventListener('pagehide', 離脱)
    document.removeEventListener('visibilitychange', 表示切替)
    navigator.bluetooth?.removeEventListener?.('availabilitychanged', 無線更新)
    停止解除?.()
    終了解除?.()
  }
  return {
    起動, 終了, 案内, 初期化, 接続切替, タイヤ変更, 速度切替, 開始, 停止, 追跡停止, 押下,
    窓操作(action) { 停止(); api.窓(action) },
    車体接続, センサー表示, プログラム転送, 光と音, PC環境, ログ, 映像: 映像操作,
  }
}
