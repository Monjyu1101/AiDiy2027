// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {launchMuse} from '../cli_bat/muse-launch.mjs';

async function invoke(lines, models, args = [], installation = {binary:'verified muse'}) {
  const calls = [];
  let menu = '';
  const code = await launchMuse(args, {
    input:Readable.from(lines),
    output:{write(text) { menu += text; }},
    resolve:async () => installation,
    list:async options => { assert.ok(installation); assert.equal(options.installation, installation); return models; },
    spawnCli(...params) {
      calls.push(params);
      const child = new EventEmitter();
      queueMicrotask(() => child.emit('close', 7));
      return child;
    },
  });
  return {code, calls, menu};
}

test('現在のモデルを表示順で選び、引数と本体の終了コードを引き継ぐ', async () => {
  const {menu, code, calls} = await invoke(['99\n2\n'], ['new-model', 'another-model'], ['--workspace', '日本語 dir']);
  assert.match(menu, /1: new-model\s+2: another-model/);
  assert.match(menu, /Invalid input/);
  assert.equal(code, 7);
  assert.deepEqual(calls, [['verified muse', ['--yolo', '--model', 'another-model', '--workspace', '日本語 dir'], {stdio:'inherit', shell:false}]]);
});

test('一覧が取得できなくても Enter で既定モデルを起動する', async () => {
  const {menu, calls, code} = await invoke(['\n'], [], ['--version']);
  assert.match(menu, /model list is unavailable/);
  assert.deepEqual(calls[0][1], ['--yolo', '--version']);
  assert.equal(code, 7);
});

test('0・入力終了・未導入では本体を起動しない', async () => {
  for (const lines of [['0\n'], []]) {
    const {code, calls} = await invoke(lines, ['muse-test']);
    assert.equal(code, 0);
    assert.deepEqual(calls, []);
  }
  const missing = await invoke([], [], [], null);
  assert.equal(missing.code, 1);
  assert.deepEqual(missing.calls, []);
});

test('コマンドラインで指定したモデルを二重に渡さない', async () => {
  for (const args of [['--model', 'custom'], ['--model=custom']]) {
    const {menu, calls, code} = await invoke([], [], args);
    assert.equal(menu, '');
    assert.deepEqual(calls[0][1], ['--yolo', ...args]);
    assert.equal(code, 7);
  }
});

test('high 対応モデルだけメニューと実際の引数で high にする', async () => {
  const models = ['muse-spark-1.3', 'custom-reasoning-model'];
  const select = await invoke(['1\n'], models);
  assert.match(select.menu, /1: muse-spark-1\.3 \(high\)\s+2: custom-reasoning-model\n/);
  assert.deepEqual(select.calls[0][1], ['--yolo', '--model', models[0], '--reasoning-effort', 'high']);
  const unknown = await invoke(['2\n'], models);
  assert.deepEqual(unknown.calls[0][1], ['--yolo', '--model', models[1]]);
  const defaultChoice = await invoke(['\n'], models);
  assert.deepEqual(defaultChoice.calls[0][1], ['--yolo']);
});

test('明示した Muse エフォートをメニューが上書きしない', async () => {
  for (const args of [['--reasoning-effort', 'low'], ['--reasoning-effort=medium']]) {
    const {calls, menu} = await invoke(['1\n'], ['muse-ember-1.0'], args);
    assert.doesNotMatch(menu, /\(high\)/);
    assert.deepEqual(calls[0][1], ['--yolo', '--model', 'muse-ember-1.0', ...args]);
  }
});
