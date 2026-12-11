// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import {lstat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolveProgram} from '../診断/probes.mjs';

export const SUMATRA_ID = 'sumatra-pdf';
const script = fileURLToPath(new URL('../../../scripts/windows_sumatra.py', import.meta.url));
const actions = Object.freeze({'導入':'install', '再導入':'reinstall', '削除':'remove'});
const command = (executable, action) => ({
  executable, args:['-I', '-B', '-X', 'utf8', script, action], cwd:path.dirname(script),
});
const failed = (message, status=400) => Object.assign(new Error(message), {status});

async function readState(python, {env, platform, run}) {
  let output = '';
  const result = await run({...command(python, 'status'), env, platform, timeout:10000, outputLimit:4096,
    onData:chunk=>{output += chunk;}});
  if (result.code !== 0 || result.error || result.cancelled || result.timedOut || result.overflow)
    throw failed('Sumatra PDF の配置先を確認できません。');
  try { return JSON.parse(output).state; }
  catch { throw failed('Sumatra PDF の配置先を確認できません。'); }
}

export async function inspectSumatra(entry, {env, platform, run, resolve=resolveProgram, home=os.homedir()}) {
  const item = {
    id:entry.id, パッケージ:'Sumatra PDF（AiDiy ポータブル版）', 操作:[],
    説明:'WindowsのF文書印刷用です。通常のブラウザー印刷には不要です。',
    確認説明:'操作対象は ~/.aidiy/bin 内の AiDiy 配置版だけです。PATH 上や他の方法で導入した版・利用者設定は変更しません。',
    再導入説明:'公式 ZIP を再取得して照合後に入れ替えます。事前に削除しません。',
  };
  if (platform !== 'win32') return {item:{...item, 理由:'WindowsのF文書印刷向けです。'}};
  try {
    if (!(await lstat(script)).isFile()) throw failed('Sumatra PDF の導入スクリプトを確認できません。');
    const python = await resolve({id:'python', commands:['python.exe','python3.exe']}, {env, platform});
    if (!python) throw failed('Python が見つかりません。');
    const state = await readState(python, {env, platform, run});
    if (state === 'unmanaged')
      return {item:{...item, 理由:'AiDiy の配置先または所有元を確認できないため、自動で変更しません。'}};
    if (!['missing','managed'].includes(state)) throw failed('Sumatra PDF の配置先を確認できません。');
    item.操作 = state === 'managed' ? ['再導入','削除'] : ['導入'];
    return {item, context:{python, prefix:path.join(home,'.aidiy','bin'), allowed:item.操作}};
  } catch (error) {
    return {item:{...item, 理由:error.status ? error.message : 'Sumatra PDF の配置先を確認できません。'}};
  }
}

export async function executeSumatra(entry, action, context, {env, platform, run}) {
  if (entry.id !== SUMATRA_ID || platform !== 'win32' || !Object.hasOwn(actions,action)
      || !context?.python || !context.allowed.includes(action))
    throw failed('Sumatra PDF の操作対象を確認できません。',409);
  const result = await run({...command(context.python, actions[action]), env,
    timeout:120000, 表示:`Sumatra PDF: ${action}`});
  if (result.cancelled) throw failed('操作を中止しました。');
  if (result.code !== 0 || result.error || result.timedOut || result.overflow)
    throw failed('Sumatra PDF の操作が完了しませんでした。詳細は実行ログを参照してください。');
  const state = await readState(context.python, {env, platform, run});
  if (state !== (action === '削除' ? 'missing' : 'managed'))
    throw failed('AiDiy の配置先で操作結果を確認できません。');
  return result;
}
