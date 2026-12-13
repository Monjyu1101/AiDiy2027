// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { finishBrowserCheck, withDesktopCheckProfile } from '../scripts/browser-check-cleanup.mjs';

async function temporary(t, prefix) {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 5 }));
  return dir;
}

test('撮影試験は子の終了後にサーバーを閉じ、指定した一時フォルダーだけを片付ける', async t => {
  const profile = await temporary(t, 'aidiy_aide_shot-');
  const other = await temporary(t, 'aidiy_aide_shot-');
  const child = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 15000)'],
    { cwd: profile, windowsHide: true, stdio: 'ignore' });
  t.after(() => { if (child.exitCode === null && child.signalCode === null) child.kill(); });
  await once(child, 'spawn');
  await finishBrowserCheck(child, [profile], () => {
    assert.ok(child.exitCode !== null || child.signalCode !== null);
    assert.ok(existsSync(profile));
  });
  await finishBrowserCheck(child, [profile]);
  assert.ok(!existsSync(profile));
  assert.ok(existsSync(other));
});

test('接続試験の終了処理が失敗したときも試験用フォルダーを回収する', async t => {
  const dir = await temporary(t, 'aidiy-connection-check-');
  await assert.rejects(finishBrowserCheck({exitCode: 0}, [dir], () => {
    throw Error('server close failed');
  }), /server close failed/);
  assert.ok(!existsSync(dir));
});

test('対象外の名前とリンク先を保護する', async t => {
  const other = await temporary(t, 'browser-check-other-');
  const link = await temporary(t, 'aidiy_aide_shot-');
  await rm(link, { recursive: true });
  await symlink(other, link, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(finishBrowserCheck({}, [other]), /一時保存先/);
  await assert.rejects(finishBrowserCheck({}, [link]), /実フォルダ/);
  assert.ok(existsSync(other));
});

test('倍率試験と付箋試験は初期化失敗時も自分のプロファイルを回収する', async () => {
  for (const prefix of ['aidiy-browser-scale-', 'memo-idle-']) {
    let created;
    await assert.rejects(withDesktopCheckProfile(prefix, async profile => {
      created = profile;
      await writeFile(join(profile, 'probe.txt'), 'test', 'utf8');
      throw Error('probe failed');
    }), /probe failed/);
    assert.ok(created && !existsSync(created));
  }
  await assert.rejects(withDesktopCheckProfile('../', () => {}), /試験名/);
});
