// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import { access, readFile, realpath, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectOpenCodeNpm } from '../../scripts/opencode-npm.mjs';
import { aidiyCliEnvironment } from '../../scripts/aidiy-cli-environment.mjs';

// Diag の Copilot ボタンからのみ使用する固定の起動設定。API入力や端末の共通既定にはしない。
const DIAG_COPILOT_MODEL = 'claude-sonnet-5.5';
const DIAG_COPILOT_EFFORT = 'high';
export const DIAG_TERM_COPILOT_ENV = 'AIDIY_DIAG_TERM_COPILOT';
export const DIAG_TERM_COPILOT_LABEL = `${DIAG_COPILOT_MODEL} (${DIAG_COPILOT_EFFORT})`;

// 診断メニューとTermが共有する固定許可リスト。任意のモデル・プロンプト・コマンドは渡さない。
// 各オプションはCLIのツール承認用。ログイン・信頼確認や組織の禁止設定は解除しない。
export const CLI_LAUNCHERS = Object.freeze([
  ['claude', 'Claude Code', '--dangerously-skip-permissions', '承認省略'],
  ['codex', 'Codex CLI', '--dangerously-bypass-approvals-and-sandbox', '承認・sandbox省略'],
  ['copilot', 'GitHub Copilot CLI', '--yolo', 'YOLO'],
  ['agy', 'Antigravity CLI', '--dangerously-skip-permissions', '承認省略'],
  ['grok', 'Grok Build', '--yolo', 'YOLO'],
  ['muse', 'Muse Code', '--yolo', 'YOLO'],
  ['opencode', 'OpenCode', '--auto', '自動承認（deny維持）'],
  ['aidiy_hermes', 'AiDiy Hermes', '--yolo', 'YOLO'],
  // Pi は許可確認の仕組みを持たない（常に確認なし）。承認省略フラグは付けない。
  ['aidiy_pi', 'AiDiy Pi', null, 'YOLO（Pi標準）'],
  // Gemini は CLI 内で YOLO を既定にし、組織ポリシーと信頼設定を守る。
  ['aidiy_gemini', 'AiDiy Gemini', null, 'YOLO（Gemini標準）'],
  // command_codex をコンパイルした ~/.aidiy/bin/codex/aidiy_codex。Codex CLI と同じ承認・sandbox省略フラグ。
  ['aidiy_codex', 'AiDiy Codex', '--dangerously-bypass-approvals-and-sandbox', '承認・sandbox省略'],
].map(([id, name, flag, mode, autoApproveSupported = true]) => Object.freeze({ id, name, args: Object.freeze(flag ? [flag] : []), mode, autoApproveSupported })));
// Windows の実ファイル用。Antigravity CLI と別の固定IDだが、承認モードは共通。
export const AGY_EXE_LAUNCHER = Object.freeze({
  ...CLI_LAUNCHERS.find(item => item.id === 'agy'),
  id: 'agy_exe', name: 'agy.exe',
});
const byId = Object.freeze(Object.fromEntries([...CLI_LAUNCHERS, AGY_EXE_LAUNCHER].map(item => [item.id, item])));
const npmPackages = Object.freeze({ claude: '@anthropic-ai/claude-code', codex: '@openai/codex', copilot: '@github/copilot', opencode: '@opencode/cli' });
const validPath = value => typeof value === 'string' && value.length > 0 && !/[\0\r\n]/.test(value);
const envValue = (env, key, platform) => env[key] || (platform === 'win32' ? Object.entries(env).find(([name]) => name.toUpperCase() === key.toUpperCase())?.[1] : undefined);

export function validateCliOptions(kind, { cli, cliAutoApprove, provider, model } = {}) {
  if (cli !== undefined && (typeof cli !== 'string' || !Object.hasOwn(byId, cli))) throw Error(`--cli は ${Object.keys(byId).join(' / ')} から指定してください。`);
  if (cliAutoApprove !== undefined && typeof cliAutoApprove !== 'boolean') throw Error('--cli-auto-approve は真偽値で指定してください。');
  if (cli !== undefined && kind !== 'term') throw Error('--cli は --app term 専用です。');
  if (cliAutoApprove && !cli) throw Error('--cli-auto-approve には --cli が必要です。');
  if (cli && (provider !== undefined || model !== undefined)) throw Error('--cli と --provider / --model は同時に指定できません。CLI側の既定モデルを使用します。');
}

