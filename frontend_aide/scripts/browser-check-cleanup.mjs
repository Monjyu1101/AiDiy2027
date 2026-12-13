// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { once } from 'node:events';
import { lstatSync, realpathSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';

async function removeCheckDirectory(folder) {
  const path = resolve(folder);
  const expected = /^(?:aidiy_aide_shot|aidiy-connection-check|aidiy_ai_search|aidiy_autodrive|aidiy_preview|aidiy-browser-scale|memo-idle)-[a-zA-Z0-9]{6}$/;
  if (dirname(path) !== resolve(tmpdir()) || !expected.test(basename(path))) {
    throw Error(`一時保存先が不正です: ${path}`);
  }
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info) return;
  if (!info.isDirectory() || info.isSymbolicLink() || dirname(realpathSync(path)) !== realpathSync(tmpdir())) {
    throw Error(`試験用の実フォルダ以外は削除できません: ${path}`);
  }
  // Windows では終了後もしばらく子プロセスのファイルロックが残ることがある。
  await rm(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

/** Electron の試験では親プロセスが作成し、子の close 後に削除する。 */
export async function withDesktopCheckProfile(prefix, run) {
  if (!['aidiy-browser-scale-', 'memo-idle-'].includes(prefix)) throw Error('試験名が不正です');
  const profile = await mkdtemp(resolve(tmpdir(), prefix));
  try {
    return await run(profile);
  } finally {
    await removeCheckDirectory(profile);
  }
}

/** 起動したブラウザだけを終了し、サーバーを閉じてから今回の一時領域を片付ける。 */
export async function finishBrowserCheck(chrome, folders, closeServers) {
  try {
    if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
      const exited = once(chrome, 'exit', { signal: AbortSignal.timeout(5000) });
      chrome.kill();
      await exited;
    }
  } finally {
    try {
      await closeServers?.();
    } finally {
      if (!chrome.pid || chrome.exitCode !== null || chrome.signalCode !== null) {
        await Promise.all(folders.map(removeCheckDirectory));
      }
    }
  }
}
