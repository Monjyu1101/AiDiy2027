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
function Confirm-WfdTarget($target, [Type]$resultType) {
    if ($target.Pairing.IsPaired) { return }
    if (-not $target.Pairing.CanPair) { throw 'WFD_PAIRING_REQUIRED' }
    $result = Wait-Wfd ($target.Pairing.PairAsync()) $resultType 40000 'WFD_PAIRING_TIMEOUT'
    $status = [string]$result.Status
    switch ($status) {
        'Paired' { return }
        'AlreadyPaired' { return }
        'PairingCanceled' { throw 'WFD_PAIRING_CANCELED' }
        'RejectedByHandler' { throw 'WFD_PAIRING_CANCELED' }
        default { throw 'WFD_PAIRING_REQUIRED' }
    }
}
$device = $null
try {
    $name = [Console]::ReadLine()
    $expected = [Console]::ReadLine()
    $selector = $wfd::GetDeviceSelector($selectorType::AssociationEndpoint)
    $props = [string[]]@('System.Devices.Aep.IsPaired', 'System.Devices.Aep.CanPair')
    $rows = @(Wait-Wfd ($info::FindAllAsync($selector, $props, $kind::AssociationEndpoint)) $collection 18000 'WindowsのWi-Fi Direct機器の検索がタイムアウトしました。')
    $target = Select-WfdTarget $rows $name
    $pairingResult = [Windows.Devices.Enumeration.DevicePairingResult,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
    Confirm-WfdTarget $target $pairingResult
    # Prefer client mode: the Pi needs to host the P2P group and DHCP.
    $parameters = $connectionType::new()
    $parameters.GroupOwnerIntent = 0
    $device = Wait-Wfd ($wfd::FromIdAsync($target.Id, $parameters)) $wfd 38000 'Wi-Fi Directの接続がタイムアウトしました。車体の待機状態とDHCPを確認してください。'
    if ($null -eq $device) { throw 'Wi-Fi Directの接続を確立できません。車体の待機状態とDHCPを確認してください。' }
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