// VS Code 同梱の copilot-shim は本体が無いと導入を促して終了するだけなので、Copilot CLI として扱わない。
function vsCodeCopilotShim(file, env, platform) {
  if (platform !== 'win32' || !['copilot', 'copilot.exe'].includes(path.basename(file).toLowerCase())) return false;
  const directory = path.resolve(path.dirname(file)).toLowerCase();
  return [[envValue(env, 'LOCALAPPDATA', platform), 'Programs'], [envValue(env, 'ProgramFiles', platform)], [envValue(env, 'ProgramFiles(x86)', platform)]]
    .some(([root, ...relative]) => validPath(root) && path.isAbsolute(root)
      && directory === path.resolve(root, ...relative, 'Microsoft VS Code', 'bin', 'copilot-shim').toLowerCase());
}

async function usable(file, platform) {
  try { await access(file, platform === 'win32' ? constants.F_OK : constants.X_OK); return (await stat(file)).isFile(); } catch { return false; }
}
// .cmdはシェルで解釈しない。許可済みnpmパッケージの宣言済みbinだけをNodeへargvで渡す。
// PATHやプロジェクトに空白、日本語、引用符、&、%、$等が含まれてもコマンド文字列を生成しない。
async function npmInvocation(id, shim) {
  let packageName = npmPackages[id];
  if (!packageName) throw Error(`${byId[id].name}: このコマンド形式には対応していません。`);
  try {
    if (id === 'opencode') {
      const prefix = path.dirname(shim), root = path.join(prefix, 'node_modules');
      // V2 未移行時も、実際の shim が所有する公式 V1 の宣言済み bin を起動する。
      const { owner } = await inspectOpenCodeNpm({ prefix, root }, { platform: 'win32', executable: shim });
      if (!owner) throw Error('shim owner');
      packageName = owner.name;
    }
    const root = path.join(path.dirname(shim), 'node_modules', packageName);
    const metadata = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
    const declaredBin = typeof metadata.bin === 'string' ? metadata.bin : metadata.bin && Object.hasOwn(metadata.bin, id) ? metadata.bin[id] : undefined;
    const bin = typeof declaredBin === 'string' ? declaredBin.replace(/^\.\//, '') : undefined;
    if (metadata.name !== packageName || !validPath(bin) || path.isAbsolute(bin) || /^[A-Za-z]:/.test(bin) || /[\\]/.test(bin)
      || bin.split('/').some(part => !part || part === '.' || part === '..')) throw Error('bin');
    const target = await realpath(path.join(root, bin)), packageRoot = await realpath(root);
    const relative = path.relative(packageRoot, target);
    if (!relative || relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative) || !(await stat(target)).isFile()) throw Error('bin');
    if (/\.exe$/i.test(target)) return { executable: target, args: [] };
    if (!/\.(?:c?js|mjs)$/i.test(target)) {
      const header = (await readFile(target, 'utf8')).slice(0, 256).split(/\r?\n/, 1)[0];
      if (!/^#![^\r\n]*\bnode(?:\s|$)/.test(header)) throw Error('node bin');
    }
    return { executable: await realpath(process.execPath), args: [target] };
  } catch { throw Error(`${byId[id].name}: npmの安全な起動先を確認できません。公式CLIの配置を確認してください。`); }
}

// command_hermes/_setup.py のWindowsランチャーだけを読み、cmd.exeは使わない。
// PY / CLI 宣言だけを拾うと別形式や追加命令を見落とすため、生成済み全体の形式を照合する。
async function hermesInvocation(shim, platform) {
  try {
    if ((await stat(shim)).size > 64 * 1024) throw Error('launcher size');
    const script = (await readFile(shim, 'utf8')).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    const python = script.match(/^set "PY=([^"\r\n]+)"$/m)?.[1];
    const cli = script.match(/^set "CLI=([^"\r\n]+)"$/m)?.[1];
    if (!validPath(python) || !validPath(cli) || !path.isAbsolute(python) || !path.isAbsolute(cli)) throw Error('absolute paths');
    const expected = [
      '@echo off', 'chcp 65001 >nul', 'setlocal', '',
      `set "PY=${python}"`, `set "CLI=${cli}"`, '',
      'if not exist "%PY%" (', '  echo Python virtual environment was not found:',
      '  echo   %PY%', '  pause', '  exit /b 1', ')', '', '"%PY%" "%CLI%" %*', '',
    ].join('\n');
    if (script !== expected) throw Error('launcher format');
    const normalized = value => path.resolve(value).toLowerCase();
    if (path.basename(cli).toLowerCase() !== 'cli_main.py'
      || normalized(python) !== normalized(path.join(path.dirname(cli), '.venv', 'Scripts', 'python.exe'))
      || !await usable(python, platform) || !(await stat(cli)).isFile()) throw Error('Python / CLI');
    const executable = await realpath(python), entry = await realpath(cli);
    if (!validPath(executable) || !validPath(entry)) throw Error('real paths');
    return { executable, args: [entry] };
  } catch { throw Error('AiDiy Hermes: 安全な起動先を確認できません。command_hermes のセットアップで作成したランチャーと仮想環境を確認してください。'); }
}

