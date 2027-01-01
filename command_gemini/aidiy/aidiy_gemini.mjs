#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { aidiyCliEnvironment, withAidiyLoopbackNoProxy } from '../../scripts/aidiy-cli-environment.mjs';
const directory = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const entry = resolve(directory, 'bundle', 'gemini.js');
if (!existsSync(entry)) {
  console.error('aidiy_gemini: python command_gemini/_setup.py でセットアップしてください。');
  process.exit(1);
}
// Never inherit a provider override from the caller. The parsed model chooses it.
const env = { ...withAidiyLoopbackNoProxy(aidiyCliEnvironment(process.env)), AIDIY_GEMINI_ROOT: resolve(directory, '..') };
const qualifiedModel = /^(?:google_oauth|google_chat|freeai_chat|openai_oauth|openai_chat|grok_oauth|claude_chat|openrt_chat|openrt_free|ollama_chat|local_chat|claude_cli|antigravity_cli|agy_cli|codex_cli|copilot_cli|opencode_cli|grok_cli|muse_cli)\/[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,299}(?:,(?:none|off|minimal|low|medium|high|xhigh|max))?$/;
const original = process.argv.slice(2);
const offline = original[0] === '--aidiy-offline';
const headless = offline || ['--aidiy-headless', '--aidiy-read-only','--aidiy-navi'].includes(original[0]);
const navi = original[0] === '--aidiy-navi';
const readonly = navi || original[0] === '--aidiy-read-only';
let args = original;
if (headless) {
  const requested = original.slice(1);
  const session = offline && /^--(?:resume|session-id)$/.test(requested[0] ?? '') &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requested[1] ?? '')
    ? requested.splice(0,2) : [];
  if (requested.length && (requested.length !== 2 || requested[0] !== '--model' ||
      (!['auto','same'].includes(requested[1]) && !qualifiedModel.test(requested[1])))) {
    console.error('aidiy_gemini: 不正なモデル指定です。');
    process.exit(2);
  }
  // 本文は stdin 経由。読み取り専用を別扱いにし、ブラウザを勝手に開かない。
  env.NO_BROWSER = 'true';
  if (readonly) env.AIDIY_GEMINI_READ_ONLY = '1';
  if (navi) env.AIDIY_GEMINI_NAVI = '1';
  args = ['--output-format', offline ? 'stream-json' : 'text',
    ...(readonly ? ['--approval-mode', 'default'] : []), ...session,
    ...(!requested.length || ['auto','same'].includes(requested[1]) ? [] : requested)];
}
// モデル切替では起動引数を差し替えず、監督プロセスから検証したモデル値だけを渡す。
const SWITCH_EXIT = 79;
const switchable = !headless && process.stdin.isTTY && process.stdout.isTTY;
const oauthCatalog = args.length === 1 && args[0] === '--list-oauth-models';
if (oauthCatalog) {
  // Same process: a cancelled Diag probe must not leave an OAuth subprocess behind.
  // 通常起動と同じ許可リストに限定し、GEMINI_CLI_HOME で共有ログイン先を変更させない。
  for (const name of Object.keys(process.env)) {
    if (!Object.hasOwn(env, name) || name.toUpperCase() === 'NO_PROXY') delete process.env[name];
  }
  process.env.NO_PROXY = env.NO_PROXY;
  process.env.AIDIY_GEMINI_ROOT = env.AIDIY_GEMINI_ROOT;
  process.env.AIDIY_GEMINI_OAUTH_CATALOG = '1';
  process.env.NO_BROWSER = 'true';
  process.env.GEMINI_CLI_NO_RELAUNCH = 'true';
  process.argv = [
    process.execPath,
    entry,
    '--list-models',
    '--output-format',
    'json',
  ];
  await import(pathToFileURL(entry).href);
} else {
  const run = (selection) => {
    if (selection) console.log('モデル接続先を変更し、新しい会話を開始します。');
    const child = spawn(process.execPath, [entry, ...args], {
      env: {
        ...env,
        ...(switchable ? {AIDIY_GEMINI_SWITCH_PARENT: String(process.pid)} : {}),
        ...(selection ? {AIDIY_GEMINI_SWITCH_MODEL: selection.model,
          AIDIY_GEMINI_SWITCH_PERSIST: selection.persist ? '1' : '0'} : {}),
      },
      stdio: switchable ? ['inherit', 'inherit', 'inherit', 'ipc'] : 'inherit',
    });
    let next;
    if (switchable) child.on('message', message => {
      if (message?.type === 'aidiy-gemini-switch-model' && typeof message.model === 'string' &&
          typeof message.persist === 'boolean' && qualifiedModel.test(message.model)) next = message;
    });
    child.on('error', () => {
      console.error('aidiy_gemini の起動に失敗しました。');
      process.exitCode = 1;
    });
    child.on('close', (code, signal) => {
      if (code === SWITCH_EXIT && next) run(next);
      else process.exitCode = code ?? (signal === 'SIGINT' ? 130 : 1);
    });
  };
  run();
}
