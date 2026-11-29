// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import { constants } from 'node:fs';
import { access, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

// Meta の公式ランチャーは起動時に更新を確認する。ローカルの現行版と同じ版の本体を照合する。
export async function findMuseInstallation(candidates, platform) {
  const windows = platform === 'win32';
  for (const candidate of candidates) {
    try {
      const launcher = await realpath(candidate);
      if (!(await stat(launcher)).isFile()) continue;
      if (!windows) await access(launcher, constants.X_OK);
      const directory = path.dirname(launcher);
      if (windows && path.basename(launcher).toLowerCase() === 'muse.cmd' &&
          !(await stat(path.join(directory, '.muse-launcher.ps1'))).isFile()) continue;
      const receipt = path.join(directory, '.muse-version');
      const info = await stat(receipt);
      if (!info.isFile() || info.size > 80) continue;
      const version = (await readFile(receipt, 'utf8')).trim();
      if (!/^\d+\.\d+\.\d+-R\d+(?:\.\d+)?$/.test(version)) continue;
      const binary = path.join(directory, `muse-bin-${version}${windows ? '.exe' : ''}`);
      // Windows の PATH で同じフォルダの別製品の muse.exe が先に見つかる場合がある。
      if (windows && path.basename(launcher).toLowerCase() !== 'muse.cmd' &&
          launcher.toLowerCase() !== binary.toLowerCase()) continue;
      if (!(await stat(binary)).isFile()) continue;
      await access(binary, windows ? constants.F_OK : constants.X_OK);
      return {launcher:candidate, binary, version};
    } catch { /* PATH や標準配置に別の候補があれば引き続き調べる。 */ }
  }
  return null;
}

export function resolveMuseInstallation({env = process.env, platform = process.platform, home = os.homedir()} = {}) {
  const windows = platform === 'win32';
  const value = key => env[key] ?? (windows ? Object.entries(env).find(([name]) => name.toUpperCase() === key)?.[1] : undefined);
  const directories = (value('PATH') ?? '').split(windows ? ';' : ':').map(dir => dir.replace(/^"(.*)"$/, '$1'));
  directories.push(value('MUSE_INSTALL_DIR'));
  if (windows && value('LOCALAPPDATA')) directories.push(path.join(value('LOCALAPPDATA'), 'Programs', 'muse'));
  if (!windows && home) directories.push(path.join(home, '.local', 'bin'));
  const candidates = [...new Set(directories.filter(dir => dir && path.isAbsolute(dir)))].map(dir => path.join(dir, windows ? 'muse.cmd' : 'muse'));
  return findMuseInstallation(candidates, platform);
}