// command_pi/_setup.py の aidiy_pi と同じ起動（node + source-resolver + AiDiy 入口）。
// PATH上のランチャーは解析せず、この配置先の command_pi だけを起動先にする。
const AIDIY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
async function piInvocation(root = AIDIY_ROOT) {
  try {
    const pi = path.join(root, 'command_pi');
    const resolver = path.join(pi, 'packages', 'coding-agent', 'src', 'experimental', 'source-resolver.ts');
    const entry = path.join(pi, 'aidiy', 'aidiy_pi.ts');
    for (const file of [resolver, entry]) if (!(await stat(file)).isFile()) throw Error('file');
    if (!(await stat(path.join(pi, 'node_modules'))).isDirectory()) throw Error('node_modules');
    const executable = await realpath(process.execPath), realEntry = await realpath(entry), realResolver = await realpath(resolver);
    if (!validPath(executable) || !validPath(realEntry) || !validPath(realResolver)) throw Error('real paths');
    return { executable, args: ['--import', pathToFileURL(realResolver).href, realEntry] };
  } catch { throw Error('AiDiy Pi: 起動先を確認できません。command_pi のセットアップ（python command_pi/_setup.py）を確認してください。'); }
}

// 同じ AiDiy 配置先のバンドルだけを起動する。本家 gemini / agy や別クローンの PATH は見ない。
export async function geminiInvocation(root = AIDIY_ROOT) {
  try {
    const folder = await realpath(path.join(root, 'command_gemini'));
    const expected = path.resolve(await realpath(root), 'command_gemini');
    if (path.relative(expected, folder)) throw Error('project root');
    const [entry, bundle] = await Promise.all([
      realpath(path.join(folder, 'aidiy', 'aidiy_gemini.mjs')),
      realpath(path.join(folder, 'bundle', 'gemini.js')),
    ]);
    for (const file of [entry, bundle]) {
      const relative = path.relative(folder, file);
      if (!validPath(file) || !relative || relative.startsWith('..' + path.sep)
        || relative === '..' || path.isAbsolute(relative) || !(await stat(file)).isFile()) throw Error('file');
    }
    return { executable: await realpath(process.execPath), args: [entry] };
  } catch { throw Error('AiDiy Gemini: python command_gemini/_setup.py でセットアップしてください。'); }
}

// command_codex/_compile.py が配置する ~/.aidiy/bin/codex/aidiy_codex(.exe)。PATH 上の同名は解析せず、この配置先だけを起動先にする。
async function codexInvocation(home, platform) {
  try {
    if (!validPath(home) || !path.isAbsolute(home)) throw Error('home');
    const file = path.join(home, '.aidiy', 'bin', 'codex', platform === 'win32' ? 'aidiy_codex.exe' : 'aidiy_codex');
    if (!await usable(file, platform)) throw Error('file');
    const executable = await realpath(file);
    if (!validPath(executable)) throw Error('real path');
    return { executable, args: [] };
  } catch { throw Error('AiDiy Codex: 起動先を確認できません。aidiy_diag の「コンパイル」または python command_codex/_compile.py でコンパイルしてください。'); }
}

