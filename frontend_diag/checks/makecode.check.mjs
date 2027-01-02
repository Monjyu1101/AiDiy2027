// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {catalog, probe} from '../diag/診断/probes.mjs';

test('MakeCode は Tiny:bit 専用の開発環境に限って読み取り専用で確認する', async t => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), 'aidiy-makecode-'));
  t.after(() => rm(repoRoot, {recursive:true, force:true}));
  const modules = path.join(repoRoot, 'frontend_robo', 'tinybit', '.tinybit', 'node_modules');
  const entry = (await catalog()).find(item => item.id === 'makecode');
  assert.equal(entry.menuGroup, '開発環境等');
  assert.equal(entry.wholeSystemRequired, false);
  assert.equal(entry.installAction, false);
  const inspect = () => probe(entry, {repoRoot, env:{PATH:repoRoot}});
  const file = async (name, value) => {
    const target = path.join(modules, name);
    await mkdir(path.dirname(target), {recursive:true});
    await writeFile(target, value, 'utf8');
  };
  const neverRun = 'throw Error("実行しません")';
  await writeFile(path.join(repoRoot, 'pxt'), neverRun);
  assert.equal((await inspect()).状態, '未検出');
  await file('pxt/cli.js', neverRun);
  await file('pxt/package.json', JSON.stringify({name:'pxt',version:'0.5.1'}));
  const partial = await inspect();
  assert.equal(partial.状態, '注意');
  assert.match(partial.説明, /pxt-microbit/);
  await file('pxt-microbit/package.json', JSON.stringify({name:'pxt-microbit',version:'9.1.3'}));
  await file('pxt-microbit/pxtarget.json', '{"id":"microbit"}');
  await file('pxtcli.json', '{"targetdir":"other-target"}');
  const broken = await inspect();
  assert.match(broken.説明, /pxt-core/);
  assert.match(broken.説明, /targetdir/);
  assert.equal(await readFile(path.join(modules, 'pxtcli.json'), 'utf8'), '{"targetdir":"other-target"}');
  await file('pxtcli.json', '\uFEFF{"targetdir":"pxt-microbit"}');
  for (const base of ['', 'pxt-microbit/node_modules/']) {
    const core = base + 'pxt-core/built/pxt.js';
    await file(core, neverRun);
    const result = await inspect();
    assert.equal(result.状態, 'OK');
    assert.equal(result.バージョン, 'pxt 0.5.1 / pxt-microbit 9.1.3');
    assert.equal(result.パス, path.join(modules, 'pxt', 'cli.js'));
    await rm(path.join(modules, core));
  }
  await file('pxtcli.json', '{invalid');
  await file('pxt/package.json', '{"name":"pxt","version":"unexpected"}');
  const invalid = await inspect();
  assert.equal(invalid.状態, '注意');
  assert.match(invalid.説明, /pxt CLI.*targetdir/);
  assert.doesNotMatch(JSON.stringify(invalid), /unexpected|invalid/);
});
