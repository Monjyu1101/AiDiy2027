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
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and
    $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1
function Wait-Wfd($operation, [Type]$type, [int]$milliseconds) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
    if (-not $task.Wait($milliseconds)) { $operation.Cancel(); throw 'Wi-Fi Direct timeout' }
    $task.GetAwaiter().GetResult()
}
$device = $null
try {
    $name = [Console]::ReadLine()
    $expected = [Console]::ReadLine()
    $selector = $wfd::GetDeviceSelector($selectorType::AssociationEndpoint)
    $props = [string[]]@('System.Devices.Aep.IsPaired')
    $rows = @(Wait-Wfd ($info::FindAllAsync($selector, $props, $kind::AssociationEndpoint)) $collection 12000 |
        Where-Object { $_.Name -ceq $name -and $_.Pairing.IsPaired })
    if ($rows.Count -eq 0) { throw 'WFD_PAIRING_REQUIRED' }
    if ($rows.Count -ne 1) { throw 'WFD_MULTIPLE_MATCHES' }
    # Prefer client mode: the Pi needs to host the P2P group and DHCP.
    $parameters = $connectionType::new()
    $parameters.GroupOwnerIntent = 0
    $device = Wait-Wfd ($wfd::FromIdAsync($rows[0].Id, $parameters)) $wfd 25000
    if ($null -eq $device) { throw 'Windows could not create a Wi-Fi Direct session.' }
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