// ファイルの存在と形式だけを検査する。--versionを含め、CLIやシェルは一切実行しない。
export async function resolveCliLaunch(id, { autoApprove = false, env = process.env, platform = process.platform } = {}) {
  validateCliOptions('term', { cli: id, cliAutoApprove: autoApprove });
  if (!id) throw Error('CLIを指定してください。');
  if (id.startsWith('aidiy_')) env = aidiyCliEnvironment(env);
  const definition = byId[id], windows = platform === 'win32';
  if (id === 'aidiy_pi') {
    const invocation = await piInvocation();
    // Pi は承認の有無で動作が変わらないため、表示モードは常に定義どおり。
    return { ...definition, ...invocation, env: { ...env }, autoApprove, mode: definition.mode };
  }
  if (id === 'aidiy_gemini') {
    const invocation = await geminiInvocation();
    return { ...definition, ...invocation, env: { ...env }, autoApprove,
      args: [...invocation.args, ...(autoApprove ? [] : ['--approval-mode=default'])],
      mode: autoApprove ? definition.mode : '通常承認' };
  }
  const get = key => envValue(env, key, platform);
  if (id === 'muse') {
    const {resolveMuseInstallation} = await import('../../scripts/muse-installation.mjs');
    const installed = await resolveMuseInstallation({env,platform,home:get(windows?'USERPROFILE':'HOME')});
    if (!installed) throw Error('Muse Code 本体が見つかりません。導入状況を確認してください。');
    return {...definition,executable:installed.binary,args:autoApprove?[...definition.args]:[],env:{...env},autoApprove,mode:autoApprove?definition.mode:'通常承認'};
  }
  if (id === 'aidiy_codex') {
    const invocation = await codexInvocation(get(windows ? 'USERPROFILE' : 'HOME'), platform);
    return { ...definition, ...invocation, args: [...invocation.args, ...(autoApprove ? definition.args : [])], env: { ...env }, autoApprove, mode: autoApprove ? definition.mode : '通常承認' };
  }
  const directories = (get('PATH') || '').split(windows ? ';' : ':').map(value => /^"[^"\r\n]+"$/.test(value) ? value.slice(1, -1) : value)
    .filter(value => validPath(value) && path.isAbsolute(value));
  const home = get(windows ? 'USERPROFILE' : 'HOME');
  const windowsAgy = windows && ['agy', 'agy_exe'].includes(id);
  const local = windowsAgy ? get('LOCALAPPDATA') : null;
  const standardAgy = validPath(local) && path.isAbsolute(local) ? path.join(local, 'agy', 'bin', 'agy.exe') : null;
  const extensionAgy = windowsAgy && validPath(home) && path.isAbsolute(home)
    ? path.join(home, '.gemini', 'bin', 'agy.exe') : null;
  const extensionReal = extensionAgy && await usable(extensionAgy, platform) ? await realpath(extensionAgy).catch(() => null) : null;
  if (id === 'agy_exe') {
    if (!windows) throw Error('agy.exe は Windows 専用です。');
    const candidates = [...(extensionReal ? [extensionReal] : []), ...directories.map(dir => path.join(dir, 'agy.exe'))];
    if (standardAgy) candidates.push(standardAgy);
    for (const candidate of new Set(candidates)) {
      if (!await usable(candidate, platform)) continue;
      const executable = await realpath(candidate).catch(() => null);
      if (validPath(executable)) return {
        ...definition, executable, args: autoApprove ? [...definition.args] : [], env: { ...env },
        autoApprove, mode: autoApprove ? definition.mode : '通常承認',
      };
    }
    throw Error('agy.exe が見つかりません。導入状況を確認してください。');
  }
  const extra = id === 'aidiy_hermes' ? [home && path.join(home, '.local', 'bin')]
    : windows ? [get('APPDATA') && path.join(get('APPDATA'), 'npm'), get('LOCALAPPDATA') && path.join(get('LOCALAPPDATA'), 'agy', 'bin'), home && path.join(home, '.local', 'bin'), home && path.join(home, '.grok', 'bin'),
      ...(id === 'copilot' ? [get('LOCALAPPDATA') && path.join(get('LOCALAPPDATA'), 'GitHubCopilotCLI')] : [])]
    : [home && path.join(home, '.local', 'bin'), home && path.join(home, '.grok', 'bin'), home && path.join(home, '.opencode', 'bin')];
  directories.push(...extra.filter(value => validPath(value) && path.isAbsolute(value)));
  const extensions = windows ? (id === 'agy' ? ['.exe', '.com'] : ['.exe', '.com', '.cmd']) : [''];
  for (const directory of new Set(directories)) for (const extension of extensions) {
    const candidate = path.join(directory, id + extension);
    if (!await usable(candidate, platform)) continue;
    if (id === 'copilot' && vsCodeCopilotShim(candidate, env, platform)) continue;
    const executable = await realpath(candidate);
    // PATH に拡張版が入っていても、それだけでは従来のCLIを有効にしない。
    if (extensionReal && executable.toLowerCase() === extensionReal.toLowerCase()
      && path.normalize(candidate).toLowerCase() !== standardAgy?.toLowerCase()) continue;
    if (!validPath(executable)) throw Error(`${definition.name}: 実行ファイルのパスが不正です。`);
    const invocation = windows && extension === '.cmd'
      ? await (id === 'aidiy_hermes' ? hermesInvocation(executable, platform) : npmInvocation(id, executable))
      : { executable, args: [] };
    const presetArgs = id === 'copilot' && get(DIAG_TERM_COPILOT_ENV) === '1'
      ? ['--model', DIAG_COPILOT_MODEL, `--reasoning-effort=${DIAG_COPILOT_EFFORT}`] : [];
    const cliEnv = { ...env };
    for (const name of Object.keys(cliEnv)) if (name.toUpperCase() === DIAG_TERM_COPILOT_ENV) delete cliEnv[name];
    return { ...definition, ...invocation, args: [...invocation.args, ...(autoApprove ? definition.args : []), ...presetArgs], env: cliEnv,
      autoApprove, mode: autoApprove ? definition.mode : '通常承認' };
  }
  throw Error(`${definition.name} が見つかりません。PATHまたは公式CLIの標準配置先を確認してください。`);
}
