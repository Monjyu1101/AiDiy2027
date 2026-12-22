const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const IMAGER = 'https://www.raspberrypi.com/software/'
const DIRECT_DATA_IMAGE = 'piecar-direct-fat32.img'
const BT_IMAGE = 'PieCar-for-OSOYOO-V4.0-Model-X+PWM-HAT-V1.0-Pi3B-v4.img'

async function showSdWrite({kind, win, dialog, shell, guide, home = os.homedir(),
    platform = process.platform, programFiles = process.env.ProgramFiles, stat = fs.lstat}) {
  const direct = kind === 'piecar-direct'
  // No file/drive/command is accepted from the renderer. Actual writes are only in Imager.
  const image = path.join(home, '.aidiy', 'bin', 'piecar', BT_IMAGE)
  const directData = path.join(home, '.aidiy', 'bin', 'piecar_direct', DIRECT_DATA_IMAGE)
  const hasImage = !direct && await stat(image).then(item => item.isFile(), () => false)
  const hasDirectData = direct && await stat(directData).then(item => item.isFile(), () => false)
  const imager = platform === 'win32' && programFiles && path.isAbsolute(programFiles)
    ? path.join(programFiles, 'Raspberry Pi Ltd', 'Imager', 'rpi-imager.exe') : null
  const ready = imager && await stat(imager).then(item => item.isFile(), () => false)
  const actions = [
    ready ? ['Imager を起動', () => shell.openPath(imager)]
      : ['公式 Imager のページを開く', () => shell.openExternal(IMAGER)],
    ['版別の手順を開く', () => shell.openPath(guide)],
    ...(hasDirectData ? [['Direct 配布データの場所を表示', () => shell.showItemInFolder(directData)]] : []),
    ...(hasImage ? [['BT イメージの場所を表示', () => shell.showItemInFolder(image)]] : []),
  ]
  const cancelId = actions.length
  const {response} = await dialog.showMessageBox(win, {
    type: 'info', title: 'SD書き込み',
    message: direct ? 'Wi‑Fi Direct版のSD準備' : 'Bluetooth版のSD書き込み',
    detail: (direct
      ? 'Direct専用の起動イメージはまだありません。Raspberry Pi OSをImagerで書き込み、その後、版別の手順で設定してください。Bluetooth版のイメージは使いません。Direct用FAT32は配布データであり起動できません。'
      : ((hasImage ? 'Imagerの「カスタムイメージを使う」でV4の起動用イメージを選びます。' :
        'V4の起動用イメージが未配置です。版別の手順で準備してください。') +
        ' 旧カードの案内に aidiy_piecar とあっても、PCでは aidiy_piecar_bt を起動してください。 FAT32配布データでは起動できません。実機版は起動直後に車輪が回る設定です。確認時は車輪を浮かせてください。')) +
      '\n対象のmicroSDはImagerで選択し、内容が消去されることを確認してから書き込んでください。',
    buttons: [...actions.map(([label]) => label), '閉じる'], defaultId: cancelId, cancelId, noLink:true,
  })
  if (!actions[response]) return false
  try {
    const result = await actions[response][1]()
    if (typeof result === 'string' && result) throw Error(result)
    return true
  } catch {
    dialog.showErrorBox('SD書き込みの案内を開けませんでした', `Imager公式ページ: ${IMAGER}`)
    return false
  }
}
module.exports = {showSdWrite, BT_IMAGE, DIRECT_DATA_IMAGE}
