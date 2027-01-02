// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// イメージ照合、ドライブの再確認、消去の最終確認はメインプロセスが行う。
export function SD書き込みを作成(表示, api, dialog, 閉じるに戻す) {
  const 段階 = {elevate:'Windows の管理者承認を待っています', check:'起動イメージを照合中',
    lock:'SDカードを再確認中', write:'SDカードに書き込み中', verify:'SDカードを読み戻して照合中',
    mount:'書き込んだカードの起動領域を確認中', setup:'Wi-Fi Direct の初回設定と認証情報を照合中'}

  let 世代 = 0
  Object.assign(表示, { 一覧: [], 選択: null, 読込中: false, 書込中: false, 選択可能: false, 進捗表示: false })

  function 案内(text, kind = '') {
    表示.案内 = text
    表示.種別 = kind
  }

  function 選択(key) {
    if (表示.書込中 || !表示.選択可能 || !表示.一覧.some(item => !item.small && item.key === key)) return
    表示.選択 = key
    案内('選択したカード全体のデータが消えます。ドライブと容量を確認してください。', 'warn')
  }

  async function 更新() {
    if (!dialog().open || 表示.読込中 || 表示.書込中) return
    const 番号 = ++世代
    Object.assign(表示, { 読込中: true, 選択: null, 一覧: [], 選択可能: false, 進捗表示: false,
      イメージ: '確認中…', 容量: '', 補足: '' })
    案内('SDドライブを探しています…')
    try {
      const result = await api.SDドライブ()
      if (番号 !== 世代 || !dialog().open) return
      if (!result) { dialog().close(); return }
      表示.イメージ = result.image
      表示.容量 = result.size || ''
      表示.補足 = result.note
      if (result.error) return 案内(result.error, 'error')
      表示.一覧 = result.cards
      表示.選択可能 = true
      if (!result.cards.length) 案内('書き込み可能なSDドライブがありません。\nカードを挿して、書き込み禁止を解除してから一覧を更新してください。')
      else if (result.cards.every(item => item.small)) 案内('容量が足りません。別のSDカードを挿して一覧を更新してください。', 'warn')
      else 案内('USBメモリも表示されることがあります。対象のSDカードを選択してください。')
    } catch {
      if (番号 !== 世代) return
      表示.イメージ = '確認できません'
      案内('SDドライブを確認できませんでした。一覧を更新してください。', 'error')
    } finally {
      if (番号 === 世代) 表示.読込中 = false
    }
  }

  const 解除 = api.SD進捗(({ phase, percent }) => {
    if (!表示.書込中 || !Object.hasOwn(段階, phase)) return
    表示.進捗表示 = true
    const pending = ['elevate', 'lock', 'mount', 'setup'].includes(phase)
    表示.進捗 = pending ? null : percent
    案内(段階[phase] + (pending ? '…' : '　' + percent + '%') + '\n完了するまでカードを抜かないでください。')
  })

  async function 書き込む(event) {
    if (!event.isTrusted || !dialog().open || 表示.書込中 || 表示.読込中 || !表示.選択 || !表示.選択可能) return
    表示.書込中 = true
    表示.選択可能 = false
    try {
      const result = await api.SD書き込み(表示.選択)
      if (result?.cancelled) {
        表示.選択可能 = true
        案内('キャンセルしました。SDカードは変更していません。')
        return
      }
      if (!result?.done) throw Error(result?.error || 'ドライブを選び直してください。')
      let detail = 'Windows で安全に取り外してください。'
      if (result.configured === true) {
        detail = '初回設定済み（実車・手動操縦／日本・チャンネル自動）\n' + detail +
          '\n起動時に少し車輪が動きます。自動再起動と微動が終わってから Bluetooth か Wi-Fi Direct で接続してください。' +
          '\nSD 書き換え後に BT 接続がすぐ切れる場合は、Windows で対象の「AiDiy PieCar BT」だけを削除してからリモコンで再接続してください。'
      }
      案内('書き込みと読み戻し照合が完了しました。\n' + detail +
        '\nフォーマットを求められたらキャンセルします。', 'ok')
    } catch (error) {
      案内(error.message, 'error')
    } finally {
      表示.書込中 = 表示.進捗表示 = false
      if (!表示.選択可能) {
        表示.選択 = null
        閉じるに戻す()
      }
    }
  }

  function 開く() {
    if (dialog().open || 表示.書込中) return
    dialog().showModal()
    閉じるに戻す()
    return 更新()
  }
  function 閉じる() {
    if (表示.書込中) return
    世代++
    表示.読込中 = false
    表示.選択可能 = false
    表示.選択 = null
    dialog().close()
  }
  return { 開く, 更新, 選択, 書き込む, 閉じる, 終了() { 世代++; 解除?.() } }
}
