// Windows では Bluetooth Classic 専用の USB 機器でも Web Bluetooth API が見える。
// 検索・ペアリング・電源操作はせず、既定のアダプターの LE 機能だけを調べる。
const {execFile} = require('node:child_process')
const path = require('node:path')

const winrt = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$bt = [Windows.Devices.Bluetooth.BluetoothAdapter,Windows.Devices.Bluetooth,ContentType=WindowsRuntime]
$radio = [Windows.Devices.Radios.Radio,Windows.System.Devices,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and
    $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
} | Select-Object -First 1
function Wait-RoboDevice($operation, [Type]$type, [int]$timeoutMs=3000) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    if (-not $task.Wait($timeoutMs)) { throw 'Timeout' }
    $task.GetAwaiter().GetResult()
}
`

const adapterQuery = `
$adapter = Wait-RoboDevice ($bt::GetDefaultAsync()) $bt
if ($null -eq $adapter) { 'absent'; exit }
if ($adapter.IsLowEnergySupported -eq $false) { 'classic'; exit }
if ($adapter.IsCentralRoleSupported -eq $false) { 'no-central'; exit }
$device = Wait-RoboDevice ($adapter.GetRadioAsync()) $radio
switch ([string]$device.State) {
    'On' { 'ready' }
    'Off' { 'off' }
    'Disabled' { 'off' }
    default { 'unknown' }
}
`

const deviceTypes = `
$le = [Windows.Devices.Bluetooth.BluetoothLEDevice,Windows.Devices.Bluetooth,ContentType=WindowsRuntime]
$info = [Windows.Devices.Enumeration.DeviceInformation,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$kind = [Windows.Devices.Enumeration.DeviceInformationKind,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
`
// 環境診断では検索やペアリングを開始しない。登録済みの同名機器があるかだけを返す。
const pairingQuery = deviceTypes + `
$collection = [Windows.Devices.Enumeration.DeviceInformationCollection,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$selector = $le::GetDeviceSelectorFromPairingState($true)
# 空のプロパティ一覧では、登録済みの機器でも Pairing.IsPaired が False になる環境がある。
$props = [string[]]@('System.Devices.Aep.IsPaired')
$rows = Wait-RoboDevice ($info::FindAllAsync($selector, $props, $kind::AssociationEndpoint)) $collection
if ($rows | Where-Object { $_.Name -eq 'AiDiy PieCar BT' -and $_.Pairing.IsPaired }) { 'paired' }
elseif ($rows | Where-Object { $_.Name -eq 'AiDiy PieCar BT' }) { 'unknown' }
else { 'unpaired' }
`

// 選択した BLE 機器だけ照合する。確認画面が必要な場合は Windows に任せる。
const pairSelection = deviceTypes + `
$chosen = [Console]::ReadLine()
if ($chosen -notmatch '^([0-9a-f]{2}:){5}[0-9a-f]{2}$') { 'mismatch'; exit }
$address = [Convert]::ToUInt64($chosen.Replace(':',''),16)
$device = Wait-RoboDevice ($le::FromBluetoothAddressAsync($address)) $le 7000
if ($null -eq $device) { 'unknown'; exit }
try {
    if ($device.BluetoothAddress -ne $address) { 'mismatch'; exit }
    $props = [string[]]@('System.Devices.Aep.IsPaired','System.Devices.Aep.CanPair')
    $id = $device.DeviceInformation.Id
    $row = Wait-RoboDevice ($info::CreateFromIdAsync($id,$props,$kind::AssociationEndpoint)) $info 5000
    if ($null -eq $row) { 'unknown'; exit }
    if ($row.Id -ne $id -or $row.Name -ne 'AiDiy PieCar BT') { 'mismatch'; exit }
    if ($row.Pairing.IsPaired) { 'paired'; exit }
    if (-not $row.Pairing.CanPair) { 'unavailable'; exit }
    $resultType = [Windows.Devices.Enumeration.DevicePairingResult,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
    try {
        $result = Wait-RoboDevice ($row.Pairing.PairAsync()) $resultType 60000
        switch ([string]$result.Status) {
            'Paired' { 'registered' }
            'AlreadyPaired' { 'paired' }
            'PairingCanceled' { 'cancelled' }
            'AuthenticationTimeout' { 'timeout' }
            default { 'failed' }
        }
    } catch { if ($_.Exception.Message -eq 'Timeout') { 'timeout' } else { 'failed' } }
} finally { $device.Dispose() }
`

function windowsCheck(query, allowed, {input,signal}={}) {
  if (process.platform !== 'win32') return Promise.resolve('unknown')
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
  return new Promise(resolve => {
    const child = execFile(exe,['-NoProfile','-NonInteractive','-NoLogo','-Command',winrt+query],
      {windowsHide:true,timeout:input ? 80000 : 8500,maxBuffer:8192,signal},(error,stdout) => {
        const state = stdout?.trim()
        if (signal?.aborted) return resolve('cancelled')
        if (input && error?.killed) return resolve('timeout')
        resolve(!error && allowed.includes(state) ? state : 'unknown')
      })
    if (input) {
      // アドレスは引数・ログ・設定ファイルに残さない。
      child.stdin.on('error',()=>resolve('unknown'))
      child.stdin.end(input+'\n','ascii')
    }
  })
}

const checkBluetooth = () => windowsCheck(adapterQuery,['absent','classic','no-central','ready','off'])
const checkPiecarPairing = () => windowsCheck(pairingQuery,['paired','unpaired'])
function pairSelectedPiecar(id,signal) {
  if (typeof id !== 'string' || !/^(?:[\da-f]{2}:){5}[\da-f]{2}$/i.test(id)) return Promise.resolve('unknown')
  return windowsCheck(pairSelection,
    ['paired','registered','mismatch','unavailable','failed','timeout','cancelled','unknown'],{input:id,signal})
}
module.exports = {checkBluetooth,checkPiecarPairing,pairSelectedPiecar}
