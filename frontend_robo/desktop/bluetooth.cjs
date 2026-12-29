// Windows では Bluetooth Classic 専用の USB 機器でも Web Bluetooth API が見える。
// 起動時の診断は読み取りのみ。登録処理は一覧で選んだ BLE 機器だけに限る。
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

// 3機種とも未登録のときだけ WinRT の確認イベントを扱う。PowerShell の実行スレッドは
// 結果を待っているので、別スレッドからの通知にはインメモリの .NET ハンドラーで応じる。
// Windows の承認 UI・PIN 要求は代行しない。本体の選択と照合は呼び出し元で完了済み。
const registration = String.raw`
$refs = @('System.dll','System.Core.dll')
foreach ($name in 'System.Runtime.WindowsRuntime','System.Runtime','System.Runtime.InteropServices.WindowsRuntime') {
    $refs += [System.Reflection.Assembly]::LoadWithPartialName($name).Location
}
foreach ($name in 'Windows.Devices','Windows.Foundation','Windows.Storage') {
    $refs += "$env:windir\System32\WinMetadata\$name.winmd"
}
$src = @"
using System;
using System.IO;
using System.Diagnostics;
using System.Threading;
using Windows.Devices.Enumeration;
using Windows.Foundation;

public static class RoboDevicePairing {
    public static string Pair(DeviceInformation device) {
        var pairing = device.Pairing.Custom;
        var id = device.Id;
        int confirmed = 0;
        TypedEventHandler<DeviceInformationCustomPairing, DevicePairingRequestedEventArgs> confirm =
            (sender, request) => {
                if (request.PairingKind == DevicePairingKinds.ConfirmOnly &&
                    request.DeviceInformation.Id == id &&
                    String.IsNullOrEmpty(request.Pin) &&
                    Interlocked.CompareExchange(ref confirmed, 1, 0) == 0)
                    request.Accept();
            };
        // The parent closes its end of the pipe on cancellation or exit.
        var stop = new StreamReader(Console.OpenStandardInput()).ReadLineAsync();
        if (stop.IsCompleted) return "PairingCanceled";
        pairing.PairingRequested += confirm;
        try {
            var elapsed = Stopwatch.StartNew();
            var op = pairing.PairAsync(DevicePairingKinds.ConfirmOnly, DevicePairingProtectionLevel.Encryption);
            while (op.Status == AsyncStatus.Started) {
                if (stop.IsCompleted || elapsed.ElapsedMilliseconds >= 60000) {
                    op.Cancel();
                    return stop.IsCompleted ? "PairingCanceled" : "AuthenticationTimeout";
                }
                Thread.Sleep(80);
            }
            if (op.Status == AsyncStatus.Canceled) return "PairingCanceled";
            return op.GetResults().Status.ToString();
        } finally {
            pairing.PairingRequested -= confirm;
        }
    }
}
"@
$params = [System.CodeDom.Compiler.CompilerParameters]::new()
$params.GenerateInMemory = $true
$params.ReferencedAssemblies.AddRange([string[]]$refs)
$builder = [Microsoft.CSharp.CSharpCodeProvider]::new()
$build = $builder.CompileAssemblyFromSource($params, $src)
if ($build.Errors.HasErrors) { 'failed'; exit }
$custom = $build.CompiledAssembly.GetType('RoboDevicePairing')
$status = $custom::Pair($row)
`

// 選択した BLE 機器だけ照合する。確認画面が必要な場合は Windows に任せる。
// コマンドに埋め込む機種名は固定。選択したアドレスは標準入力でのみ渡す。
const pairSelection = deviceName => deviceTypes + `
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
    if ($row.Id -ne $id -or $row.Name -ne '${deviceName}') { 'mismatch'; exit }
    if ($row.Pairing.IsPaired) { 'paired'; exit }
    if (-not $row.Pairing.CanPair) { 'unavailable'; exit }
    try {
${registration}
        switch ($status) {
            'Paired' { 'registered' }
            'AlreadyPaired' { 'paired' }
            'PairingCanceled' { 'cancelled' }
            'AuthenticationTimeout' { 'timeout' }
            'OperationAlreadyInProgress' { 'busy' }
            'NotReadyToPair' { 'unavailable' }
            'AccessDenied' { 'denied' }
            'AuthenticationNotAllowed' { 'denied' }
            'ConnectionRejected' { 'rejected' }
            'AuthenticationFailure' { 'authentication' }
            'ProtectionLevelCouldNotBeMet' { 'authentication' }
            default { 'failed' }
        }
    } catch { if ($_.Exception.Message -eq 'Timeout') { 'timeout' } else { 'failed' } }
} finally { $device.Dispose() }
`

function windowsCheck(query, allowed, {input,signal}={}) {
  if (process.platform !== 'win32') return Promise.resolve('unknown')
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
  if (signal?.aborted) return Promise.resolve('cancelled')
  return new Promise(resolve => {
    const cancel = () => child.stdin.end()
    const child = execFile(exe,['-NoProfile','-NonInteractive','-NoLogo','-Command',winrt+query],
      {windowsHide:true,timeout:input ? 80000 : 8500,maxBuffer:8192},(error,stdout) => {
        signal?.removeEventListener('abort',cancel)
        const state = stdout?.trim()
        if (signal?.aborted) return resolve('cancelled')
        if (input && error?.killed) return resolve('timeout')
        resolve(!error && allowed.includes(state) ? state : 'unknown')
      })
    if (input) {
      // アドレスは引数・ログ・設定ファイルに残さない。
      child.stdin.on('error',()=>resolve('unknown'))
      // 中止時は WinRT の登録を先に取り消す。子プロセスの強制終了だけでは登録が残ることがある。
      signal?.addEventListener('abort',cancel,{once:true})
      child.stdin.write(input+'\n','ascii')
    }
  })
}

const checkBluetooth = () => windowsCheck(adapterQuery,['absent','classic','no-central','ready','off'])
const checkPiecarPairing = () => windowsCheck(pairingQuery,['paired','unpaired'])
function pairSelected(id,signal,deviceName) {
  if (typeof id !== 'string' || !/^(?:[\da-f]{2}:){5}[\da-f]{2}$/i.test(id)) return Promise.resolve('unknown')
  const allowed = ['paired','registered','mismatch','unavailable','failed','timeout','cancelled','unknown',
    'busy','denied','rejected','authentication']
  return windowsCheck(pairSelection(deviceName),allowed,{input:id,signal})
}
const pairSelectedPiecar = (id,signal) => pairSelected(id,signal,'AiDiy PieCar BT')
const pairSelectedEsp32dsp = (id,signal) => pairSelected(id,signal,'AiDiy ESP32 Display')
const pairSelectedTinybit = (id,signal) => pairSelected(id,signal,'AiDiy Tiny Bit')
module.exports = {checkBluetooth,checkPiecarPairing,pairSelectedPiecar,pairSelectedEsp32dsp,pairSelectedTinybit}
