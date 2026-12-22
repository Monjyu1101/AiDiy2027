# Windows API calls are mocked; this verifies the actual helper code on any PowerShell host.
$ErrorActionPreference = 'Stop'
$tokens = $errors = $null
$path = Join-Path $PSScriptRoot '../aidiy_piecar_direct/remote/connect.ps1'
$ast = [System.Management.Automation.Language.Parser]::ParseFile($path, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw ($errors -join '; ') }
foreach ($name in 'Select-WfdTarget', 'Confirm-WfdTarget') {
    $fn = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name }, $false)
    if ($null -eq $fn) { throw "Missing helper: $name" }
    . ([scriptblock]::Create($fn.Extent.Text))
}
function Wait-Wfd($operation, [Type]$type, [int]$milliseconds, [string]$timeout) {
    if ($milliseconds -ne 40000 -or $timeout -ne 'WFD_PAIRING_TIMEOUT') { throw 'Bad wait settings' }
    if ($operation -eq 'timeout') { throw $timeout }
    [pscustomobject]@{Status=$operation}
}
function New-Peer($name, $paired, $canPair, $status) {
    $pairing = [pscustomobject]@{IsPaired=$paired; CanPair=$canPair; Result=$status; Calls=0}
    $pairing | Add-Member ScriptMethod PairAsync { $this.Calls++; $this.Result }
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
Confirm-WfdTarget $peer ([object])
if ($peer.Pairing.Calls) {throw 'Re-pairing registered peer'}
$peer.Pairing.IsPaired = $false
Expect-Failure {Confirm-WfdTarget $peer ([object])} 'WFD_PAIRING_REQUIRED'
if ($peer.Pairing.Calls) {throw 'Tried pairing unsupported peer'}
foreach ($status in 'Paired', 'AlreadyPaired', 'PairingCanceled', 'Failed', 'timeout') {
    $p = New-Peer 'PieCar' $false $true $status
    switch ($status) {
        'PairingCanceled' { Expect-Failure {Confirm-WfdTarget $p ([object])} 'WFD_PAIRING_CANCELED' }
        'Failed' { Expect-Failure {Confirm-WfdTarget $p ([object])} 'WFD_PAIRING_REQUIRED' }
        'timeout' { Expect-Failure {Confirm-WfdTarget $p ([object])} 'WFD_PAIRING_TIMEOUT' }
        default { Confirm-WfdTarget $p ([object]) }
    }
    if ($p.Pairing.Calls -ne 1) {throw "Pairing not requested once: $status"}
}
Write-Output '10 Wi-Fi Direct PowerShell mock cases passed.'
