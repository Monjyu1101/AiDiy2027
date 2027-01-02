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
