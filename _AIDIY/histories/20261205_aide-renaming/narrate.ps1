param([string]$Text, [string]$Name)
$body=@{speech_text=$Text;provider='edge';voice='ja-JP-NanamiNeural';ratio=1.2;play=$true;save_path=(Join-Path $PSScriptRoot "$Name.mp3")} | ConvertTo-Json
$r=Invoke-RestMethod -Uri 'http://127.0.0.1:8095/aidiy_text_to_speech/synthesize' -Method Post -Body ([Text.Encoding]::UTF8.GetBytes($body)) -ContentType 'application/json; charset=utf-8' -TimeoutSec 55
$r | Select-Object used_provider,voice,ratio,play,error | ConvertTo-Json
