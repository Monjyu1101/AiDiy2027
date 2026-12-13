// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import {lstat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {resolveProgram} from '../診断/probes.mjs';

// スクリプトと許可する項目は各プロバイダーで固定し、画面からは指定させない。
export function portableInstaller({name, script, ids, folder, timeout, unsupported, details}) {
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
      throw failed(`${name} の配置先を確認できません。`);
    try { return JSON.parse(output).state; }
    catch { throw failed(`${name} の配置先を確認できません。`); }
  }

  async function inspect(entry, {env, platform, run, resolve=resolveProgram, home=os.homedir()}) {
    const item = {id:entry.id, 操作:[], ...details};
    if (!ids.includes(entry.id)) throw failed('対象外の項目です。');
    if (platform !== 'win32') return {item:{...item, 理由:unsupported}};
    try {
      if (!(await lstat(script)).isFile()) throw failed(`${name} の導入スクリプトを確認できません。`);
      const python = await resolve({id:'python', commands:['python.exe','python3.exe']}, {env, platform});
      if (!python) throw failed('Python が見つかりません。');
      const state = await readState(python, {env, platform, run});
      if (state === 'unsupported') return {item:{...item, 理由:unsupported}};
      if (state === 'unmanaged')
        return {item:{...item, 理由:'AiDiy の配置先または所有元を確認できないため、自動で変更しません。'}};
      if (!['missing','managed'].includes(state)) throw failed(`${name} の配置先を確認できません。`);
      item.操作 = state === 'managed' ? ['再導入','削除'] : ['導入'];
      return {item, context:{python, prefix:path.join(home,'.aidiy','bin',folder), allowed:item.操作}};
    } catch (error) {
      return {item:{...item, 理由:error.status ? error.message : `${name} の配置先を確認できません。`}};
    }
  }

  async function execute(entry, action, context, {env, platform, run}) {
    if (!ids.includes(entry.id) || platform !== 'win32' || !Object.hasOwn(actions,action)
        || !context?.python || !context.allowed.includes(action))
      throw failed(`${name} の操作対象を確認できません。`,409);
    const result = await run({...command(context.python, actions[action]), env,
      timeout, 表示:`${name}: ${action}`});
    if (result.cancelled) throw failed('操作を中止しました。');
    if (result.code !== 0 || result.error || result.timedOut || result.overflow)
      throw failed(`${name} の操作が完了しませんでした。詳細は実行ログを参照してください。`);
    const state = await readState(context.python, {env, platform, run});
    if (state !== (action === '削除' ? 'missing' : 'managed'))
      throw failed('AiDiy の配置先で操作結果を確認できません。');
    return result;
  }

  return {inspect, execute};
}
