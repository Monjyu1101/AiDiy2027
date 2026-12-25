// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

test('Viewer の単体セットアップは Electron 取得だけ環境変数プロキシを有効化する', t => {
  const root = mkdtempSync(join(tmpdir(), 'aidiy-viewer-setup-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'node_modules/electron'), {recursive:true});
  const script = join(root, 'scripts/setup-electron.mjs');
  copyFileSync(new URL('../scripts/setup-electron.mjs', import.meta.url), script);
  writeFileSync(join(root, 'launch-options.mjs'), 'export const useBrowser=()=>false,electronExecutable=()=>"/fixture";');
  writeFileSync(join(root, 'node_modules/electron/install.js'),
    'console.log(JSON.stringify(Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(HTTPS_PROXY|NO_PROXY|ELECTRON_GET_USE_PROXY|NODE_USE_ENV_PROXY)$/i.test(key)))));');
  const base=Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    !/^(https?_proxy|all_proxy|no_proxy|electron_get_use_proxy|electron_skip_binary_download|node_options|node_use_env_proxy)$/i.test(key)));
  for(const settings of [{}, {HTTPS_PROXY:'http://127.0.0.1:9',NO_PROXY:'localhost,127.0.0.1'}]) {
    const run=spawnSync(process.execPath,[script],{env:{...base,...settings},encoding:'utf8'});
    assert.equal(run.status,0,run.stderr);
    const actual=JSON.parse(run.stdout.split(/\r?\n/)[0]);
    assert.deepEqual(actual, settings.HTTPS_PROXY
      ? {...settings,ELECTRON_GET_USE_PROXY:'true',NODE_USE_ENV_PROXY:'1'} : {});
  }
});
