// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import { stripVTControlCharacters } from 'node:util';
import { probe } from '../診断/probes.mjs';
import { officialWinget } from './winget.mjs';

// GUI 製品の ID だけを登録する。Grok はブラウザーのインストール機能を使う。
const products = Object.freeze({
  'github-desktop': 'GitHub.GitHubDesktop',
  'chatgpt-app': 'OpenAI.ChatGPT',
  'claude-app': 'Anthropic.Claude',
  'antigravity-ide': 'Google.AntigravityIDE',
  'grok-app': null,
});
export const isDesktopApp = id => Object.hasOwn(products, id);
const failure = message => Object.assign(new Error(message), {status:409});

function manualStep(entry, action, platform) {
  if (entry.id === 'grok-app') {
    if (action === '導入') return '「公式サイトを開く」で Grok を開き、Chrome または Edge のメニューからこのページをアプリとしてインストールしてください。アプリ名は Grok にします。';
    return 'Grok を登録したブラウザーのアプリ管理画面で Grok を選び、アンインストールしてください。OS から導入した場合は、OS のアプリ管理から削除してください。';
  }
  if (action === '導入') return '「公式サイトを開く」でデスクトップ版を選び、この端末にインストールしてください。';
  if (platform === 'win32') return 'Windows の「設定」→「アプリ」→「インストールされているアプリ」で、確認結果に表示された製品を選び、アンインストールしてください。';
  if (platform === 'darwin') return '対象のアプリを終了し、Finder の「アプリケーション」で対象を選んでゴミ箱に移動してください。';
  return 'このアプリを導入したソフトウェア管理ツールで対象のデスクトップ版を選び、削除してください。';
}

async function windowsInventory({env, run, getWinget}) {
  const executable = await getWinget({env, run});
  let output = '';
  const result = await run({executable, args:['list','--source','winget','--disable-interactivity'],
    env, platform:'win32', timeout:20000, outputLimit:1024*1024, onData:part => { output += part; }});
  const empty = Number.isInteger(result.code) && (result.code >>> 0) === 0x8a150014;
  if ((!empty && result.code !== 0) || result.error || result.cancelled || result.timedOut || result.overflow) return null;
  const lines = empty ? [] : stripVTControlCharacters(output).split(/\r?\n/).map(line => line.trim().split(/\s+/));
  return {executable, lockKey:executable, lines};
}

export async function inspectDesktopApps(entries, {env, platform, run, probeFn=probe, getWinget=officialWinget}) {
  const [installation, inventory] = await Promise.all([
    Promise.all(entries.map(async entry => {
      try { return await probeFn(entry, {env, platform}); }
      catch { return {状態:'未確認', 説明:'デスクトップアプリの登録を確認できませんでした。'}; }
    })),
    platform === 'win32' && entries.some(entry => products[entry.id])
      ? windowsInventory({env,run,getWinget}).catch(() => null) : null,
  ]);
  const items = entries.map((entry, index) => {
    const {状態, パス, 説明} = installation[index];
    const base = {id:entry.id, 操作:[]};
    if (!['OK','未検出'].includes(状態)) return {...base, 理由:説明};
    const action = 状態 === 'OK' ? '削除' : '導入';
    const pkg = products[entry.id];
    const matches = inventory?.lines.filter(words => words.includes(pkg)).length;
    const classic = entry.id === 'chatgpt-app' && パス?.includes('OpenAI.ChatGPT-Desktop_');
    if (pkg && !classic && matches === (action === '削除' ? 1 : 0)) {
      return {...base, 操作:[action], パッケージ:pkg, 説明:'WinGet でデスクトップ版を操作します。',
        操作確認文: action === '削除'
          ? `${entry.name}（${pkg}）をこの PC から削除しますか？\n未保存の作業を保存し、アプリを終了してから実行してください。`
          : `${entry.name}（${pkg}）のデスクトップ版をこの PC に導入しますか？`};
    }
    return {...base, 手動操作:{[action]:manualStep(entry, action, platform)}, 説明:'導入元に合わせた操作手順を表示します。'};
  });
  return {items, context:inventory};
}

export async function executeDesktopApp(entry, action, context, options) {
  const pkg = products[entry.id];
  if (options.platform !== 'win32' || !pkg || !context?.executable || !['導入','削除'].includes(action))
    throw failure('このアプリの自動操作は利用できません。');
  const args = [action === '削除' ? 'uninstall' : 'install','--id',pkg,'--exact','--source','winget','--disable-interactivity'];
  if (action === '導入') args.push('--no-upgrade');
  const result = await options.run({...options, executable:context.executable, args, 表示:`winget ${args.join(' ')}`});
  if (result.code !== 0 || result.error || result.cancelled || result.timedOut || result.overflow)
    throw failure(`WinGet の操作が完了しませんでした（終了コード ${result.code ?? '起動不可'}）。実行ログを確認してください。`);
  return result;
}
