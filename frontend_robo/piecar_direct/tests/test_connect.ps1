# Windows API calls are mocked; this verifies the actual helper code on any PowerShell host.
$ErrorActionPreference = 'Stop'
$tokens = $errors = $null
$path = Join-Path $PSScriptRoot '../aidiy_piecar_direct/remote/connect.ps1'
$source = Get-Content -LiteralPath $path -Raw -Encoding UTF8
$ast = [System.Management.Automation.Language.Parser]::ParseInput($source, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw ($errors -join '; ') }
foreach ($name in 'Select-WfdTarget', 'Find-WfdTarget', 'Confirm-WfdTarget', 'New-WfdClientParameters', 'Get-WfdPairingType') {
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
function New-Peer($name, $paired, $canPair, $status) {
    $pairing = [pscustomobject]@{IsPaired=$paired; CanPair=$canPair; Result=$status; Calls=0; Disposed=0}
    $pairing | Add-Member ScriptMethod Dispose { $this.Disposed++ }
    $pairing | Add-Member ScriptMethod Start {
        if ($args.Count -ne 1 -or $args[0].GroupOwnerIntent -ne 0) {
            throw 'Missing client settings during first pairing'
        }
        $this.Calls++
        $this.Result
    }
    [pscustomobject]@{Name=$name; Pairing=$pairing}
}
function Expect-Failure([scriptblock]$body, [string]$wanted) {
    try { & $body } catch {
        if ($_.Exception.Message -ceq $wanted) { return }
        throw
    }
    throw "Expected failure: $wanted"
}
$peer = New-Peer 'PieCar' $true $false 'Failed'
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
function Get-WfdScan($timeout) {
    $script:scans++
    if ($timeout -lt 1000 -or $timeout -gt 18000) { throw 'Bad scan timeout' }
    switch ($script:scenario) {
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
foreach ($scenario in 'ready','boot','multiple','failed','timeout','empty') {
    $script:scans=0
    switch ($scenario) {
        'ready' { if ((Find-WfdTarget 'PieCar') -ne $peer -or $scans -ne 1) { throw 'First scan' } }
        'boot' { if ((Find-WfdTarget 'PieCar') -ne $peer -or $scans -ne 3) { throw 'Discovery during boot' } }
        'multiple' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_MULTIPLE_MATCHES' }
        'failed' { Expect-Failure { Find-WfdTarget 'PieCar' } 'adapter unavailable' }
        'timeout' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_SCAN_TIMEOUT' }
        'empty' { Expect-Failure { Find-WfdTarget 'PieCar' } 'WFD_NOT_FOUND' }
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
Write-Output 'Wi-Fi Direct PowerShell pairing checks passed.'
