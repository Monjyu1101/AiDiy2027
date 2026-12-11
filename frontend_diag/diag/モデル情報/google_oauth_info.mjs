// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// AiDiy の公開利用条件は LICENSE を参照。
// Gemini CLI 専用の一覧。共通 Chat・Code・Hermes・Pi・Codex の合成元にしない。
import {execFile} from 'node:child_process';
import {access, stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

export const GOOGLE_OAUTH_MODELS_FILE = 'google_oauth_models_info.json';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const alternateAuth = new Set(['GEMINI_API_KEY','GOOGLE_API_KEY','GOOGLE_GENAI_USE_VERTEXAI','GOOGLE_CLOUD_ACCESS_TOKEN',
  'GOOGLE_GENAI_USE_GCA','GOOGLE_APPLICATION_CREDENTIALS','GOOGLE_GEMINI_BASE_URL','AIDIY_GEMINI_PROVIDER','AIDIY_GEMINI_OAUTH_CATALOG']);
const validId = value => typeof value === 'string' && /^(?:gemini|gemma)-[a-zA-Z0-9][a-zA-Z0-9._-]{0,190}$/.test(value);
const item = (状態, 説明, models = {}) => ({
  形式: 1, プロバイダ: 'google_oauth', 専用: 'aidiy_gemini', 認証方式: 'Google OAuth',
  取得元: 'aidiy_gemini --list-oauth-models', 状態, 説明, 確認日時: new Date().toISOString(), models,
});

export async function googleOAuthModelsInfo({projectRoot = root, env = process.env, run = promisify(execFile), signal} = {}) {
  const folder = path.join(projectRoot, 'command_gemini');
  const entry = path.join(folder, 'aidiy', 'aidiy_gemini.mjs');
  try {
    const files = await Promise.all([stat(entry), stat(path.join(folder, 'bundle', 'gemini.js'))]);
    if (!files.every(file => file.isFile())) return item('未導入','aidiy_gemini のセットアップが必要です。');
  } catch (error) {
    return error?.code === 'ENOENT'
      ? item('未導入','aidiy_gemini のセットアップが必要です。')
      : item('NG','aidiy_gemini の導入状態を確認できません。');
  }
  if (signal?.aborted) return item('未実施','モデル一覧確認を中止しました。');
  try {
    const {stdout} = await run(process.execPath, [entry, '--list-oauth-models'], {
      cwd: projectRoot, encoding: 'utf8', windowsHide: true, shell: false, signal,
      timeout: 15000, maxBuffer: 256 * 1024,
      env: {...Object.fromEntries(Object.entries(env).filter(([key]) => !alternateAuth.has(key.toUpperCase()))), NO_BROWSER:'true'},
    });
    const result = JSON.parse(stdout);
    if (result?.provider !== 'google_oauth' || result?.consumer !== 'aidiy_gemini' || !Array.isArray(result?.models)) {
      return item('NG','Gemini CLI 専用のモデル一覧を確認できません。');
    }
    const ids = [...new Set(result.models.filter(validId))].slice(0,500);
    return ids.length
      ? item('OK','ログイン済み Gemini CLI のモデル枠から取得しました。', Object.fromEntries(ids.map(id => [id,id])))
      : item('未取得','ログイン先のモデル枠から候補を取得できませんでした。');
  } catch {
    if (signal?.aborted) return item('未実施','モデル一覧確認を中止しました。');
    return item('NG','Gemini CLI の Google ログイン状態と接続を確認してください。');
  }
}

export async function writeGoogleOAuthInfo(directory, writeResult, {readInfo = googleOAuthModelsInfo, signal} = {}) {
  const value = await readInfo({signal});
  if (signal?.aborted) return {file:null, info:null};
  const file = path.join(directory, GOOGLE_OAUTH_MODELS_FILE);
  if (value.状態 === '未導入') {
    try { await access(file); }
    catch (error) { if (error?.code === 'ENOENT') return {file:null, info:value}; throw error; }
  }
  await writeResult(file,value);
  return {file:GOOGLE_OAUTH_MODELS_FILE, info:value};
}
