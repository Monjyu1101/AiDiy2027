// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../diag/診断/probes.mjs';
import {createInstallManager} from '../diag/導入管理/導入管理.mjs';
import {inspectDesktopApps} from '../diag/導入管理/デスクトップアプリ.mjs';

const apps = (await catalog()).filter(entry => entry.kind === 'desktop_app');
const getWinget = async () => 'fixture-winget.exe';
const packages = ['GitHub.GitHubDesktop','OpenAI.ChatGPT','Anthropic.Claude','Google.AntigravityIDE'];

test('デスクトップ4製品の導入と削除は固定 ID で実行し、同じ行だけ再確認する', async t => {
  for (const [index, pkg] of packages.entries()) {
    const app = apps[index], commands = [], checked = [];
    let installed = false;
    const manager = createInstallManager({
      entries:[app], platform:'win32', env:{}, acquireLock:async () => async () => {},
      inspectDesktopAppsFn:(entries, options) => inspectDesktopApps(entries, {...options,getWinget}),
      probeFn:async () => ({id:app.id,状態:installed?'OK':'未検出',パス:installed?'fixture-GUI.exe':null}),
      onResult:row => { checked.push([row.id,row.状態]); },
      run:async ({args,onData}) => {
        if (args[0] === 'list') onData(installed ? `${app.name}  ${pkg}  1.0` : 'Antigravity Google.Antigravity 1.0');
        else {
          commands.push(args);
          assert.equal(args[2],pkg);
          installed = args[0] === 'install';
        }
        return {code:0};
      },
    });
    t.after(() => manager.close());
    for (const [action, verb] of [['導入','install'],['削除','uninstall']]) {
      const item = (await manager.snapshot()).項目[0];
      assert.deepEqual(item.操作,[action]);
      assert.ok(item.操作確認文.includes(app.name));
      await manager.start(app.id, action);
      let job;
      do { await new Promise(resolve => setTimeout(resolve,5)); job = (await manager.snapshot()).実行; } while (job.実行中);
      assert.equal(job.状態,'完了',job.ログ);
      assert.deepEqual(commands.at(-1),[verb,'--id',pkg,'--exact','--source','winget','--disable-interactivity',...(verb==='install'?['--no-upgrade']:[])]);
    }
    assert.deepEqual(checked,[[app.id,'OK'],[app.id,'未検出']]);
  }
});

test('Grok の手動操作、Classic のみ、所有元不一致、未確認を区別する', async () => {
  const inspect = (id, 状態, パス, lines='') => inspectDesktopApps(apps.filter(app => app.id === id),{
    platform:'win32',env:{},getWinget,probeFn:async()=>({状態,パス,説明:'列挙失敗'}),
    run:async ({args,onData})=>{assert.equal(args[0],'list');onData(lines);return {code:0};},
  }).then(result=>result.items[0]);
  assert.match((await inspect('grok-app','未検出')).手動操作.導入,/アプリとしてインストール/);
  assert.match((await inspect('grok-app','OK','PWA')).手動操作.削除,/アンインストール/);
  for(const item of [
    await inspect('antigravity-ide','OK','AIDE','Antigravity Google.Antigravity 1.0'),
    await inspect('chatgpt-app','OK','shell:AppsFolder\\OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0!ChatGPT'),
  ]) { assert.deepEqual(item.操作,[]);assert.ok(item.手動操作.削除); }
  const unknown = await inspect('grok-app','未確認');
  assert.deepEqual(unknown.操作,[]);assert.equal(unknown.手動操作,undefined);
});
