# Windows API calls are mocked; this verifies the actual helper code on any PowerShell host.
$ErrorActionPreference = 'Stop'
$tokens = $errors = $null
$path = Join-Path $PSScriptRoot '../aidiy_piecar/remote/connect.ps1'
$source = Get-Content -LiteralPath $path -Raw -Encoding UTF8
$ast = [System.Management.Automation.Language.Parser]::ParseInput($source, [ref]$tokens, [ref]$errors)
if ($errors.Count) { throw ($errors -join '; ') }
foreach ($name in 'Test-WfdPresent', 'Get-WfdPeer', 'Wait-WfdTask', 'New-WfdLink', 'Open-WfdLink', 'Select-WfdTarget', 'Find-WfdTarget', 'Confirm-WfdTarget', 'Wait-WfdRadio', 'Get-WfdChannel', 'New-WfdClientParameters', 'Get-WfdPairingType') {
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
function Get-WfdChannel { 11 }
function Start-Sleep([int]$Milliseconds) {
    if ($Milliseconds -lt 250 -or $Milliseconds -gt 19000) { throw 'Unexpected scan interval' }
    $script:totalWait += $Milliseconds
}
function Write-WfdStage($stage,$attempt,$limit,$waitSeconds,$channel) {
    if ($stage -in 'settle','radio') { return }
    if ($stage -ne 'search' -or $attempt -ne ($script:scans + 1) -or $limit -ne 5) { throw 'Unexpected progress' }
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
    $script:totalWait=0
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
    if ($scenario -in 'timeout','empty' -and ($scans -ne 5 -or $totalWait -lt 75000 -or $totalWait -gt 76000)) {
        throw 'Expected searches at 0, 19, 38, 57 and 76 seconds'
    }
    if ($peer.Pairing.Calls) { throw 'Discovery started pairing' }
}
Confirm-WfdTarget $peer ([object])
if ($peer.Pairing.Calls) {throw 'Re-pairing registered peer'}
$peer.Pairing.IsPaired = $false
Expect-Failure {Confirm-WfdTarget $peer ([object])} 'WFD_NOT_PAIRABLE'
if ($peer.Pairing.Calls) {throw 'Tried pairing unsupported peer'}
$client = [pscustomobject]@{GroupOwnerIntent=0}
foreach ($status in 'Paired', 'AlreadyPaired', 'PairingCanceled', 'Failed', 'timeout', 'AuthenticationTimeout',
                    'ConnectionRejected', 'AuthenticationFailure', 'OperationAlreadyInProgress', 'AccessDenied', 'NotReadyToPair') {
    $p = New-Peer 'PieCar' $false $true $status
    $attempt = {Confirm-WfdTarget $p ([object]) $client}
    switch ($status) {
        'PairingCanceled' { Expect-Failure $attempt 'WFD_PAIRING_CANCELED' }
        'Failed' { Expect-Failure $attempt 'WFD_PAIRING_RESULT_Failed' }
        'timeout' { Expect-Failure $attempt 'WFD_PAIRING_TIMEOUT' }
        'AuthenticationTimeout' { Expect-Failure $attempt 'WFD_AUTHENTICATION_TIMEOUT' }
        'OperationAlreadyInProgress' { Expect-Failure $attempt 'WFD_PAIRING_BUSY' }
        'ConnectionRejected' { Expect-Failure $attempt 'WFD_PAIRING_REJECTED' }
        'AuthenticationFailure' { Expect-Failure $attempt 'WFD_AUTHENTICATION_FAILURE' }
        'AccessDenied' { Expect-Failure $attempt 'WFD_PAIRING_RESULT_AccessDenied' }
        'NotReadyToPair' { Expect-Failure $attempt 'WFD_PAIRING_RESULT_NotReadyToPair' }
        default { & $attempt }
    }
    if ($p.Pairing.Calls -ne 1) {throw "Pairing not requested once: $status"}
    if ($p.Pairing.Disposed -ne 1) {throw "Pairing handler not released: $status"}
}
if ($PSVersionTable.PSEdition -eq 'Desktop') {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    $handler = Get-WfdPairingType
    if ($handler.Name -ne 'PieCarPairing' -or $handler -ne (Get-WfdPairingType)) {throw 'Cannot reuse WinRT pairing handler type'}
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
# WinRT は実行せず、使うオーバーロードと 1 回の参加に割り当てる時間を確認する。
class TestWfdLinks {
    static [string] FromIdAsync([string]$id) { return "saved-$id" }
    static [string] FromIdAsync([string]$id, [object]$settings) { return "client-$id" }
}
& {
    $wfd = [TestWfdLinks]
    function Wait-Wfd($operation, [Type]$type, [int]$milliseconds, [string]$timeout) {
        if ($type -ne $wfd -or $timeout -ne 'WFD_LINK_TIMEOUT') { throw 'Incorrect link operation' }
        return "$operation/$milliseconds"
    }
    $testTarget = @{Id='unit'}
    if ((New-WfdLink $testTarget @{}) -ne 'client-unit/38000') { throw 'Client wait' }
    if ((New-WfdLink $testTarget $null) -ne 'saved-unit/60000') { throw 'Saved registration wait' }
}
# 参加直後の同条件リトライをなくし、登録済みの復旧を PC の transport.cjs に一本化する。
function New-WfdLink($target, $parameters) {
    $script:links++
    if ($script:failureCode -eq 'empty') { return $null }
    if ($script:failureCode) { throw $script:failureCode }
    return 43
}
foreach ($failureCode in 'WFD_LINK_FAILED_80004005','WFD_LINK_FAILED_8007001F','WFD_LINK_FAILED_80070005','WFD_LINK_TIMEOUT','Canceled','empty','') {
    $script:links = 0
    if ($failureCode -eq 'empty') { Expect-Failure {Open-WfdLink $peer $client} 'WFD_LINK_EMPTY' }
    elseif ($failureCode) { Expect-Failure {Open-WfdLink $peer $client} $failureCode }
    elseif ((Open-WfdLink $peer $client) -ne 43) { throw 'No link' }
    if ($links -ne 1) { throw 'Unchanged join attempted twice' }
}
# 実際に電波を送信せず、切り替わり・未接続・照会不可・登録失敗を再現する。
function Start-Sleep([int]$Milliseconds) {
    if ($Milliseconds -notin 250,1000) { throw 'Unexpected delay' }
    $script:delays += $Milliseconds
    $script:sleeps++
}
function Write-WfdStage($stage,$attempt,$limit,$waitSeconds,$channel) {
    $script:stages += $stage
    if ($stage -in 'linkRadio','sessionRadio') { $script:reported += $channel }
}
function Get-WfdScan { throw 'Another scan during pairing' }
function Get-WfdChannel {
    if ($script:reads -ge $script:samples.Count) { throw 'Unbounded channel check' }
    return $script:samples[$script:reads++]
}
function Set-RadioSamples([int[]]$values) {
    $script:reads = 0
    $script:sleeps = 0
    $script:delays = @()
    $script:samples = $values
    $script:stages = @()
}
foreach ($case in @(
    @{samples=@(6,6,6); channel=6}, @{samples=@(11,6,6,6); channel=6},
    @{samples=@(-2,-2,11,11,11); channel=11}, @{samples=@(36,0,-1,36,36,36); channel=36},
    @{samples=@(0,0,0); channel=0}, @{samples=@(-1,-1,-1); channel=-1},
    @{samples=@(6,11,6,11,6,11,6,11,6)}, @{samples=@(6,0,0,0,0,0,0,0,0)},
    @{samples=@(6,-1,-1,-1,-1,-1,-1,-1,-1)}, @{samples=@(-2,-2,-2,-2,-2,-2,-2,-2,-2)}
)) {
    Set-RadioSamples $case.samples
    if ($case.ContainsKey('channel')) {
        $selected = Wait-WfdRadio
        if ($selected.channel -ne $case.channel -or $selected.changed -ne ($case.samples.Count -gt 3)) {throw 'Wrong channel state'}
        $wanted = if ($selected.changed) { 'settle roaming' } else { 'settle' }
    } else {
        Expect-Failure {Wait-WfdRadio} 'WFD_CHANNEL_UNSTABLE'
        $wanted = 'settle roaming'
    }
    if ($reads -ne $case.samples.Count -or $sleeps -ne $reads-1 -or ($delays -contains 250) -or ($stages -join ' ') -ne $wanted) {
        throw "Wrong radio wait or progress: $stages, $reads, $sleeps"
    }
}
# 検索中から安定していれば短縮し、切り替わりがあれば通常の間隔で 3 回確認する。
foreach ($case in @(
    @{before=11; ms=2000; samples=@(11,11,11); wait='250 250'},
    @{before=11; ms=1999; samples=@(11,11,11); wait='1000 1000'},
    @{before=6; ms=8000; samples=@(11,11,11); wait='1000 1000'},
    @{before=11; ms=8000; samples=@(11,6,6,6); wait='250 1000 1000'},
    @{before=11; ms=8000; samples=@(11,11,-2,11,11,11); wait='250 250 1000 1000 1000'},
    @{before=0; ms=8000; samples=@(0,0,0); wait='1000 1000'},
    @{before=-1; ms=8000; samples=@(-1,-1,-1); wait='1000 1000'}
)) {
    Set-RadioSamples $case.samples
    $selected = Wait-WfdRadio @{channel=$case.before; clock=@{ElapsedMilliseconds=$case.ms}}
    if ($selected.channel -ne $case.samples[-1] -or $reads -ne $case.samples.Count -or ($delays -join ' ') -ne $case.wait) {
        throw "Incorrect discovery stabilization: $delays"
    }
}
# 1 回の WinRT 検索中に 11 → 6 → 11 と戻る。同じタスクを待ち、古い結果を採用しない。
Set-RadioSamples @(6,11,11,11,11)
$scan = [pscustomobject]@{Calls=0}
$scan | Add-Member ScriptMethod Wait {
    if ($args[0] -gt 1000 -or $args[0] -le 0) { throw 'Invalid scan time slice' }
    $this.Calls++
    return $this.Calls -eq 3
}
$scan | Add-Member ScriptMethod GetAwaiter { $pending.Task.GetAwaiter() }
$observation = @{channel=11; changed=$false; clock=@{ElapsedMilliseconds=12000}}
if ((Wait-WfdTask $scan 18000 'WFD_SCAN_TIMEOUT' $null $observation) -ne 42 -or
    -not $observation.changed -or $scan.Calls -ne 3 -or $reads -ne 2) {throw 'Missed mid-scan change'}
$selected = Wait-WfdRadio $observation
if (-not $selected.changed -or $selected.channel -ne 11 -or ($delays -join ' ') -ne '1000 1000') {
    throw 'Used scan result after channel returned'
}
$pendingScan = [Threading.Tasks.TaskCompletionSource[int]]::new()
$cancel = [Threading.CancellationTokenSource]::new()
Expect-Failure {Wait-WfdTask $pendingScan.Task 1 'WFD_SCAN_TIMEOUT' $cancel $observation} 'WFD_SCAN_TIMEOUT'
if (-not $cancel.IsCancellationRequested) { throw 'Missing scan cancellation' }
$cancel.Dispose()
# 参加中は同一タスクを中断せず、11 → 切替中 → 未接続 → 6 の変化だけを通知する。
Set-RadioSamples @(11,-2,0,0,6)
$script:reported = @()
$joining = [pscustomobject]@{Calls=0}
$joining | Add-Member ScriptMethod Wait {
    if ($args[0] -gt 1000 -or $args[0] -le 0) { throw 'Invalid link time slice' }
    $this.Calls++
    return $this.Calls -eq 6
}
$joining | Add-Member ScriptMethod GetAwaiter { $pending.Task.GetAwaiter() }
$linkRadio = @{channel=11}
if ((Wait-WfdTask $joining 60000 'WFD_LINK_TIMEOUT' $null $linkRadio) -ne 42 -or
    $linkRadio.channel -ne 6 -or ($reported -join ',') -ne '-2,0,6' -or $joining.Calls -ne 6) {
    throw 'Missed link channel change'
}
# 実機には接続せず、再検出の完了・異常・タイムアウトと、IP応答後の診断を確認。
class TestPieCarWatcher {
    static [object] $monitor
    static [object] $inputTask
    static [string] GetDeviceSelector([string]$kind) { return $kind }
    static [object] Watch([string]$selector,[string[]]$fields,[string]$name) {
        if ($name -ne 'PieCar' -or $selector -ne 'test' -or 'System.Devices.Aep.IsPresent' -notin $fields) {
            throw 'Bad selector'
        }
        return [TestPieCarWatcher]::monitor
    }
    static [object] ReadRelease() { return [TestPieCarWatcher]::inputTask }
}
& {
    foreach ($name in 'Get-WfdScan','Wait-WfdRelease') {
        $fn=$ast.Find({param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name}, $false)
        . ([scriptblock]::Create($fn.Extent.Text))
    }
    $wfd=[TestPieCarWatcher]
    $selectorType=@{AssociationEndpoint='test'}
    function Get-WfdPairingType { [TestPieCarWatcher] }
    foreach ($path in 'found','aborted','stopFailed','timeout') {
        $signal=[Threading.Tasks.TaskCompletionSource[bool]]::new()
        $monitor=[pscustomobject]@{ Calls=''; Ready=$signal.Task; StopOk=$path -ne 'stopFailed' }
        $monitor | Add-Member ScriptMethod Start { $this.Calls+='start ' }
        $monitor | Add-Member ScriptMethod StopAndWait { $this.Calls+='stop '; return $this.StopOk }
        $monitor | Add-Member ScriptMethod Results { $this.Calls+='results '; return 23 }
        $monitor | Add-Member ScriptMethod Cancel { $this.Calls+='cancel ' }
        $monitor | Add-Member ScriptMethod Dispose { $this.Calls+='dispose' }
        [TestPieCarWatcher]::monitor=$monitor
        if ($path -ne 'timeout') { $signal.SetResult($path -ne 'aborted') }
        switch ($path) {
            'found' {
                if ((Get-WfdScan 100 $null 'PieCar' 'known') -ne 23) { throw 'Missing watcher result' }
                $expectedCalls='start stop results dispose'
            }
            'timeout' {
                Expect-Failure { Get-WfdScan 1 $null 'PieCar' 'known' } 'WFD_SCAN_TIMEOUT'
                $expectedCalls='start cancel dispose'
            }
            default {
                Expect-Failure { Get-WfdScan 100 $null 'PieCar' 'known' } 'WFD_WATCH_FAILED'
                $expectedCalls=if ($path -eq 'aborted') { 'start dispose' } else { 'start stop dispose' }
            }
        }
        if ($monitor.Calls -ne $expectedCalls) { throw "Watcher lifecycle: $($monitor.Calls)" }
    }
    Set-RadioSamples @(1,1,-2,0,6,6,36)
    $script:reported=@()
    $task=[pscustomobject]@{ Calls=0 }
    $task | Add-Member ScriptMethod Wait {
        if ($args[0] -ne 500) { throw 'Bad radio clock' }
        $this.Calls++
        return $this.Calls -eq 8
    }
    [TestPieCarWatcher]::inputTask=$task
    Wait-WfdRelease 1
    if ($reads -ne 7 -or ($reported -join ',') -ne '-2,0,6,36' -or ($stages | Where-Object {$_ -ne 'sessionRadio'})) {
        throw 'Unexpected radio observation after IP response'
    }
}
Write-Output 'Wi-Fi Direct PowerShell pairing checks passed.'
