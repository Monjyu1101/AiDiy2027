// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

export function 映像を作成(画面, 通信, { RoboVehicleBT, 画像変換器, 外部カメラ, video,
  単発操縦, 保持操縦, 停止, センサー表示, 転送ボタンを隠す }, host) {
  const { navigator, document, window, performance, Image, setTimeout, clearTimeout } = host
  const api = window.リモコン
  const 映像 = 画面.映像
  let 映像番号 = 0, 一覧番号 = 0, 枚数, 開始時刻, 最終表示, 表示期限, JPEG変換, decoding
  let 画像解除, エラー解除

  function 映像上限() {
    return 映像.受信中 && 映像.映像中 ? RoboVehicleBT.videoLimit(performance.now()-最終表示) : 100
  }
  async function 機器更新() {
    if (!映像.外部選択) return
    const id = ++一覧番号
    const devices = await 通信.外部入力.一覧().catch(()=>[])
    if (!映像.外部選択 || id !== 一覧番号) return
    映像.機器 = devices.map((d, i) => ({ ID: d.deviceId, 名前: d.label || 'カメラ ' + (i + 1) }))
    if (!devices.some(d => d.deviceId === 映像.機器ID)) 映像.機器ID = ''
  }

  function 映像解放() {
    const 車載受信 = !映像.外部選択 && 映像.受信中
    映像番号++
    clearTimeout(表示期限)
    decoding = null
    映像.受信中 = 映像.映像中 = false
    if (車載受信) api.映像(映像番号,null)
    通信.外部入力.閉じる()
    プレビュー消去()
  }
  function 映像終了(msg) {
    停止()
    映像解放()
    待機表示(msg)
  }
  function プレビュー消去() {
    映像.画像 = null
    映像.fps = ''
  }
  function 待機表示(msg, state=映像.停止中 ? '停止中' : '未接続') {
    映像.待機 = true
    映像.メッセージ = msg || (映像.停止中 ? '映像を停止中' :
      映像.外部選択 ? 'Bluetooth 接続後に外部カメラを表示' : '車体は Bluetooth、映像は Wi-Fi')
    映像.状態 = state
    映像.受信表示 = false
    センサー表示()
  }

  function 入力切替(source) {
    const pc = source === 'pc'
    if (pc !== 映像.外部選択) {
      停止()
      映像解放()
      映像.外部選択 = pc
      待機表示()
      機器更新()
    }
    映像開始()
  }
  function 一時停止() {
    停止()
    映像解放()
    映像.停止中 = !映像.停止中
    待機表示()
    映像開始()
  }

  function 描画通知(時刻) {
    映像.待機 = false
    映像.状態 = '受信中'
    映像.受信表示 = true
    最終表示 = 時刻
    映像.映像中 = true
    clearTimeout(表示期限)
    const id = 映像番号
    表示期限 = setTimeout(() => {
      if (id !== 映像番号) return
      // 表示済みの画像を残す。ボタン操作の速度上限と、画像を使う判断の期限は別に扱う。
      映像.受信表示 = false
      映像.fps = ''
      センサー表示()
      開始時刻 = performance.now()
      枚数 = 0
    },3500)
    枚数++
    if (時刻 - 開始時刻 >= 1000) {
      映像.fps = Math.round(1000 * 枚数 / (時刻 - 開始時刻)) + ' fps'
      開始時刻 = 時刻
      枚数 = 0
    }
  }

  async function 外部画像(id,時刻) {
    if (id !== 映像番号 || !映像.受信中 || !映像.外部選択) return
    if (!映像.映像中) 機器更新()
    描画通知(時刻)
    const 車 = 通信.本体, 世代 = 通信.画像世代
    if (!車?.接続済 || 画面.操縦 || document.hidden) return
    const 値 = 車.センサー値(時刻)
    try {
      const jpeg = await JPEG変換(時刻)
      if (jpeg && id === 映像番号 && 世代 === 通信.画像世代 && 車 === 通信.本体 && 車.接続済 && performance.now()-時刻 < 950)
        if (!保持操縦.active) 単発操縦.受信(jpeg,時刻,値,'外部カメラ')
    } catch {
      if (id === 映像番号) 映像終了('外部カメラの画像を読み取れませんでした。')
    }
  }

  function 映像開始() {
    if (映像.停止中 || 映像.受信中 || !通信.本体?.接続済 || document.hidden) return
    転送ボタンを隠す()
    映像.受信中 = true
    映像.状態 = '接続中'
    映像.メッセージ = (映像.外部選択 ? '外部カメラ' : '車載カメラ')+'に接続しています…'
    枚数 = 0
    開始時刻 = performance.now()
    const id = ++映像番号
    if (映像.外部選択) {
      通信.外部入力.開く(映像.機器ID,時刻=>外部画像(id,時刻),msg=>{
        if (id === 映像番号) 映像終了(msg)
      })
    } else api.映像(id,映像.IP.trim())
  }
  function 設定反映() {
    if (映像.停止中) return
    if (映像.受信中) { 停止(); 映像解放() }
    映像開始()
  }

  async function 画像受信(id,bytes,受信日時) {
    if (id !== 映像番号 || decoding === id || 映像.外部選択 || !映像.受信中) return
    const 受信時刻 = performance.now() - (Date.now() - 受信日時)
    const 受信元 = 通信.本体, 世代 = 通信.画像世代
    const センサー = 受信元?.センサー値(受信時刻)
    decoding = id
    const url = URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}))
    const img = new Image()
    img.src = url
    try {
      await img.decode()
      if (id!==映像番号 || performance.now() - 受信時刻 > 950) return
      映像.画像 = url
      描画通知(受信時刻)
      if (!保持操縦.active && 通信.本体?.接続済 && 受信元 === 通信.本体 && 世代 === 通信.画像世代) 単発操縦.受信(bytes,受信時刻,センサー,'車載カメラ')
    } catch { if (id===映像番号) 映像終了('映像を読み取れませんでした。') }
    finally { if (decoding === id) decoding = null; setTimeout(() => URL.revokeObjectURL(url), 1000) }
  }

  function 開始() {
    通信.外部入力 = new 外部カメラ(video(), navigator.mediaDevices)
    JPEG変換 = 画像変換器(video())
    navigator.mediaDevices?.addEventListener('devicechange', 機器更新)
    エラー解除 = api.映像エラー((id, msg) => { if (id === 映像番号) 映像終了(msg) })
    画像解除 = api.画像(画像受信)
    待機表示()
  }
  function 終了() {
    一覧番号++
    navigator.mediaDevices?.removeEventListener('devicechange', 機器更新)
    エラー解除?.()
    画像解除?.()
    映像解放()
  }
  return { 開始, 終了, 映像開始, 映像解放, 待機表示, 一時停止, 入力切替, 設定反映, 映像上限, 描画通知 }
}
