// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

export function PC環境を作成(画面, { USB転送対応, 表示更新, 停止, dialog }, host) {
  const { navigator, window, roboBluetoothProblem, setTimeout, clearTimeout } = host
  const api = window.リモコン
  const 環境 = 画面.環境
  環境.設定対応 = !!api.Bluetooth設定

  // 起動時と「再確認」時だけ調べる。Bluetooth の探索やカメラの撮影は開始しない。
  async function 確認を待つ(処理,期限=5500) {
    let timer
    try {
      return await Promise.race([処理(),new Promise(resolve => { timer = setTimeout(resolve,期限) })])
    } catch { return undefined }
    finally { clearTimeout(timer) }
  }

  async function PC環境を確認() {
    if (環境.確認中) return
    環境.確認中 = true
    環境.判定 = ''
    環境.結果 = []
    const ip = 画面.映像.IP.trim()
    環境.無線確認中 = !!api.Bluetooth確認
    if (環境.無線確認中) 表示更新()
    // USB の応答や開発環境の起動が遅くても、無線の確認が済めば接続できる。
    const 診断 = 確認を待つ(()=>api.PC環境(ip),22000)
    const 映像一覧 = 確認を待つ(()=>navigator.mediaDevices?.enumerateDevices())
    const [利用可,状態] = await Promise.all([
      確認を待つ(()=>navigator.bluetooth?.getAvailability?.()),
      確認を待つ(()=>api.Bluetooth確認?.(),10000)
    ])
    環境.無線確認中 = false
    環境.無線の問題 = roboBluetoothProblem(状態)
    const 無線 = 環境.無線の問題 ? false : 利用可
    表示更新()
    const [情報,映像] = await Promise.all([診断,映像一覧])
    const pc = 情報 || {}
    const カメラあり = 映像?.some(d=>d.kind === 'videoinput')
    const 無線状態 = 環境.無線の問題?.[0] ?? (無線 === true ? '利用可' : 無線 === false ? '要確認' : '未確認')
    const カメラ状態 = カメラあり ? '検出' : '未確認'
    const 転送可 = USB転送対応 && pc.Python && pc.Tk && pc.複合版
    const 結果 = []
    function 見出し(名前) { 結果.push({ 見出し: 名前 }) }
    function 項目(名前, 説明, 注意 = false) { 結果.push({ 名前, 説明, 注意 }) }
    見出し('リモコンと映像')
    項目('起動環境','Node.js '+(pc.node || '未確認')+' ／ Electron '+(pc.Electron || '未確認'))
    項目('Bluetooth',環境.無線の問題?.join('　') ?? (無線 ? 'PC の機能を利用できます' : 無線状態+'　PC の Bluetooth 設定をご確認ください'),!無線)
    項目('外部カメラ',カメラあり ? '映像入力を検出しました' : '未確認　カメラの接続と利用許可をご確認ください')
    項目('車載カメラ',pc.ネットワーク === true ? ip+' と同じネットワークです（映像は未確認）' :
      pc.ネットワーク === null ? 'IP アドレスをご確認ください' : '通信経路は未確認です。車載 Wi-Fi への接続後に再確認してください')
    見出し(USB転送対応 ? 'USB でプログラムを転送' : 'USB 自動転送は Windows 専用')
    項目('Python・Tkinter',pc.Python ? pc.Python+' ／ Tk '+(pc.Tk || '未確認') : '未確認　「再確認」で診断をやり直してください',!pc.Tk)
    項目('リモコン複合版',pc.複合版 ? 'TB9 の .hex を照合済み' : pc.複合版 === false ? 'ファイルがないか、内容が変わっています' : '未確認',!pc.複合版)
    項目('micro:bit',pc.USB === '未接続' ? '未接続　転送時に USB でつないでください' : pc.USB || 'USB の応答を確認できません')
    見出し('開発用（同梱の .hex を転送するだけなら不要）')
    項目('npm',pc.npm || 'Node.js のフォルダでは未確認')
    項目('MakeCode',pc.pxt && pc.microbit ? 'pxt '+pc.pxt+' ／ pxt-microbit '+pc.microbit :
      '未確認　frontend_robo で python _setup.py を実行してください')
    環境.結果 = 結果
    環境.判定 = 無線 && (!USB転送対応 || 転送可) ? 'ready' : 'warn'
    環境.確認中 = false
    // 遅れて届いた診断結果で接続・操縦・転送の案内を上書きしない。
    if (画面.起動案内) {
      const USB状態 = pc.USB?.startsWith('micro:bit') ? 'V2 検出' : pc.USB === '未接続' ? '未接続' : '要確認'
      画面.案内 = 'Bluetooth '+無線状態+'　外部カメラ '+カメラ状態+'　'+(!USB転送対応 ? 'USB 自動転送は Windows 専用' : 転送可 ? 'USB '+USB状態 : '転送環境 要確認')
    }
  }

  return {
    確認: PC環境を確認,
    開く() { 停止(true); dialog().showModal() },
    設定() { 停止(true); api.Bluetooth設定() },
  }
}
