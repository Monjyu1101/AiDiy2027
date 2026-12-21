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
function Wait-RoboDevice($operation, [Type]$type) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    if (-not $task.Wait(3000)) { throw 'Timeout' }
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

// 検索やペアリングは開始しない。既に登録済みの同名機器があるかだけを返す。
const pairingQuery = `
$le = [Windows.Devices.Bluetooth.BluetoothLEDevice,Windows.Devices.Bluetooth,ContentType=WindowsRuntime]
$info = [Windows.Devices.Enumeration.DeviceInformation,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$collection = [Windows.Devices.Enumeration.DeviceInformationCollection,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$selector = $le::GetDeviceSelectorFromPairingState($true)
$rows = Wait-RoboDevice ($info::FindAllAsync($selector, [string[]]@())) $collection
if ($rows | Where-Object { $_.Name -eq 'AiDiy PieCar' -and $_.Pairing.IsPaired }) { 'paired' }
else { 'unpaired' }
`

function windowsCheck(query, allowed) {
  if (process.platform !== 'win32') return Promise.resolve('unknown')
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
  return new Promise(resolve => {
    execFile(exe,['-NoProfile','-NonInteractive','-NoLogo','-Command',winrt+query],
      {windowsHide:true,timeout:8500,maxBuffer:8192},(error,stdout) => {
        const state = stdout?.trim()
        resolve(!error && allowed.includes(state) ? state : 'unknown')
      })
  })
}

const checkBluetooth = () => windowsCheck(adapterQuery,['absent','classic','no-central','ready','off'])
const checkPiecarPairing = () => windowsCheck(pairingQuery,['paired','unpaired'])
module.exports = {checkBluetooth,checkPiecarPairing}
