// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { SD書き込みを作成 } = require('../aidiy_piecar/remote/components/SD書き込み/SD書き込み状態.mjs')

const cards = [{ key: 'small', small: true }, { key: 'large', small: false }]
const クリック = { isTrusted: true }

function 模擬画面() {
  const dialog = { open: false, showModal() { this.open = true }, close() { this.open = false } }
  const 表示 = {}, 送信 = []
  const api = {
    SDドライブ: async () => ({ image: 'test.img', cards }),
    SD進捗(fn) { this.通知 = fn; return () => { this.通知 = null } },
    SD書き込み(key) {
      送信.push(key)
      return new Promise(resolve => { this.完了 = resolve })
    },
  }
  let focus = 0
  const 操作 = SD書き込みを作成(表示, api, () => dialog, () => { focus++ })
  return { api, 送信, 表示, 操作, dialog, focus: () => focus }
}

test('SD 一覧は閉じるたびに破棄し、前回開いたときの遅い応答で新しい選択を変更しない', async () => {
  const { api, 表示, 操作 } = 模擬画面()
  const 初回 = Promise.withResolvers()
  api.SDドライブ = () => 初回.promise
  const 待ち = 操作.開く()
  assert.ok(表示.読込中)
  操作.閉じる()
  api.SDドライブ = async () => ({ image: '新規', cards })
  await 操作.開く()
  操作.選択('large')
  初回.resolve({ image: '前回', cards: [] })
  await 待ち
  assert.equal(表示.イメージ, '新規')
  assert.equal(表示.選択, 'large')
  await 操作.更新()
  assert.equal(表示.選択, null)
  操作.終了()
  assert.equal(api.通知, null)
})

test('SD 容量不足、未選択、合成イベント、重複した操作では書き込みを要求しない', async () => {
  const { api, 表示, 操作, 送信, dialog, focus } = 模擬画面()
  await 操作.開く()
  for (const key of ['small', 'unknown']) {
    操作.選択(key)
    assert.equal(表示.選択, null)
    await 操作.書き込む(クリック)
  }
  操作.選択('large')
  assert.match(表示.案内, /データが消えます/)
  await 操作.書き込む({ isTrusted: false })
  assert.deepEqual(送信, [])
  const 書き込み = 操作.書き込む(クリック)
  await 操作.書き込む(クリック)
  await 操作.更新()
  操作.閉じる()
  assert.deepEqual(送信, ['large'])
  assert.ok(dialog.open && 表示.書込中)
  api.通知({ phase: 'elevate' })
  assert.equal(表示.進捗, null)
  api.通知({ phase: 'verify', percent: 83 })
  assert.equal(表示.進捗, 83)
  assert.match(表示.案内, /読み戻し/)
  api.完了({ done: true, configured: true })
  await 書き込み
  assert.equal(表示.選択, null)
  assert.equal(表示.進捗表示, false)
  assert.equal(表示.種別, 'ok')
  assert.match(表示.案内, /初回設定済み/)
  assert.equal(focus(), 2)
  assert.equal(表示.選択可能, false)
  操作.閉じる()
  assert.equal(dialog.open, false)
})

test('SD 消去のキャンセルなら再選択可、書き込みエラー後は再確認が必要', async () => {
  const { api, 表示, 操作 } = 模擬画面()
  await 操作.開く()
  操作.選択('large')
  const 初回 = 操作.書き込む(クリック)
  api.完了({ cancelled: true })
  await 初回
  assert.equal(表示.選択可能, true)
  assert.equal(表示.選択, 'large')
  const 再試行 = 操作.書き込む(クリック)
  api.完了({ error: 'ドライブが変わりました' })
  await 再試行
  assert.equal(表示.種別, 'error')
  assert.match(表示.案内, /変わりました/)
  assert.equal(表示.選択可能, false)
  assert.equal(表示.選択, null)
})
