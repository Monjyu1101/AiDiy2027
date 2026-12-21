// Web Bluetooth 自体が使えても、Windows のアダプターが BLE 非対応の場合がある。
function roboBluetoothProblem(state) {
  switch (state) {
    case 'absent': return ['アダプター未検出','BLE 対応の USB 機器を接続してください']
    case 'classic': return ['PC が BLE 非対応','Bluetooth LE 対応の機器に交換してください']
    case 'no-central': return ['PC で BLE 検索不可','BLE 検索に対応する機器が必要です']
    case 'off': return ['Bluetooth オフ','Windows の Bluetooth をオンにしてください']
    default: return null
  }
}
if (typeof module !== 'undefined') module.exports = {roboBluetoothProblem}

// Electron reports candidates repeatedly while the chooser is open.
function setupRoboPicker(doc,api) {
  const dialog = doc.getElementById('select')
  const items = doc.getElementById('devices')
  const cancel = doc.getElementById('cancel')
  let active
  function finish(id = '') {
    if (!active || active.done) return
    active.done = true
    api.機器選択(id)
    if (dialog.open) dialog.close()
  }
  api.機器一覧(devices => {
    if (active?.done) { api.機器選択(''); return }
    if (!active || !dialog.open) return
    // Keep focus when Electron repeats an unchanged scan result.
    const revision = JSON.stringify(devices.map(d => [d.deviceId,d.deviceName]))
    if (revision === active.revision) return
    active.revision = revision
    if (!devices.length) {
      items.textContent = '近くの機器を探しています…'
      return
    }
    items.replaceChildren(...devices.map(device => {
      const button = doc.createElement('button')
      button.type = 'button'
      button.textContent = device.deviceName + '  ·  ' + device.deviceId.slice(-5)
      button.onclick = () => finish(device.deviceId)
      return button
    }))
  })
  cancel.onclick = () => finish()
  dialog.addEventListener('cancel',event => { event.preventDefault(); finish() })
  return (bluetooth,options) => {
    items.textContent = '近くの機器を探しています…'
    dialog.showModal()
    const state = {done:false}
    active = state
    const timer = setTimeout(() => finish(),30000)
    let result
    // Call in the original click's user-activation context.
    try { result = bluetooth.requestDevice(options) }
    catch (error) { result = Promise.reject(error) }
    const request = Promise.resolve(result).finally(() => {
      clearTimeout(timer)
      if (active === state) {
        active = null
        if (dialog.open) dialog.close()
      }
    })
    request.cancel = () => { if (active === state) finish() }
    return request
  }
}
