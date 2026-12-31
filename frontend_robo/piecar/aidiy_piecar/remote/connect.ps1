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
function Wait-WfdTask($task, [int]$milliseconds, [string]$timeout, $cancel, $observation=$null) {
    try {
        if ($null -eq $observation) {
            $finished = $task.Wait($milliseconds)
        } else {
            # 同じ WinRT 処理を待ちながら、元の期限内で通常 Wi-Fi の変化も確認する。
            $watch = [Diagnostics.Stopwatch]::StartNew()
            $finished = $false
            while (($left = $milliseconds - [int]$watch.ElapsedMilliseconds) -gt 0) {
                $finished = $task.Wait([Math]::Min(1000, $left))
                if ($finished -or $left -le 1000) { break }
                $sample = Get-WfdChannel
                if ($timeout -ceq 'WFD_LINK_TIMEOUT') {
                    # 参加後のチャンネルは OS が選ぶ。変化だけを通知し、進行中の参加は中断・再発行しない。
                    if ($sample -ne $observation.channel) {
                        Write-WfdStage 'linkRadio' -channel $sample
                        $observation.channel = $sample
                    }
                } elseif ($sample -eq -2 -or $sample -ne $observation.channel) { $observation.changed = $true }
            }
        }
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
        # 解放が完了した場合だけ、同じプロセスで次の検索を受け付ける。
        if ($timeout -ceq 'WFD_LINK_TIMEOUT' -and $null -ne $observation) {
            try { [void]$task.Wait(1500) } catch { }
            $observation.pending = -not ($task.IsCanceled -or $task.IsFaulted)
            if ($task.Status -eq 'RanToCompletion' -and $null -ne $task.Result) { $task.Result.Dispose() }
        }
        throw $timeout
    }
    $task.GetAwaiter().GetResult()
}
function Wait-Wfd($operation, [Type]$type, [int]$milliseconds, [string]$timeout, $observation=$null) {
    # Windows PowerShell projects IAsyncOperation as a COM object without a Cancel() method.
    $cancel = [Threading.CancellationTokenSource]::new()
    try {
        $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation, $cancel.Token))
        Wait-WfdTask $task $milliseconds $timeout $cancel $observation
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
function Write-WfdStage([string]$stage, [int]$attempt=0, [int]$limit=0, [int]$waitSeconds=0, [int]$channel=0) {
    [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @{stage=$stage; attempt=$attempt; limit=$limit; waitSeconds=$waitSeconds; channel=$channel}))
}
function Get-WfdScan([int]$timeout, $observation, [string]$name='', [string]$pinned='') {
    $selector = $wfd::GetDeviceSelector($selectorType::AssociationEndpoint)
    $props = [string[]]@('System.Devices.Aep.IsPaired', 'System.Devices.Aep.CanPair', 'System.Devices.Aep.IsPresent')
    if ($pinned) {
        # 直前に登録を確認した同一の相手だけ、出現通知を受け次第、探索を終了する。
        # 監視を止めてから、下流で重複・在圏・登録済みIDを再照合し、交渉に進む。
        $type = Get-WfdPairingType
        $scan = $type::Watch($selector, $props, $name)
        try {
            $scan.Start()
            $found = Wait-WfdTask $scan.Ready $timeout 'WFD_SCAN_TIMEOUT' $scan $observation
            if (-not $found -or -not $scan.StopAndWait()) { throw 'WFD_WATCH_FAILED' }
            return $scan.Results()
        } finally { $scan.Dispose() }
    }
    # 初回は同名の複数台を見落とさないよう列挙完了まで待つ。
    Wait-Wfd ($info::FindAllAsync($selector, $props, $kind::AssociationEndpoint)) $collection $timeout 'WFD_SCAN_TIMEOUT' $observation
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
function Find-WfdTarget([string]$name, [string]$pinned='', $linkRadio=$null) {
    # 未検出時だけ開始から開始まで19秒。車体の31秒の巡回更新と毎回重ねない。
    # 切替を検出した後の同一相手の照合と、登録・参加中の処理には周期を適用しない。
    $clock = [Diagnostics.Stopwatch]::StartNew()
    $spacing = 19000
    $budget = 90000
    $limit = [int][Math]::Ceiling($budget / $spacing)
    $reason = 'WFD_NOT_FOUND'
    $seen = $null
    for ($attempt = 1; $attempt -le $limit; $attempt++) {
        if ($attempt -gt 1) {
            $pause = if ($seen) { 750 } else { [Math]::Max(750, ($spacing - [int]$round.ElapsedMilliseconds)) }
            if (-not $seen -and $clock.ElapsedMilliseconds + $pause -gt $budget - 1000) { break }
            Start-Sleep -Milliseconds $pause
        }
        $channel = Get-WfdChannel
        # 検出後の取り直しは親プロセスの接続期限内。最初の探索期限に戻さない。
        $remaining = if ($seen) { 18000 } else { $budget - [int]$clock.ElapsedMilliseconds }
        if ($remaining -lt 1000) { break }
        $round = [Diagnostics.Stopwatch]::StartNew()
        $baseline = @{channel=$channel; clock=$round; changed=$false}
        Write-WfdStage 'search' $attempt $limit
        try {
            $rows = @(Get-WfdScan ([Math]::Min(18000, $remaining)) $baseline $name $pinned)
            $candidate = Select-WfdTarget $rows $name
            if (-not (Test-WfdPresent $candidate)) { throw 'WFD_NOT_FOUND' }
        } catch {
            if ($_.Exception.Message -cnotin 'WFD_NOT_FOUND','WFD_SCAN_TIMEOUT') { throw }
            $reason = $_.Exception.Message
            continue
        }
        $id = Get-WfdPeer $candidate $pinned
        if ($seen -and ($id -cne $seen.id -or ($seen.paired -and -not $candidate.Pairing.IsPaired))) {
            throw 'WFD_PEER_CHANGED'
        }
        if (-not $candidate.Pairing.IsPaired -and -not $candidate.Pairing.CanPair) { throw 'WFD_NOT_PAIRABLE' }
        $radio = Wait-WfdRadio $baseline
        if (-not $radio.changed) {
            if ($seen -and $radio.channel -ne $seen.channel) { throw 'WFD_CHANNEL_UNSTABLE' }
            if ($null -ne $linkRadio) { $linkRadio.channel = $radio.channel }
            Write-WfdStage 'radio' -channel $radio.channel
            return $candidate
        }
        # 切替前の検出結果を捨てる。同じ検索枠で一度だけ同じ相手を取り直す。
        if ($seen -or $attempt -eq $limit) { throw 'WFD_CHANNEL_UNSTABLE' }
        $seen = @{id=$id; paired=$candidate.Pairing.IsPaired; channel=$radio.channel}
        $reason = 'WFD_CHANNEL_UNSTABLE'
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
    # 同じ接続処理の間は型だけを再利用する。相手とイベントハンドラーは毎回作り直す。
    if ($script:wfdPairingType) { return $script:wfdPairingType }
    # Wi-Fi Direct の PushButton は ConfirmOnly。Windows の同意画面は OS に任せる。
    # 通知は別スレッドから届くため、PowerShell の Runspace に依存しないハンドラーを使う。
    $code = @"
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using Windows.Devices.Enumeration;
using Windows.Devices.WiFiDirect;
using Windows.Foundation;

public sealed class PieCarPairing : IDisposable {
    public static Task<string> ReadRelease() { return Task.Run(() => Console.ReadLine()); }
    public static PieCarWatcher Watch(string selector, string[] props, string name) {
        return new PieCarWatcher(DeviceInformation.CreateWatcher(selector, props, DeviceInformationKind.AssociationEndpoint), name);
    }
    // Native Wi-Fi の読み取りのみ。接続先名の照会・再スキャン・設定変更は行わない。
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)]
    private struct InterfaceInfo {
        public Guid Id;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string Description;
        public int State;
    }
    [DllImport("wlanapi.dll")] private static extern int WlanOpenHandle(uint version, IntPtr reserved, out uint agreed, out IntPtr handle);
    [DllImport("wlanapi.dll")] private static extern int WlanEnumInterfaces(IntPtr handle, IntPtr reserved, out IntPtr list);
    [DllImport("wlanapi.dll")] private static extern int WlanQueryInterface(IntPtr handle, ref Guid id, int op, IntPtr reserved,
        out int size, out IntPtr data, IntPtr kind);
    [DllImport("wlanapi.dll")] private static extern void WlanFreeMemory(IntPtr ptr);
    [DllImport("wlanapi.dll")] private static extern int WlanCloseHandle(IntPtr handle, IntPtr reserved);
    public static int ReadChannel() {
        const int channelNumber = 8; // wlan_intf_opcode_channel_number
        IntPtr handle, list, data;
        uint agreed;
        if (WlanOpenHandle(2, IntPtr.Zero, out agreed, out handle) != 0) return -1;
        try {
            if (WlanEnumInterfaces(handle, IntPtr.Zero, out list) != 0) return -1;
            try {
                // WLAN_INTERFACE_INFO_LIST は DWORD 2 個に続く配列。複数の子機は推測しない。
                if (Marshal.ReadInt32(list) != 1) return -1;
                var info = (InterfaceInfo)Marshal.PtrToStructure(IntPtr.Add(list, 8), typeof(InterfaceInfo));
                if (info.State == 4) return 0; // disconnected
                if (info.State != 1) return -2; // 接続・切断処理中など
                int size;
                if (WlanQueryInterface(handle, ref info.Id, channelNumber, IntPtr.Zero, out size, out data, IntPtr.Zero) != 0) return -1;
                try {
                    int channel = size == 4 ? Marshal.ReadInt32(data) : 0;
                    return channel >= 1 && channel <= 233 ? channel : -1;
                } finally { WlanFreeMemory(data); }
            } finally { WlanFreeMemory(list); }
        } finally { WlanCloseHandle(handle, IntPtr.Zero); }
    }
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

// WinRT の通知スレッドから PowerShell を呼ばない。停止完了後だけ列挙結果を返す。
public sealed class PieCarWatcher : IDisposable {
    private readonly DeviceWatcher watcher;
    private readonly string name;
    private readonly Dictionary<string, DeviceInformation> devices = new Dictionary<string, DeviceInformation>();
    private readonly TaskCompletionSource<bool> ready = new TaskCompletionSource<bool>();
    private readonly TaskCompletionSource<bool> stopped = new TaskCompletionSource<bool>();
    private volatile bool failed;
    public Task<bool> Ready { get { return ready.Task; } }
    public PieCarWatcher(DeviceWatcher watcher, string name) {
        this.watcher = watcher;
        this.name = name;
        watcher.Added += Added;
        watcher.Updated += Updated;
        watcher.Removed += Removed;
        watcher.EnumerationCompleted += Completed;
        watcher.Stopped += Stopped;
    }
    private void Check(DeviceInformation item) {
        object current;
        if (item.Name == name && item.Pairing.IsPaired &&
            item.Properties.TryGetValue("System.Devices.Aep.IsPresent", out current) && true.Equals(current))
            ready.TrySetResult(true);
    }
    private void Added(DeviceWatcher sender, DeviceInformation item) {
        try { lock (devices) { devices[item.Id] = item; Check(item); } }
        catch (Exception) { failed = true; ready.TrySetResult(false); }
    }
    private void Updated(DeviceWatcher sender, DeviceInformationUpdate change) {
        try {
            lock (devices) {
                DeviceInformation item;
                if (devices.TryGetValue(change.Id, out item)) { item.Update(change); Check(item); }
            }
        } catch (Exception) { failed = true; ready.TrySetResult(false); }
    }
    private void Removed(DeviceWatcher sender, DeviceInformationUpdate change) {
        lock (devices) { devices.Remove(change.Id); }
    }
    private void Completed(DeviceWatcher sender, object args) { ready.TrySetResult(true); }
    private void Stopped(DeviceWatcher sender, object args) {
        ready.TrySetResult(false);
        stopped.TrySetResult(sender.Status == DeviceWatcherStatus.Stopped);
    }
    public void Start() { watcher.Start(); }
    public void Cancel() {
        var status = watcher.Status;
        if (status == DeviceWatcherStatus.Started || status == DeviceWatcherStatus.EnumerationCompleted) watcher.Stop();
    }
    public bool StopAndWait() {
        Cancel();
        return stopped.Task.Wait(1500) && stopped.Task.Result && !failed;
    }
    public DeviceInformation[] Results() {
        lock (devices) { return new List<DeviceInformation>(devices.Values).ToArray(); }
    }
    public void Dispose() {
        Cancel();
        watcher.Added -= Added;
        watcher.Updated -= Updated;
        watcher.Removed -= Removed;
        watcher.EnumerationCompleted -= Completed;
        watcher.Stopped -= Stopped;
    }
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
    $script:wfdPairingType = $result.CompiledAssembly.GetType('PieCarPairing')
    return $script:wfdPairingType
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
        'AuthenticationTimeout' { throw 'WFD_AUTHENTICATION_TIMEOUT' }
        'OperationAlreadyInProgress' { throw 'WFD_PAIRING_BUSY' }
        'ConnectionRejected' { throw 'WFD_PAIRING_REJECTED' }
        'AuthenticationFailure' { throw 'WFD_AUTHENTICATION_FAILURE' }
        default { throw ('WFD_PAIRING_RESULT_' + $status) }
    }
}
function Get-WfdChannel {
    try {
        $type = Get-WfdPairingType
        return $type::ReadChannel()
    } catch { return -1 }
}
function Wait-WfdRadio($baseline=$null) {
    # 検索中も同じ実測値が続く場合だけ、登録・参加直前の確認を短い間隔で行う。
    Write-WfdStage 'settle'
    $previous = $null
    $interval = 1000
    if ($null -ne $baseline) {
        $previous = $baseline.channel
        if ($previous -gt 0 -and $baseline.clock.ElapsedMilliseconds -ge 2000) { $interval = 250 }
    }
    $same = 0
    $recovering = $baseline.changed -or $previous -eq -2
    if ($recovering) {
        $interval = 1000
        Write-WfdStage 'roaming' -channel -2
    }
    for ($n = 0; $n -lt 9; $n++) {
        if ($n) { Start-Sleep -Milliseconds $interval }
        $channel = Get-WfdChannel
        if ($channel -eq -2 -or ($null -ne $previous -and $previous -ne $channel)) {
            $interval = 1000
            if (-not $recovering) { Write-WfdStage 'roaming' -channel $channel }
            $recovering = $true
            $same = 0
        }
        $previous = $channel
        # 最初から未接続または照会非対応なら 2 秒の静止時間だけ置く。
        # 途中で変化した場合はチャンネルを再確認できるまで登録を保留する。
        if ($channel -gt 0 -or -not $recovering) {
            $same++
            if ($same -ge 3) {
                return @{channel=$channel; changed=$recovering}
            }
        }
    }
    throw 'WFD_CHANNEL_UNSTABLE'
}
function Wait-WfdRelease([int]$channel) {
    # IP 応答の後も、制御のタイムアウトより短い間隔で通常 Wi-Fi の変化だけを報告する。
    # WlanQueryInterface は現在値の照会。探索、再接続、参加条件の変更は行わない。
    try {
        $type = Get-WfdPairingType
        $release = $type::ReadRelease()
    } catch {
        [void][Console]::ReadLine()
        return
    }
    while (-not $release.Wait(500)) {
        $observed = Get-WfdChannel
        if ($observed -ne $channel) {
            Write-WfdStage 'sessionRadio' -channel $observed
            $channel = $observed
        }
    }
}
function New-WfdLink($target, $parameters, $linkRadio=$null) {
    if ($null -eq $parameters) {
        # 同じ登録先での復旧時は、無線の接続後も WinRT が参加を確定するまで待つ。
        # 初回の検索には適用せず、親の検出後 180 秒の期限も延ばさない。
        return Wait-Wfd ($wfd::FromIdAsync($target.Id)) $wfd 60000 'WFD_LINK_TIMEOUT' $linkRadio
    }
    Wait-Wfd ($wfd::FromIdAsync($target.Id, $parameters)) $wfd 38000 'WFD_LINK_TIMEOUT' $linkRadio
}
function Open-WfdLink($target, $parameters, $linkRadio=$null) {
    # 登録済みの復旧は transport.cjs の再検索と保存済み条件で行う。ここで重ねて参加しない。
    $link = New-WfdLink $target $parameters $linkRadio
    if ($null -eq $link) { throw 'WFD_LINK_EMPTY' }
    return $link
}
$device = $null
try {
    # PC 内の型だけ先に用意。親から入力が来るまでは電波の照会・検索を始めない。
    try { [void](Get-WfdPairingType) } catch { } # 照会非対応時の扱いは Get-WfdChannel と同じ
    $name = [Console]::ReadLine()
    if ([string]::IsNullOrEmpty($name)) { return }
    $expected = [Console]::ReadLine()
    $pinned = [Console]::ReadLine()
    $useSaved = [Console]::ReadLine() -ceq 'saved'
    if ($useSaved -and -not $pinned) { throw 'WFD_PEER_CHANGED' }
    # 同じ接続操作内の再検索だけ、初期化した WinRT の型を再利用する。
    # 開始の判断、解放待ち、全体の期限は PC リモコン側。同じ登録済み機器以外は開かない。
    while ($true) {
        $linkRadio = @{}
        $target = Find-WfdTarget $name $pinned $linkRadio
        $peer = Get-WfdPeer $target $pinned
        $parameters = if (-not $useSaved) { New-WfdClientParameters }
        if (-not $target.Pairing.IsPaired) {
            $pairingResult = [Windows.Devices.Enumeration.DevicePairingResult,Windows.Devices.Enumeration,ContentType=WindowsRuntime]
            Write-WfdStage 'pairing'
            Confirm-WfdTarget $target $pairingResult $parameters
        }
        [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @{stage='peer'; peer=$peer; registered=$true}))
        Write-WfdStage 'link'
        try {
            $device = Open-WfdLink $target $parameters $linkRadio
            break
        } catch {
            $failure = $_.Exception.Message
            if ($pinned -or $useSaved -or $linkRadio.pending -or
                $failure -cnotmatch '^WFD_LINK_(EMPTY|TIMEOUT|FAILED_[0-9A-F]{8})$') { throw }
            $target = $parameters = $null
            [Console]::Out.WriteLine((ConvertTo-Json -Compress -InputObject @{stage='linkFailed';reason=$failure}))
            $instruction = [Console]::ReadLine()
            if (-not $instruction) { return }
            if ($instruction -cne ('saved ' + $peer)) { throw 'WFD_PEER_CHANGED' }
            $pinned = $peer
            $useSaved = $true
        }
    }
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
    Wait-WfdRelease $linkRadio.channel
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
