// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

export function 表示対象(表示) {
  return 表示.詳細 ? 表示.行 : 表示.行.filter(row => row.レベル !== 'DEBUG')
}

function 項目表示(value) {
  if (value == null) return '未取得'
  if (Array.isArray(value) && value.every(bit => bit === 0 || bit === 1 || bit === null))
    return value.map(bit => bit ?? '-').join('')
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function 表示行(row) {
  const { 時刻, レベル, 機器名, イベント, 起動秒, 時刻補正, ...追加 } = row
  return {
    時刻: typeof 時刻 === 'string' ? 時刻.slice(5, 23).replace('-', '/').replace('T', ' ') : '起動後 ' + 時刻.toFixed(3) + ' 秒',
    説明: String(時刻) + (時刻補正 ? '（接続時に補正）' : ''),
    レベル, 機器名, イベント,
    詳細: Object.entries(追加).map(([key, value]) => key + ' ' + 項目表示(value)).join('　'),
  }
}

// 保存用の元データを Vue の Proxy にせず、表示行と分けて保持する。
export function ログを作成(表示, { canRead, request, save, busy, description, unsupported,
  validate, beforeOpen = () => {}, cancel = () => {}, loaded = () => {} }) {
  let dialog
  let 世代 = 0
  let 記録 = []
  Object.assign(表示, { 案内: '', 行: [], 詳細: false, 取得中: false, 再取得不可: true, 保存不可: true })

  function 取消(切断時 = false) {
    世代++
    if (表示.取得中) {
      cancel()
      表示.取得中 = false
      busy(false)
    }
    表示.再取得不可 = true
    if (切断時 && dialog?.open) {
      表示.案内 = 記録.length ? '切断しました。表示中のログは保存できます。' : 'ログの取得中に切断しました。'
    } else {
      記録 = []
      表示.行 = []
      表示.保存不可 = true
    }
  }

  async function 取得() {
    if (!dialog?.open || 表示.取得中 || !canRead()) return
    const 番号 = ++世代
    表示.取得中 = true
    busy(true)
    記録 = []
    表示.行 = []
    表示.詳細 = false
    表示.保存不可 = 表示.再取得不可 = true
    表示.案内 = description() + '　取得中…'
    try {
      const rows = await request()
      if (番号 !== 世代 || !dialog.open) return
      validate(rows)
      記録 = rows
      loaded(rows)
      表示.行 = rows.map(表示行)
      const warnings = rows.filter(row => ['WARNING', 'ERROR', 'CRITICAL'].includes(row.レベル)).length
      表示.案内 = description() + '　' + rows.length + ' 件　警告以上 ' + warnings + ' 件'
      表示.保存不可 = !rows.length
    } catch (error) {
      if (番号 === 世代) 表示.案内 = error?.code === 'LOG_UNSUPPORTED' ? unsupported :
        'ログを取得できませんでした。動作と接続を確認して再取得してください。'
    } finally {
      if (番号 === 世代) {
        表示.取得中 = false
        busy(false)
        表示.再取得不可 = !canRead()
      }
    }
  }

  async function 保存(event) {
    if (!event.isTrusted || !記録.length || 表示.取得中 || 表示.保存不可) return
    const 番号 = 世代
    表示.保存不可 = true
    const 結果 = {
      saved: 'ログを保存しました。', cancel: '保存を中止しました。',
      exists: '同じ名前のファイルがあります。別の名前を指定してください。',
      extension: '拡張子は .jsonl を指定してください。',
    }
    try {
      const result = await save(記録)
      if (番号 === 世代) 表示.案内 = 結果[result] || 'ログを保存できませんでした。'
    } catch {
      if (番号 === 世代) 表示.案内 = 'ログを保存できませんでした。'
    } finally {
      if (番号 === 世代) 表示.保存不可 = 表示.取得中 || !記録.length
    }
  }

  function 開く(event, 対象) {
    if (!event.isTrusted || 表示.取得中 || 対象.open || !canRead()) return
    dialog = 対象
    beforeOpen()
    dialog.showModal()
    return 取得()
  }

  function 再接続() {
    if (!dialog?.open || 表示.取得中 || !canRead()) return
    表示.案内 = 記録.length ? '再接続しました。表示中は前の接続のログです。再取得で更新できます。' :
      '再接続しました。再取得で現在のログを確認できます。'
    表示.再取得不可 = false
  }
  return { 開く, 取得, 保存, 閉じる: () => 取消(), 切断: () => 取消(true), 再接続,
    get 表示中() { return !!dialog?.open },
  }
}
