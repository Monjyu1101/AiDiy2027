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
function Wait-Wfd($operation, [Type]$type, [int]$milliseconds, [string]$timeout) {
    # Windows PowerShell projects IAsyncOperation as a COM object without a Cancel() method.
    $cancel = [Threading.CancellationTokenSource]::new()
    try {
        $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation, $cancel.Token))
        if (-not $task.Wait($milliseconds)) {
            $cancel.Cancel()
            throw $timeout
        }
        $task.GetAwaiter().GetResult()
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
function Write-WfdStage([string]$stage, [int]$attempt=0, [int]$limit=0) {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @{stage=$stage; attempt=$attempt; limit=$limit}))
}
function Get-WfdScan([int]$timeout) {
    $selector = $wfd::GetDeviceSelector($selectorType::AssociationEndpoint)
    $props = [string[]]@('System.Devices.Aep.IsPaired', 'System.Devices.Aep.CanPair')
    Wait-Wfd ($info::FindAllAsync($selector, $props, $kind::AssociationEndpoint)) $collection $timeout 'WFD_SCAN_TIMEOUT'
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
            return Select-WfdTarget $rows $name
        } catch {
            if ($_.Exception.Message -cnotin 'WFD_NOT_FOUND','WFD_SCAN_TIMEOUT') { throw }
            $reason = $_.Exception.Message
        }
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
$device = $null
try {
    $name = [Console]::ReadLine()
    $expected = [Console]::ReadLine()
    $target = Find-WfdTarget $name
    $pairingResult = [Windows.Devices.Enumeration.DevicePairingResult,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
    $parameters = New-WfdClientParameters
    if (-not $target.Pairing.IsPaired) { Write-WfdStage 'pairing' }
    Confirm-WfdTarget $target $pairingResult $parameters
    Write-WfdStage 'link'
    $device = Wait-Wfd ($wfd::FromIdAsync($target.Id, $parameters)) $wfd 38000 'Wi-Fi Directの接続がタイムアウトしました。車体の待機状態とDHCPを確認してください。'
    if ($null -eq $device) { throw 'Wi-Fi Directの接続を確立できません。車体の待機状態とDHCPを確認してください。' }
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
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
} finally {
    if ($null -ne $device) { $device.Dispose() }
}
