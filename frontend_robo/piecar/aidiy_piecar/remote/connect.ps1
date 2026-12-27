$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$wfd = [Windows.Devices.WiFiDirect.WiFiDirectDevice,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
$connectionType = [Windows.Devices.WiFiDirect.WiFiDirectConnectionParameters,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
$selectorType = [Windows.Devices.WiFiDirect.WiFiDirectDeviceSelectorType,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
$info = [Windows.Devices.Enumeration.DeviceInformation,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$kind = [Windows.Devices.Enumeration.DeviceInformationKind,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$collection = [Windows.Devices.Enumeration.DeviceInformationCollection,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 2 -and
    $_.GetParameters()[1].ParameterType -eq [Threading.CancellationToken] -and
    $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
function Wait-WfdTask($task, [int]$milliseconds, [string]$timeout, $cancel) {
    try {
        $finished = $task.Wait($milliseconds)
    } catch {
        # AggregateException の内側にある WinRT の戻り値だけを取り出す。
        # OS の詳細メッセージ（機器識別子など）は表示・記録しない。
        $code = $_.Exception.GetBaseException().HResult.ToString('X8')
        if ($timeout -ceq 'WFD_SCAN_TIMEOUT') { throw "Windows の機器検索に失敗しました（0x$code）。" }
        if ($timeout -ceq 'WFD_PAIRING_TIMEOUT') { throw "Windows のペアリングに失敗しました（0x$code）。" }
        throw "WFD_LINK_FAILED_$code"
    }
    if (-not $finished) {
        $cancel.Cancel()
        throw $timeout
    }
    $task.GetAwaiter().GetResult()
}
function Wait-Wfd($operation, [Type]$type, [int]$milliseconds, [string]$timeout) {
    # Windows PowerShell projects IAsyncOperation as a COM object without a Cancel() method.
    $cancel = [Threading.CancellationTokenSource]::new()
    try {
        $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation, $cancel.Token))
        Wait-WfdTask $task $milliseconds $timeout $cancel
    } finally {
        $cancel.Dispose()
    }
}
function Select-WfdTarget($rows, [string]$name) {
    $candidates = @($rows | Where-Object { $_.Name -ceq $name })
    if ($candidates.Count -eq 0) { throw 'WFD_NOT_FOUND' }
    if ($candidates.Count -ne 1) { throw 'WFD_MULTIPLE_MATCHES' }
    $candidates[0]
}
function Write-WfdStage([string]$stage, [int]$attempt=0, [int]$limit=0, [int]$waitSeconds=0) {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @{stage=$stage; attempt=$attempt; limit=$limit; waitSeconds=$waitSeconds}))
}
function Get-WfdScan([int]$timeout) {
    $selector = $wfd::GetDeviceSelector($selectorType::AssociationEndpoint)
    $props = [string[]]@('System.Devices.Aep.IsPaired', 'System.Devices.Aep.CanPair', 'System.Devices.Aep.IsPresent')
    Wait-Wfd ($info::FindAllAsync($selector, $props, $kind::AssociationEndpoint)) $collection $timeout 'WFD_SCAN_TIMEOUT'
}
function Test-WfdPresent($target) {
    # 登録済みの古いキャッシュを除外する。存在情報のないアダプターでは従来どおり照合する。
    $key = 'System.Devices.Aep.IsPresent'
    $props = $target.Properties
    if ($null -eq $props) { return $true }
    if ($props -is [hashtable]) { return ($props[$key] -ne $false) }
    $dict = [System.Collections.Generic.IReadOnlyDictionary[string,object]]
    if (-not $dict.GetMethod('ContainsKey').Invoke($props, @($key))) { return $true }
    return ($dict.GetMethod('get_Item').Invoke($props, @($key)) -ne $false)
}
function Get-WfdPeer($target, [string]$pinned) {
    if (-not $target.Id) { throw 'WFD_PEER_CHANGED' }
    $hash = [Security.Cryptography.SHA256]::Create()
    try { $bytes = $hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($target.Id)) }
    finally { $hash.Dispose() }
    $id = [BitConverter]::ToString($bytes).Replace('-', '')
    if ($pinned -and ($pinned -cne $id -or -not $target.Pairing.IsPaired)) { throw 'WFD_PEER_CHANGED' }
    return $id
}
function Find-WfdTarget([string]$name) {
    # 初回起動・自動再起動をまたいで探索。毎回、同じ名前の機器が一台だけか照合する。
    # ペアリングや認証をこのループに入れない。中止時は親がこのプロセスを終了する。
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $limit = 8
    $reason = 'WFD_NOT_FOUND'
    for ($attempt = 1; $attempt -le $limit; $attempt++) {
        if ($attempt -gt 1) { Start-Sleep -Milliseconds 750 }
        $remaining = 90000 - [int]$clock.ElapsedMilliseconds
        if ($remaining -lt 1000) { break }
        Write-WfdStage 'search' $attempt $limit
        try {
            $rows = @(Get-WfdScan ([Math]::Min(18000, $remaining)))
            $match = Select-WfdTarget $rows $name
            if (Test-WfdPresent $match) { return $match }
            $reason = 'WFD_NOT_FOUND'
        } catch {
            if ($_.Exception.Message -cnotin 'WFD_NOT_FOUND','WFD_SCAN_TIMEOUT') { throw }
            $reason = $_.Exception.Message
        }
    }
    # 子機の差し替え時は通常の Wi-Fi が稼働しても Direct の仮想ポートがないことがある。
    # 実際に検索が失敗した後だけ確認し、診断 API が使えなくても本来の結果を残す。
    if ($reason -ceq 'WFD_NOT_FOUND') {
        try {
            $adapters = @(Get-NetAdapter -IncludeHidden -ErrorAction Stop)
            if ($adapters.Count -and -not ($adapters | Where-Object {
                $_.InterfaceDescription -like 'Microsoft Wi-Fi Direct Virtual Adapter*' -and $_.Status -ne 'Disabled'
            })) { $reason = 'WFD_NO_VIRTUAL_ADAPTER' }
        } catch {}
    }
    throw $reason
}
function New-WfdClientParameters {
    # 初回ペアリングの時点で、Pi をグループオーナーにする交渉を指定する。
    # Windows 側でグループを作る Invitation では Pi の DHCP を利用できない。
    $procedure = [Windows.Devices.WiFiDirect.WiFiDirectPairingProcedure,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
    $method = [Windows.Devices.WiFiDirect.WiFiDirectConfigurationMethod,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
    $parameters = $connectionType::new()
    $parameters.GroupOwnerIntent = 0
    $parameters.PreferredPairingProcedure = $procedure::GroupOwnerNegotiation
    # Windows PowerShell では WinRT のリストが __ComObject として返る。
    $list = [System.Collections.Generic.ICollection`1].MakeGenericType($method)
    $methods = $parameters.PreferenceOrderedConfigurationMethods
    [void]$list.GetMethod('Clear').Invoke($methods, $null)
    [void]$list.GetMethod('Add').Invoke($methods, @($method::PushButton))
    return $parameters
}
function Get-WfdPairingType {
    # Wi-Fi Direct の PushButton は ConfirmOnly。Windows の同意画面は OS に任せる。
    # 通知は別スレッドから届くため、PowerShell の Runspace に依存しないハンドラーを使う。
    $code = @"
using System;
using Windows.Devices.Enumeration;
using Windows.Devices.WiFiDirect;
using Windows.Foundation;

public sealed class PieCarPairing : IDisposable {
    private readonly DeviceInformationCustomPairing source;
    private readonly string target;

    public PieCarPairing(DeviceInformation device) {
        target = device.Id;
        source = device.Pairing.Custom;
        source.PairingRequested += OnRequest;
    }
    private void OnRequest(DeviceInformationCustomPairing sender, DevicePairingRequestedEventArgs request) {
        if (request.PairingKind == DevicePairingKinds.ConfirmOnly && request.DeviceInformation.Id == target)
            request.Accept();
    }
    public IAsyncOperation<DevicePairingResult> Start(WiFiDirectConnectionParameters settings) {
        return source.PairAsync(DevicePairingKinds.ConfirmOnly, DevicePairingProtectionLevel.Default, settings);
    }
    public void Dispose() { source.PairingRequested -= OnRequest; }
}
"@
    $meta = Join-Path $env:SystemRoot 'System32\WinMetadata'
    $options = New-Object System.CodeDom.Compiler.CompilerParameters
    $options.GenerateInMemory = $true
    $refs = @("$meta\Windows.Devices.winmd", "$meta\Windows.Foundation.winmd", [System.WindowsRuntimeSystemExtensions].Assembly.Location)
    foreach ($assembly in 'System.Runtime', 'System.Runtime.InteropServices.WindowsRuntime') {
        $refs += [Reflection.Assembly]::Load("$assembly, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a").Location
    }
    $options.ReferencedAssemblies.AddRange([string[]]$refs)
    $compiler = New-Object Microsoft.CSharp.CSharpCodeProvider
    try { $result = $compiler.CompileAssemblyFromSource($options, $code) }
    finally { $compiler.Dispose() }
    if ($result.Errors.HasErrors) { throw 'WFD_PAIRING_HANDLER' }
    return $result.CompiledAssembly.GetType('PieCarPairing')
}
function New-WfdPairing($target) {
    $type = Get-WfdPairingType
    return $type::new($target)
}
function Confirm-WfdTarget($target, [Type]$resultType, $parameters) {
    if ($target.Pairing.IsPaired) { return }
    if (-not $target.Pairing.CanPair) { throw 'WFD_NOT_PAIRABLE' }
    $custom = New-WfdPairing $target
    try { $result = Wait-Wfd ($custom.Start($parameters)) $resultType 70000 'WFD_PAIRING_TIMEOUT' }
    finally { $custom.Dispose() }
    $status = [string]$result.Status
    switch ($status) {
        'Paired' { return }
        'AlreadyPaired' { return }
        'PairingCanceled' { throw 'WFD_PAIRING_CANCELED' }
        'RejectedByHandler' { throw 'WFD_PAIRING_CANCELED' }
        'AuthenticationTimeout' { throw 'WFD_PAIRING_TIMEOUT' }
        'OperationAlreadyInProgress' { throw 'WFD_PAIRING_BUSY' }
        'ConnectionRejected' { throw 'WFD_PAIRING_REJECTED' }
        'AuthenticationFailure' { throw 'WFD_PAIRING_REJECTED' }
        default { throw ('WFD_PAIRING_RESULT_' + $status) }
    }
}
function New-WfdLink($target, $parameters) {
    if ($null -eq $parameters) {
        # 再検索で同じ登録先を確認済み。Windows に保存された接続条件を使用する。
        return Wait-Wfd ($wfd::FromIdAsync($target.Id)) $wfd 38000 'WFD_LINK_TIMEOUT'
    }
    Wait-Wfd ($wfd::FromIdAsync($target.Id, $parameters)) $wfd 38000 'WFD_LINK_TIMEOUT'
}
function Open-WfdLink($target, $parameters, [bool]$registered) {
    # 登録済み機器の一時的なリンク失敗だけを一度再試行。ペアリング・認証は繰り返さない。
    for ($n=0; $n -lt 2; $n++) {
        try {
            $link = New-WfdLink $target $parameters
            if ($null -eq $link) { throw 'WFD_LINK_EMPTY' }
            return $link
        } catch {
            $why = $_.Exception.Message
            if ($n -or -not $registered -or $why -cnotmatch '^WFD_LINK_(EMPTY|FAILED_(8007001F|80004005|80070490|800704CF|80070079|800705B4|80070102))$') {
                throw
            }
            if ($why -ceq 'WFD_LINK_FAILED_8007001F') {
                # PC 未参加のグループが解消し、Pi が待機に戻るまで待つ。
                $seconds = 17
                Write-WfdStage 'retry' 2 2 $seconds
                Start-Sleep -Milliseconds ($seconds * 1000)
                $rows = @(Get-WfdScan 12000)
                $fresh = Select-WfdTarget $rows $target.Name
                if (-not $target.Id -or $fresh.Id -cne $target.Id -or -not $fresh.Pairing.IsPaired) {
                    throw 'WFD_PEER_CHANGED'
                }
                if (-not (Test-WfdPresent $fresh)) { throw 'WFD_NOT_FOUND' }
                $target = $fresh
                $parameters = New-WfdClientParameters
                Write-WfdStage 'link'
            } else {
                Write-WfdStage 'retry'
                Start-Sleep -Milliseconds 3500
            }
        }
    }
}
$device = $null
try {
    $name = [Console]::ReadLine()
    $expected = [Console]::ReadLine()
    $pinned = [Console]::ReadLine()
    $useSaved = [Console]::ReadLine() -ceq 'saved'
    $target = Find-WfdTarget $name
    $peer = Get-WfdPeer $target $pinned
    $registered = $target.Pairing.IsPaired
    if ($useSaved -and -not $pinned) { throw 'WFD_PEER_CHANGED' }
    $parameters = if (-not $useSaved) { New-WfdClientParameters }
    if (-not $registered) {
        Write-WfdStage 'pairing'
        $pairingResult = [Windows.Devices.Enumeration.DevicePairingResult,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
        Confirm-WfdTarget $target $pairingResult $parameters
    }
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @{stage='peer'; peer=$peer; registered=$registered}))
    Write-WfdStage 'link'
    $device = Open-WfdLink $target $parameters ($registered -and -not $pinned)
    Write-WfdStage 'ip'
    $deadline = [DateTime]::UtcNow.AddSeconds(18)
    do {
        $pairs = @($device.GetConnectionEndpointPairs() | ForEach-Object {
            @{local=$_.LocalHostName.CanonicalName; remote=$_.RemoteHostName.CanonicalName}
        })
        if ($pairs | Where-Object { $_.remote -eq $expected -and $_.local -match '^[0-9]+(\.[0-9]+){3}$' -and
            $_.local -notmatch '^(0\.0\.0\.0$|127\.|169\.254\.)' -and $_.local -ne $expected }) { break }
        Start-Sleep -Milliseconds 150
    } while ([DateTime]::UtcNow -lt $deadline)
    ConvertTo-Json -InputObject @($pairs) -Compress
    [void][Console]::ReadLine()
} catch {
    $why = $_.Exception.Message
    if ($why -cnotmatch '^(WFD_[A-Za-z0-9_]+|Windows の(ペアリング|機器検索)に失敗しました（0x[0-9A-F]{8}）。)$') {
        $why = "Windows の Wi-Fi Direct を確認してください（0x$($_.Exception.GetBaseException().HResult.ToString('X8'))）。"
    }
    [Console]::Error.WriteLine($why)
    exit 1
} finally {
    if ($null -ne $device) { $device.Dispose() }
}
