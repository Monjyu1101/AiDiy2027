// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

export function 光と音を作成(画面, 通信, { 演出命令, 表示更新, 停止, 案内, dialog }, host) {
  const { document, window, setTimeout, clearTimeout } = host
  const api = window.リモコン
  const 表示 = 画面.演出
  const 初期照明 = {種類:'照明',モード:'連動',色:'FF6600',明るさ:45,間隔:200}
  let 応答待ち = null, 演出期限
  function 光の表示(値) {
    Object.assign(表示, { モード: 値.モード, 色: '#' + 値.色, 明るさ: 値.明るさ, 間隔: 値.間隔,
      ハザード: 値.モード === 'ハザード' })
  }
  function 初期表示() {
    光の表示(初期照明)
    表示.警告距離 = 0
    表示.警告音 = false
  }
  function 結果表示(text,error=false) {
    表示更新()
    表示.結果 = text
    if (!dialog().open) 案内(text,error)
  }
  function 演出送信(指定) {
    if (画面.操縦 || !通信.本体?.接続済 || 応答待ち || !document.hasFocus()) return false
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
    if (!通信.本体.演出を反映(指定)) {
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
      光の表示(指定)
    }
    if (指定.種類 === '連動に戻す') 初期表示()
    結果表示('車体が受け付けました。'+(指定.モード || 指定.種類))
  }
  function 開く() {
    if (!通信.本体?.接続済 || 画面.操縦) return
    停止(true)
    表示.結果 = '設定は接続中のみ有効です。'
    音声状態(null,通信.本体.起動音確認 === false ? '起動時の再生を確認できませんでした。「起動」を押してお試しください。' : '定型の声はすぐに鳴ります。')
    dialog().showModal()
  }
  let 音声処理 = null
  function 音声状態(処理, 説明) {
    音声処理 = 処理
    表示.音声処理中 = !!処理
    表示更新()
    表示.音声状態 = 説明
  }
  function 音声中止() {
    音声状態(null,'停止しました。')
    停止(true)
  }
  async function 話す(指定) {
    const 車 = 通信.本体
    if (音声処理 || 画面.操縦 || !車?.接続済 || 応答待ち || !document.hasFocus()) return
    const 処理 = {}
    音声状態(処理,指定 === null ? '音声ファイルを選んでください。' : '音声を準備中…')
    try {
      let データ = 指定
      if (typeof 指定 !== 'number') {
        const 結果 = await api.音声準備(指定)
        if (音声処理 !== 処理 || 通信.本体 !== 車) return
        if (!結果) return 音声状態(null,'選択を取り消しました。')
        if (結果.エラー) throw Error(結果.エラー)
        データ = 結果.データ
      }
      if (!dialog().open || !document.hasFocus()) throw Error('画面を開き直してください。')
      表示.音声状態 = '本体へ送信中…'
      await 車.音声再生(データ,(済,全体)=>{
        if (音声処理 !== 処理) return
        表示.音声状態 = '転送中 '+Math.floor(済*100/全体)+'%　音声 '+(全体/100).toFixed(2)+' 秒'
      })
      if (音声処理 === 処理) 音声状態(null,'本体が再生を受け付けました。')
    } catch (err) {
      if (音声処理 === 処理) 音声状態(null,err.message)
    }
  }

  function 初期化(反転) {
    clearTimeout(演出期限)
    応答待ち = 音声処理 = null
    表示.音声処理中 = false
    表示.反転 = 反転
    初期表示()
  }
  初期化(false)
  return {
    開く, 話す, 音声中止, 初期化, 確認: 演出確認, 送信: 演出送信,
    get 処理中() { return !!(音声処理 || 応答待ち) },
    閉じる() { if (音声処理) 音声中止() },
    停止() { if (音声処理) 音声中止(); else 停止(true) },
    切断() { 初期化(false); dialog().close() },
    反転(event) {
      if (演出送信({ 種類: '左右反転', 有効: event.target.checked })) 表示.反転 = event.target.checked
      else event.target.checked = 表示.反転
    },
    ハザード() { 演出送信({ ...初期照明, モード: 表示.ハザード ? '連動' : 'ハザード' }) },
    照明() {
      演出送信({ 種類: '照明', モード: 表示.モード, 色: 表示.色.slice(1), 明るさ: 表示.明るさ, 間隔: 表示.間隔 })
    },
    距離警告() { 演出送信({ 種類: '距離警告', cm: 表示.警告距離, 音: 表示.警告音 }) },
  }
}
