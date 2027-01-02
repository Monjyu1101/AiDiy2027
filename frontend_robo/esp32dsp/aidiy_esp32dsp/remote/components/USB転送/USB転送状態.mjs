// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

export function USB転送を作成(usb, api, 状態変更, { setTimeout, clearTimeout }) {
  let timer, disposed = false, 変更解除, 進捗解除
  const phases = { connect: '本体を確認中', compare: '変更箇所を確認中', write: '書き込み中', verify: '書き込みを照合中' }
  Object.assign(usb, {
    対応: !!api.USB一覧, 一覧: [], ポート: '', 取得中: false, 転送中: false, 転送不可: true,
    状態: '', 見出し: '確認中', 説明: '初回はUSBでプログラムを転送します。', 進捗: null,
  })

  function 通知(状態, 見出し, 説明, 進捗 = null) {
    Object.assign(usb, { 状態, 見出し, 説明, 進捗 })
  }
  function 選択(port) {
    usb.ポート = usb.一覧.includes(port) ? port : ''
    if (usb.ポート) 通知('ready', usb.ポート + ' · CH340', '「プログラム転送」でAiDiy版を書き込み、転送結果を照合します。')
    else if (usb.一覧.length) 通知('missing', 'CH340 × ' + usb.一覧.length, '転送する本体のCOMポートを選んでください。')
    状態変更()
  }
  async function 再確認() {
    if (disposed || !usb.対応 || usb.転送中 || usb.取得中) return
    usb.取得中 = true
    状態変更()
    try {
      const result = await api.USB一覧()
      if (disposed) return
      if (!result || result.error) throw Error(result?.error || 'USBを再確認してください。')
      const { ports, label, hint } = result
      usb.一覧 = ports
      選択(ports.length === 1 ? ports[0] : usb.ポート)
      if (!ports.length) 通知(label && label !== '未検出' ? 'error' : 'missing', label || '未検出', hint)
    } catch (error) {
      usb.一覧 = []
      usb.ポート = ''
      通知('error', '確認できません', error.message)
    } finally {
      usb.取得中 = false
      状態変更()
    }
  }
  function 開始() {
    if (!usb.対応) return
    変更解除 = api.USB変更(() => {
      clearTimeout(timer)
      if (!usb.転送中) timer = setTimeout(再確認, 1200)
    })
    進捗解除 = api.USB進捗((phase, received, size, current, total) => {
      const label = phases[phase]
      if (!label || !usb.転送中) return
      if (phase === 'write' && size > 0 && received >= 0) {
        const count = total > 0 ? current + ' / ' + total + '　' : ''
        const amount = '送信 ' + (received / 1024).toFixed(1) + ' / ' + (size / 1024).toFixed(1) + ' KiB'
        通知('busy', label + '　' + count + Math.floor(100 * received / size) + '%',
          amount + '　完了までUSBを抜かないでください。', received / size)
      } else 通知('busy', label, '完了までUSBケーブルを抜かないでください。')
    })
    return 再確認()
  }
  async function 転送() {
    if (disposed || usb.転送不可 || !usb.一覧.includes(usb.ポート)) return
    clearTimeout(timer)
    usb.転送中 = true
    状態変更()
    try {
      const result = await api.プログラム転送(usb.ポート)
      if (result?.cancelled) return
      if (!result?.ok) throw Error(result?.error || 'USBを再確認してください。')
      通知('done', '転送・照合完了', '本体に「Bluetooth ready」が出たら「Bluetooth で接続」を押してください。')
    } catch (error) {
      通知('error', '転送できません', error.message)
    } finally {
      usb.転送中 = false
      状態変更()
    }
  }
  function 終了() {
    disposed = true
    clearTimeout(timer)
    変更解除?.()
    進捗解除?.()
  }
  return { 開始, 終了, 選択, 再確認, 転送 }
}
