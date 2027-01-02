// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// requestDevice はクリックの呼び出し内で開始する。候補の再通知だけでは決定しない。
export function 機器選択を作成(api, dialog, 更新) {
  let 選択中
  function 決定(id = '') {
    if (!選択中 || 選択中.完了) return
    選択中.完了 = true
    api.機器選択(id)
    if (dialog.open) dialog.close()
  }
  const 解除 = api.機器一覧(候補 => {
    if (選択中?.完了) { api.機器選択(''); return }
    if (選択中 && dialog.open) 更新(候補)
  })
  function 選択(bluetooth, options) {
    更新([])
    dialog.showModal()
    const 今回 = 選択中 = { 完了: false }
    const 中止 = () => { if (選択中 === 今回) 決定() }
    const 期限 = setTimeout(中止, 30000)
    let result
    try { result = bluetooth.requestDevice(options) }
    catch (error) { result = Promise.reject(error) }
    const request = Promise.resolve(result).finally(() => {
      clearTimeout(期限)
      if (選択中 !== 今回) return
      選択中 = null
      if (dialog.open) dialog.close()
    })
    request.cancel = 中止
    return request
  }
  function 終了() {
    決定()
    選択中 = null
    解除?.()
  }
  return { 選択, 決定, 終了 }
}
