// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import os from 'node:os';
import { readdir, readFile, stat } from 'node:fs/promises';

const run = promisify(execFile);
let pendingWindowsApps;

// Store 版の実行エイリアスは stat できない場合がある。現在のユーザーのアプリ登録を読む。
// 一括診断で並行する照会は共有し、次の「確認」では導入・削除後の登録を読み直す。
function windowsStartApps() {
  if (!pendingWindowsApps) {
    const powershell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
    const command = [
      "$ErrorActionPreference='Stop'",
      "[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)",
      "$folder=(New-Object -ComObject Shell.Application).Namespace('shell:AppsFolder')",
      "$apps=@(foreach($app in $folder.Items()){if($app.Name -in 'GitHub Desktop','ChatGPT','ChatGPT Classic','Claude','Claude Desktop','Antigravity IDE','Google Antigravity IDE','Grok','Grok Desktop'){[pscustomobject]@{Name=$app.Name;AppID=$app.Path}}})",
      "ConvertTo-Json -Compress -InputObject $apps",
    ].join(';');
    pendingWindowsApps = run(powershell, ['-NoProfile','-NonInteractive','-Command',command],
      { windowsHide:true, timeout:30000, maxBuffer:65536, encoding:'utf8' })
      .then(({stdout}) => JSON.parse(stdout.trim()))
      .finally(() => { pendingWindowsApps = undefined; });
  }
  return pendingWindowsApps;
}

export async function windowsAppRegistration(entry, readApps = windowsStartApps) {
  const apps = await readApps();
  const names = [entry.name, ...(entry.registrationNames || [])];
  for (const name of names) {
    const app = apps.find(row => row.Name === name && typeof row.AppID === 'string' &&
      (entry.windowsAppIds.includes(row.AppID) ||
       (entry.id === 'grok-app' && /^(?:Chrome|MSEdge|Brave)\.[\w.-]*_crx_[a-p]{32}$/i.test(row.AppID))));
    if (app) return 'shell:AppsFolder\\' + app.AppID;
  }
  return null;
}

// Chromium 系ブラウザがアプリとして登録した Linux のランチャーだけを調べる。
export async function linuxGrokWebApp(env = process.env) {
  const root = path.join(env.XDG_DATA_HOME || path.join(env.HOME || os.homedir(), '.local/share'), 'applications');
  const names = await readdir(root).catch(() => []);
  for (const name of names) {
    const launcher = /^(?:chrome|msedge|brave)-([a-p]{32})-.+\.desktop$/i.exec(name);
    if (!launcher) continue;
    const file = path.join(root, name);
    try {
      const info = await stat(file);
      if (!info.isFile() || info.size > 65536) continue;
      const content = await readFile(file, 'utf8');
      const main = content.split(/^\[/m).find(section => section.startsWith('Desktop Entry]')) || '';
      const appId = /^Exec=.* --app-id=([a-p]{32})(?:\s|$)/m.exec(main)?.[1];
      if (/^Name=Grok\s*$/m.test(main) && appId === launcher[1]) return file;
    } catch { /* アンインストール中のランチャーは読み飛ばす。 */ }
  }
  return null;
}
