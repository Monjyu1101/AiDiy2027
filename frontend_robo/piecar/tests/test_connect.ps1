# Windows API calls are mocked; this verifies the actual helper code on any PowerShell host.
$ErrorActionPreference = 'Stop'
$tokens = $errors = $null
$path = Join-Path $PSScriptRoot '../aidiy_piecar/remote/connect.ps1'
$source = Get-Content -LiteralPath $path -Raw -Encoding UTF8
$ast = [System.Management.Automation.Language.Parser]::ParseInput($source, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw ($errors -join '; ') }
foreach ($name in 'Test-WfdPresent', 'Get-WfdPeer', 'Wait-WfdTask', 'Open-WfdLink', 'Select-WfdTarget', 'Find-WfdTarget', 'Confirm-WfdTarget', 'New-WfdClientParameters', 'Get-WfdPairingType') {
    $fn = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name }, $false)
    if ($null -eq $fn) { throw "Missing helper: $name" }
    . ([scriptblock]::Create($fn.Extent.Text))
}
function Wait-Wfd($operation, [Type]$type, [int]$milliseconds, [string]$timeout) {
    if ($milliseconds -ne 70000 -or $timeout -ne 'WFD_PAIRING_TIMEOUT') { throw 'Bad wait settings' }
    if ($operation -eq 'timeout') { throw $timeout }
    [pscustomobject]@{Status=$operation}
}
function New-WfdPairing($target) { return $target.Pairing }
function New-Peer($name, $paired, $canPair, $status, $id='peer-A') {
    $pairing = [pscustomobject]@{IsPaired=$paired; CanPair=$canPair; Result=$status; Calls=0; Disposed=0}
    $pairing | Add-Member ScriptMethod Dispose { $this.Disposed++ }
    $pairing | Add-Member ScriptMethod Start {
        if ($args.Count -ne 1 -or $args[0].GroupOwnerIntent -ne 0) {
            throw 'Missing client settings during first pairing'
        }
        $this.Calls++
        $this.Result
    }
    [pscustomobject]@{Name=$name; Id=$id; Pairing=$pairing}
}
function Expect-Failure([scriptblock]$body, [string]$wanted) {
    try { & $body } catch {
        if ($_.Exception.Message -ceq $wanted) { return }
        throw
    }
    throw "Expected failure: $wanted"
}
$peer = New-Peer 'PieCar' $true $false 'Failed'
$pinned = Get-WfdPeer $peer ''
if ($pinned -cnotmatch '^[0-9A-F]{64}$' -or (Get-WfdPeer $peer $pinned) -cne $pinned) {throw 'Peer identity'}
Expect-Failure { Get-WfdPeer (New-Peer 'PieCar' $true $false 'Failed' 'peer-B') $pinned } 'WFD_PEER_CHANGED'
Expect-Failure { Get-WfdPeer (New-Peer 'PieCar' $false $true 'Paired') $pinned } 'WFD_PEER_CHANGED'
if ((Select-WfdTarget @($peer, (New-Peer 'piecar' $true $true 'Paired')) 'PieCar') -ne $peer) {throw 'Wrong peer'}
Expect-Failure {Select-WfdTarget @($peer) 'missing'} 'WFD_NOT_FOUND'
Expect-Failure {Select-WfdTarget @($peer, $peer) 'PieCar'} 'WFD_MULTIPLE_MATCHES'
# Windows の無線は使わず、起動待ち・検索時間切れ・重複機器を再現する。
function Start-Sleep([int]$Milliseconds) {
    if ($Milliseconds -ne 750) { throw 'Unexpected scan interval' }
}
function Write-WfdStage($stage,$attempt,$limit) {
    if ($stage -ne 'search' -or $attempt -ne ($script:scans + 1) -or $limit -ne 8) { throw 'Unexpected progress' }
}
function Get-NetAdapter([switch]$IncludeHidden, $ErrorAction) {
    if ($script:scenario -eq 'no-port') { return [pscustomobject]@{InterfaceDescription='Wi-Fi'} }
    [pscustomobject]@{InterfaceDescription='Microsoft Wi-Fi Direct Virtual Adapter #3';Status='Disconnected'}
}
function Get-WfdScan($timeout) {
    $script:scans++
    if ($timeout -lt 1000 -or $timeout -gt 18000) { throw 'Bad scan timeout' }
    switch ($script:scenario) {
        'cached' {
            if ($script:scans -gt 1) { return $peer }
            $stale = New-Peer 'PieCar' $true $false 'Failed'
            $stale | Add-Member NoteProperty Properties @{'System.Devices.Aep.IsPresent'=$false}
            return $stale
        }
        'boot' {
            if ($script:scans -eq 1) { throw 'WFD_SCAN_TIMEOUT' }
            if ($script:scans -eq 2) { return New-Peer 'other' $true $false 'Paired' }
            return $peer
        }
        'multiple' { return @($peer,$peer) }
        'failed' { throw 'adapter unavailable' }
        'timeout' { throw 'WFD_SCAN_TIMEOUT' }
        'empty' { return @() }
        'ready' { return $peer }
    }
}
foreach ($scenario in 'ready','cached','boot','multiple','failed','timeout','empty','no-port') {
    $script:scans=0
    switch ($scenario) {
        'ready' { if ((Find-WfdTarget 'PieCar') -ne $peer -or $scans -ne 1) { throw 'First scan' } }
        'cached' { if ((Find-WfdTarget 'PieCar') -ne $peer -or $scans -ne 2) { throw 'Used stale cache' } }
        'boot' { if ((Find-WfdTarget 'PieCar') -ne $peer -or $scans -ne 3) { throw 'Discovery during boot' } }
        'multiple' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_MULTIPLE_MATCHES' }
        'failed' { Expect-Failure { Find-WfdTarget 'PieCar' } 'adapter unavailable' }
        'timeout' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_SCAN_TIMEOUT' }
        'empty' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_NOT_FOUND' }
        'no-port' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_NO_VIRTUAL_ADAPTER' }
    }
    if ($scenario -in 'multiple','failed' -and $scans -ne 1) { throw 'Unsafe retry' }
    if ($scenario -in 'timeout','empty' -and $scans -ne 8) { throw 'Missing search limit' }
    if ($peer.Pairing.Calls) { throw 'Discovery started pairing' }
}
Confirm-WfdTarget $peer ([object])
if ($peer.Pairing.Calls) {throw 'Re-pairing registered peer'}
$peer.Pairing.IsPaired = $false
Expect-Failure {Confirm-WfdTarget $peer ([object])} 'WFD_NOT_PAIRABLE'
if ($peer.Pairing.Calls) {throw 'Tried pairing unsupported peer'}
$client = [pscustomobject]@{GroupOwnerIntent=0}
foreach ($status in 'Paired', 'AlreadyPaired', 'PairingCanceled', 'Failed', 'timeout', 'AuthenticationTimeout',
                    'ConnectionRejected', 'AuthenticationFailure', 'OperationAlreadyInProgress') {
    $p = New-Peer 'PieCar' $false $true $status
    $attempt = {Confirm-WfdTarget $p ([object]) $client}
    switch ($status) {
        'PairingCanceled' { Expect-Failure $attempt 'WFD_PAIRING_CANCELED' }
        'Failed' { Expect-Failure $attempt 'WFD_PAIRING_RESULT_Failed' }
        'timeout' { Expect-Failure $attempt 'WFD_PAIRING_TIMEOUT' }
        'AuthenticationTimeout' { Expect-Failure $attempt 'WFD_PAIRING_TIMEOUT' }
        'OperationAlreadyInProgress' { Expect-Failure $attempt 'WFD_PAIRING_BUSY' }
        'ConnectionRejected' { Expect-Failure $attempt 'WFD_PAIRING_REJECTED' }
        'AuthenticationFailure' { Expect-Failure $attempt 'WFD_PAIRING_REJECTED' }
        default { & $attempt }
    }
    if ($p.Pairing.Calls -ne 1) {throw "Pairing not requested once: $status"}
    if ($p.Pairing.Disposed -ne 1) {throw "Pairing handler not released: $status"}
}
if ($PSVersionTable.PSEdition -eq 'Desktop') {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    if ((Get-WfdPairingType).Name -ne 'PieCarPairing') {throw 'Cannot create the WinRT pairing handler'}
    $connectionType = [Windows.Devices.WiFiDirect.WiFiDirectConnectionParameters,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
    $method = [Windows.Devices.WiFiDirect.WiFiDirectConfigurationMethod,Windows.Devices.WiFiDirect,ContentType=WindowsRuntime]
    $actual = New-WfdClientParameters
    $methods = $actual.PreferenceOrderedConfigurationMethods
    if ($actual.GroupOwnerIntent -ne 0 -or [string]$actual.PreferredPairingProcedure -ne 'GroupOwnerNegotiation' -or
        [System.Collections.Generic.ICollection`1].MakeGenericType($method).GetProperty('Count').GetValue($methods) -ne 1 -or
        [System.Collections.Generic.IList`1].MakeGenericType($method).GetProperty('Item').GetValue($methods,@(0)) -ne $method::PushButton) {
        throw 'Incorrect Windows Wi-Fi Direct client parameters'
    }
}
# The HRESULT is surfaced without disclosing WinRT exception text or peer names.
$failure = [Threading.Tasks.TaskCompletionSource[int]]::new()
$failure.SetException([System.Runtime.InteropServices.COMException]::new("sensitive details", -2147467259))
Expect-Failure { Wait-WfdTask $failure.Task 100 'WFD_LINK_TIMEOUT' $null } 'WFD_LINK_FAILED_80004005'
$pending = [Threading.Tasks.TaskCompletionSource[int]]::new()
$cancel = [Threading.CancellationTokenSource]::new()
Expect-Failure { Wait-WfdTask $pending.Task 1 'WFD_LINK_TIMEOUT' $cancel } 'WFD_LINK_TIMEOUT'
if (-not $cancel.IsCancellationRequested) { throw 'No cancellation' }
$cancel.Dispose()
$pending.SetResult(42)
if ((Wait-WfdTask $pending.Task 1 'WFD_LINK_TIMEOUT' $null) -ne 42) { throw 'No result' }
function New-WfdLink($target, $parameters) {
    $script:links++
    if ($script:links -le $script:faults) { throw $script:failureCode }
    return 43
}
function Start-Sleep([int]$Milliseconds) { if ($Milliseconds -ne 3500) { throw 'Unexpected wait' } }
function Write-WfdStage($stage) { if ($stage -ne 'retry') { throw 'Unexpected stage' } }
$script:links=0
$script:faults=1
$script:failureCode='WFD_LINK_FAILED_80004005'
if ((Open-WfdLink $peer $client $true) -ne 43 -or $links -ne 2) { throw 'Did not retry' }
$script:links=0
Expect-Failure { Open-WfdLink $peer $client $false } $failureCode
if ($links -ne 1) { throw 'Retried first pairing' }
$script:links=0
$script:faults=3
Expect-Failure { Open-WfdLink $peer $client $true } $failureCode
if ($links -ne 2) { throw 'Too many attempts' }
foreach ($failureCode in 'WFD_LINK_FAILED_80070005', 'WFD_LINK_TIMEOUT', 'Canceled') {
    $script:links=0
    Expect-Failure { Open-WfdLink $peer $client $true } $failureCode
    if ($links -ne 1) { throw 'Unsafe retry' }
}
# A failed join is not a pairing failure. Re-scan once after the old group closes.
$peer = New-Peer 'PieCar' $true $false 'Failed'
$freshPeer = New-Peer 'PieCar' $true $false 'Failed'
$newClient = [pscustomobject]@{GroupOwnerIntent=0}
$script:failureCode='WFD_LINK_FAILED_8007001F'
function New-WfdLink($target,$parameters) {
    $script:links++
    if ($script:links -eq 1) { throw $script:failureCode }
    if ($target -ne $freshPeer -or $parameters -ne $newClient) { throw 'Stale endpoint or parameters' }
    if ($script:links -le $script:faults) { throw $script:failureCode }
    return 43
}
function Start-Sleep([int]$Milliseconds) {
    if ($Milliseconds -ne 17000 -or $script:progress -ne 'retry') { throw 'Missing group cleanup wait' }
    $script:progress+=' wait'
}
function Write-WfdStage($stage,$attempt,$limit,$waitSeconds) {
    if ($stage -eq 'retry' -and $attempt -eq 2 -and $limit -eq 2 -and $waitSeconds -eq 17) {
        $script:progress+='retry'
    } elseif ($stage -eq 'link') { $script:progress+=' link' }
    else { throw 'Bad retry status' }
}
function New-WfdClientParameters { $script:progress+=' params'; return $newClient }
function Get-WfdScan($timeout) {
    if ($timeout -ne 12000) { throw 'Unbounded retry search' }
    $script:progress+=' scan'
    switch ($script:scenario) {
        'missing' { return @() }
        'multiple' { return @($peer,$freshPeer) }
        'other' { return New-Peer 'PieCar' $true $false 'Failed' 'peer-B' }
        'unpaired' { return New-Peer 'PieCar' $false $true 'Paired' }
        'timeout' { throw 'WFD_SCAN_TIMEOUT' }
        default { return $freshPeer }
    }
}
foreach ($scenario in 'paired','again','first','multiple','missing','other','unpaired','timeout') {
    $script:progress=''
    $script:links=0
    $script:faults=1
    $retry={Open-WfdLink $peer $client $true}
    switch ($scenario) {
        'paired' { if ((& $retry) -ne 43) { throw 'Join recovery failed' } }
        'again' { $script:faults=3; Expect-Failure $retry $failureCode }
        'first' { Expect-Failure { Open-WfdLink $peer $client $false } $failureCode }
        'multiple' { Expect-Failure $retry 'WFD_MULTIPLE_MATCHES' }
        'missing' { Expect-Failure $retry 'WFD_NOT_FOUND' }
        'other' { Expect-Failure $retry 'WFD_PEER_CHANGED' }
        'unpaired' { Expect-Failure $retry 'WFD_PEER_CHANGED' }
        'timeout' { Expect-Failure $retry 'WFD_SCAN_TIMEOUT' }
    }
    if ($scenario -in 'paired','again') {
        if ($links -ne 2 -or $progress -ne 'retry wait scan params link') { throw 'Bad retry sequence' }
    } elseif ($scenario -eq 'first') {
        if ($links -ne 1 -or $progress) { throw 'Retried initial registration' }
    } elseif ($links -ne 1 -or $progress -ne 'retry wait scan') { throw 'Retried an unverified peer' }
    if ($peer.Pairing.Calls -or $freshPeer.Pairing.Calls) { throw 'Unexpected re-pairing' }
}
Write-Output 'Wi-Fi Direct PowerShell pairing checks passed.'
