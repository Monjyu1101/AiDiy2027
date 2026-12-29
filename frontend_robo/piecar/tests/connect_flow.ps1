# 接続用 PowerShell の標準出力を実際のリモコンで読む試験専用。tests/connection-log.test.cjs から呼ぶ。
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$tokens=$errors=$null
$src=Get-Content -LiteralPath '.\aidiy_piecar\remote\connect.ps1' -Encoding utf8 -Raw
$ast=[System.Management.Automation.Language.Parser]::ParseInput($src,[ref]$tokens,[ref]$errors)
if ($errors.Count) {throw 'Cannot parse connect.ps1'}
foreach($name in 'Write-WfdStage','Select-WfdTarget','Get-WfdPeer','Find-WfdTarget','Test-WfdPresent','Wait-WfdRadio','Confirm-WfdTarget','Open-WfdLink') {
    $fn=$ast.Find({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq $name}, $false)
    if ($null -eq $fn) {throw "Missing helper: $name"}
    . ([scriptblock]::Create($fn.Extent.Text))
}
# 実通信を実装する関数は読み込まない。シナリオごとに同じ架空の車体を使用する。
function Get-WfdScan($timeout,$observation) {
    $script:scans++
    if ($case -eq 'missing') { return @() }
    if ($case -eq 'changedPeer' -and $script:scans -gt 1) { $script:targetMock.Id = 'fixture2' }
    if ($case -eq 'lostRegistration' -and $script:scans -gt 1) { $script:targetMock.Pairing.IsPaired = $false }
    if ($case -eq 'midScan' -and $script:scans -eq 1 -and $observation) { $observation.changed = $true }
    $script:targetMock
}
function New-WfdClientParameters { [pscustomobject]@{GroupOwnerIntent=0} }
function Get-WfdChannel { $script:samples[$script:position++] }
function Start-Sleep([int]$Milliseconds) { $script:waits += $Milliseconds }
function New-WfdPairing($target) { $target.Pairing }
function Wait-Wfd($operation) { [pscustomobject]@{Status=$operation} }
function New-WfdLink($target,$parameters) {
    if (($case -like 'saved*') -xor ($null -eq $parameters)) {throw 'wrong saved parameters'}
    $script:linkCalls++
    $mock=[pscustomobject]@{}
    $mock|Add-Member ScriptMethod GetConnectionEndpointPairs { [pscustomobject]@{LocalHostName=@{CanonicalName='192.0.2.2'};RemoteHostName=@{CanonicalName='192.0.2.1'}} }
    $mock
}
$raw=$ast.EndBlock.Statements[-1].Body.Statements
$entry=[scriptblock]::Create(($raw | ForEach-Object {$_.Extent.Text}) -join [Environment]::NewLine)
$all=@()
foreach($case in 'fresh','offline','roaming','existing','saved','failed','unstable','authTimeout','authFailure','existingRoam','savedRoam','existingUnstable','savedUnstable','midScan','changedPeer','lostRegistration','twice','missing') {
    if ($case -eq 'offline') { $script:samples = @(0,0,0,0) }
    elseif ($case -in 'roaming','existingRoam','savedRoam','changedPeer','lostRegistration') { $script:samples = @(6,6,11,11,11,11,11,11,11) }
    elseif ($case -eq 'twice') { $script:samples = @(6,11,11,11,11,6,6,6) }
    elseif ($case -in 'unstable','existingUnstable','savedUnstable') { $script:samples = @(1,1,6,1,6,1,6,1,6,1) }
    else { $script:samples = @(11) * 12 }
    $script:scans=0
    $script:waits=0
    $script:position=0
    $script:linkCalls=0
    $mockPair=[pscustomobject]@{IsPaired=$case -in 'existing','saved','existingRoam','savedRoam','existingUnstable','savedUnstable','lostRegistration';CanPair=$true;Calls=0}
    $mockPair | Add-Member ScriptMethod Start {
        $this.Calls++
        switch ($case) {
            'failed' { 'Failed' }
            'authTimeout' { 'AuthenticationTimeout' }
            'authFailure' { 'AuthenticationFailure' }
            default { 'Paired' }
        }
    }
    $mockPair|Add-Member ScriptMethod Dispose {}
    $script:targetMock=[pscustomobject]@{Name='MockCar';Id='fixture';Pairing=$mockPair}
    $key=if($case -like 'saved*'){Get-WfdPeer $script:targetMock ''}else{''}
    $saved=if($case -like 'saved*'){'saved'}else{'client'}
    $prev=[Console]::Out
    $reader=[Console]::In
    $writer=[IO.StringWriter]::new()
    $reason=''
    $result=''
    try {
        [Console]::SetIn([IO.StringReader]::new((@("MockCar","192.0.2.1",$key,$saved,"","") -join [Environment]::NewLine)))
        [Console]::SetOut($writer)
        $result=& $entry
    } catch {
        $reason=$_.Exception.Message
    } finally {
        [Console]::SetIn($reader)
        [Console]::SetOut($prev)
    }
    $all+=@{name=$case;wire=($writer.ToString()+$result+[Environment]::NewLine).Trim();links=$script:linkCalls;calls=$mockPair.Calls;reason=$reason;scans=$script:scans;wait=$script:waits}
}
$all | ConvertTo-Json -Compress -Depth 5

