// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
function help(entry, args = []) {
  return spawnSync(process.execPath, [entry, ...args, '--help'], {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout: 10000,
  });
}

test('標準入口と専用入口は aidiy_aide を案内する', () => {
  for (const entry of ['launch.mjs', 'aidiy_aide/launch.mjs', 'viewer/launch.mjs']) {
    const result = help(entry);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /^aidiy_aide /m);
    assert.match(result.stdout, /Agent Integrated Development Equipment/);
    assert.doesNotMatch(result.stdout, /aidiy_ide|AI Development Environments/);
  }
});

test('旧アプリ種別を AIDE へフォールバックしない', () => {
  const result = help('launch.mjs', ['--app', 'ide']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /--app .*aide/);
  assert.equal(result.stdout, '');
});
