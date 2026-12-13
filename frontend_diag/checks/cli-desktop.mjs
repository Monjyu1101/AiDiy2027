// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
// Windows実機用。対話窓の代わりに同じTerm PTYで各CLIのヘルプを実行する。
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { resolveCliLaunch } from '../../frontend_aide/aidiy_term/cli-launch.mjs';
import { spawnTerm } from '../../frontend_aide/aidiy_term/term-process.mjs';
import { aidiyCliEnvironment } from '../../scripts/aidiy-cli-environment.mjs';

const ids = ['aidiy_hermes', 'aidiy_pi', 'aidiy_codex', 'aidiy_gemini'];
const marker = 'test-only-do-not-inherit';
const fixture = { OPENAI_API_KEY: marker, gEmInI_ApI_kEy: marker, CODEX_ACCESS_TOKEN: marker,
  SOME_CLIENT_SECRET: marker, CUSTOM_PASSWORD: marker, UNKNOWN_PROVIDER: marker };
function clean(value) {
  assert.ok(!JSON.stringify(value).includes(marker), '試験用の値が子プロセスに渡りました');
}

async function runCli() {
  clean(process.argv);
  for (const name of Object.keys(fixture)) assert.ok(!(name in process.env));
  const id = process.argv[process.argv.indexOf('--cli') + 1];
  assert.ok(ids.includes(id));
  const launch = await resolveCliLaunch(id, { env: { ...aidiyCliEnvironment(process.env), ...fixture } });
  clean([launch.args, launch.env]);
  const home = process.cwd();
  const env = { ...launch.env, HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home,
    CODEX_HOME: join(home,'.codex'), GROK_HOME: join(home,'.grok'), PI_CODING_AGENT_DIR: join(home,'.pi') };
  // 実PTYの内側でもキーを読み取らずに、環境変数名と引数を検査する。
  async function pty(executable, args, expected, input) {
    const term = spawnTerm(executable, args, { env, cwd: home, cols: 140, rows: 32, name: 'xterm-256color' });
    let output = '';
    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error(id + ' timeout')), 45000);
        term.onData(text => {
          output += text;
          if (input && output.includes('INPUT_READY')) {
            term.write(input + '\r');
            input = '';
          }
        });
        term.onError(() => { clearTimeout(timeout); reject(Error(id + ' PTY error')); });
        term.onExit(({exitCode}) => { clearTimeout(timeout); exitCode === 0 ? resolve() : reject(Error(id + ' exit ' + exitCode)); });
      });
      clean(output);
      assert.ok(expected.test(output), id + ' 出力不一致');
    } finally { await term.kill(); }
  }
  // 対話端末の先でさらにプロセスを起動し、環境・引数と日本語の往復を別々に検証する。
  await pty(process.execPath, [fileURLToPath(import.meta.url), '--terminal'], /DESCENDANT_OK/, '日本語入力確認');
  await pty(launch.executable, [...launch.args, '--help'], /help|usage|ヘルプ|使い方/i);
  process.send({ launchReady: true });
}

async function runMenus() {
  const { createServer } = await import('../diag/diag_main.mjs');
  const { createCliLauncher } = await import('../diag/起動/CLI起動.mjs');
  const modules = process.env.AIDIY_DOCUMENT_NODE_MODULES;
  const { chromium } = createRequire(import.meta.url)(modules ? join(modules, 'playwright-core') : 'playwright-core');
  const root = await mkdtemp(join(tmpdir(), 'diag-cli-live-'));
  const project = join(root, '試験 project');
  await mkdir(join(project, 'child'), { recursive: true });
  const env = Object.freeze({ ...aidiyCliEnvironment(process.env), ...fixture });
  const cliLauncher = createCliLauncher({ root, env, timeout: 55000,
    spawnFn(cmd, args, opts) {
      clean([args, opts.env]);
      assert.equal(opts.cwd, project);
      return spawn(cmd, [fileURLToPath(import.meta.url), '--probe', ...args.slice(1)], opts);
    } });
  const server = createServer({ token: 'diag-local-fixture', cliLauncher, launchRoot: project,
    keyStatusFn: async () => ({ 項目: [] }), previousResults: { snapshot: async () => ({}) },
    toolsStatusFn: async () => ({ online: false }), publicCache: { snapshot: () => ({ 状態: '未取得' }), input: () => ({}) } });
  let browser;
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(12000);
    const click = name => page.getByRole('button', { name, exact: true }).first().click();
    await page.goto('http://127.0.0.1:' + server.address().port + '/#token=diag-local-fixture');
    await page.locator('.diag-meta').filter({ hasText: '接続済' }).waitFor();
    await click('アプリ起動');
    await click('フォルダ選択');
    await page.locator('.app-folder-dialog input').fill(project);
    await click('移動');
    await page.locator('.app-folder-list').filter({ hasText: 'child' }).waitFor();
    await click('このフォルダを選択');
    for (const mode of ['standard', 'mini', 'micro']) {
      if (mode === 'mini') await click('ランチャー表示');
      if (mode === 'micro') {
        await click('元のサイズに戻す');
        await click('アイコン化');
      }
      for (const id of ids) {
        if (mode === 'micro') {
          const core = page.locator('.micro-core');
          await core.waitFor();
          if (await core.getAttribute('aria-expanded') !== 'true') await core.click();
          await page.locator('.micro-launcher.expanded .micro-deploy:not([inert])').waitFor();
        }
        const item = '[data-cli="' + id + '"]';
        const selector = mode === 'standard' ? item + ' button' : (mode === 'mini' ? '.mini-cli-button' : '.micro-app') + item;
        const [response] = await Promise.all([
          page.waitForResponse(r => decodeURI(new URL(r.url()).pathname).endsWith('/CLI起動/開始'), { timeout: 62000 }),
          // ミニのスクロール列と円形メニューは常時動くためキーボード操作で起動する。
          mode === 'standard' ? page.locator(selector).click() : page.locator(selector).press('Enter'),
        ]);
        assert.equal(response.request().postDataJSON().対象, id);
        const result = await response.json();
        clean(result);
        if (response.status() !== 202) throw Error(mode + ' ' + id + ' HTTP ' + response.status());
        const log = result.ログ ?? result.data?.ログ;
        clean(await readFile(log, 'utf8'));
        console.log(mode, id, 'PTY・ヘルプ・引数・環境・ログ OK');
      }
    }
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
  }
}

function assertIsolated() {
  clean(process.argv);
  assert.ok(!Object.keys(process.env).some(k=>/API_KEY|TOKEN|SECRET|PASSWORD|UNKNOWN_PROVIDER/i.test(k)));
}
if (process.argv[2] === '--descendant') {
  assertIsolated();
  assert.equal(process.argv[3], '日本語入力確認');
  console.log('DESCENDANT_OK');
} else if (process.argv[2] === '--terminal') {
  assertIsolated();
  const {createInterface} = await import('node:readline');
  const lines = createInterface({input:process.stdin, terminal:false});
  console.log('INPUT_READY');
  for await (const line of lines) {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), '--descendant', line], {
      stdio:['ignore','inherit','inherit'], windowsHide:true
    });
    process.exitCode = await new Promise(resolve=>child.once('exit',code=>resolve(code ?? 1)));
    break;
  }
  process.stdin.pause();
} else if (process.argv[2] === '--probe') {
  try { await runCli(); }
  catch (e) { console.error(e.name, e.message); process.exitCode = 1; process.disconnect(); }
} else await runMenus();
