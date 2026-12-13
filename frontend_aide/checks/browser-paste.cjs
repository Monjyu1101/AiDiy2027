// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
// Windowsで node checks/browser-paste.cjs。OSクリップボードが空の場合に限り実行。
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, readFile, writeFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

async function receiver() {
  assert.equal(process.platform, 'win32');
  const { electronExecutable } = await import('../viewer/launch-options.mjs');
  const { aidiyCliEnvironment } = await import('../../scripts/aidiy-cli-environment.mjs');
  const modules = process.env.AIDIY_DOCUMENT_NODE_MODULES;
  const { chromium } = require(modules ? join(modules, 'playwright-core') : 'playwright-core');
  const root = await mkdtemp(join(tmpdir(), 'aidiy-browser-paste-'));
  let browser, child;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-position=-2400,-2400'] });
    const page = await browser.newPage();
    await page.setContent('<div contenteditable="true">paste</div>');
    await page.evaluate(() => {
      document.addEventListener('paste', async event => {
        event.preventDefault();
        const file = event.clipboardData.files[0];
        if (file?.type !== 'image/png') return;
        const image = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d').drawImage(image, 0, 0);
        window.result = canvas.toDataURL();
      }, { once: true });
    });
    child = spawn(electronExecutable(), [__filename, root], {
      cwd: root, windowsHide: true, env: aidiyCliEnvironment(process.env),
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    });
    const exit = once(child, 'exit');
    const ready = await Promise.race([once(child, 'message'), exit]);
    assert.equal(ready[0], 'captured');
    await page.bringToFront();
    await page.locator('div').press('Control+v');
    await page.waitForFunction(() => window.result, undefined, { timeout: 8000 });
    const png = await page.evaluate(() => window.result.split(',')[1]);
    await writeFile(join(root, 'paste.png'), Buffer.from(png, 'base64'));
    child.send('compare');
    assert.equal((await exit)[0], 0);
  } finally {
    if (child?.connected) child.disconnect();
    await browser?.close();
    if (child && child.exitCode === null) await once(child, 'exit');
    await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

async function capture() {
  const { app, BrowserWindow, WebContentsView, session, screen, clipboard, ClipboardItem, nativeImage } = require('electron');
  const { createBrowserViews } = require('../デスクトップ/ブラウザ.cjs');
  const root = process.cwd();
  app.setPath('userData', root);
  await app.whenReady();
  const server = require('node:http').createServer((_, response) => {
    response.end('<body style="background:#0852af"><div style="background:#feac22;height:100px">AiDiy Browser</div>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const win = new BrowserWindow({ width: 740, height: 510, show: false, frame: false });
  await win.loadURL('data:text/html,<body>Browser');
  const record = { window: win, url: 'http://localhost:1', kind: 'browser', browserSession: 'paste' };
  const file = join(root, 'capture.png');
  const views = createBrowserViews({ BrowserWindow, WebContentsView, session, screen, clipboard, ClipboardItem,
    projectRoot: root, trustedEvent: () => record, captureImage: async ({png}) => {
      await writeFile(file, png);
      const status = execFileSync('powershell.exe', ['-NoProfile', '-Sta', '-Command',
        'Add-Type -AssemblyName System.Windows.Forms; $obj=[Windows.Forms.Clipboard]::GetDataObject(); if ($null -eq $obj) {0} else {$obj.GetFormats($false).Length}'],
        { windowsHide: true, encoding: 'utf8' });
      assert.equal(status.trim(), '0', 'クリップボード使用中のため中止');
      return { path: 'capture.png' };
    } });
  const action = (name, value) => views.action({ sender: win.webContents }, name, value);
  const contents = views.attach(record, 'http://127.0.0.1:' + server.address().port, true, true, 'online');
  const loaded = once(contents, 'did-finish-load');
  await action('bounds', { left: 0, top: 50, width: 740, height: 460 });
  await loaded;
  win.showInactive();
  await contents.executeJavaScript('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
  const result = await action('capture');
  assert.equal(result.ok, true, result.error);
  assert.equal(result.captureCopied, true);
  const original = nativeImage.createFromBuffer(await readFile(file));
  try {
    const signal = Promise.race([once(process, 'message'), once(process, 'disconnect')]);
    process.send('captured');
    assert.equal((await signal)[0], 'compare');
    const paste = nativeImage.createFromBuffer(await readFile(join(root, 'paste.png')));
    assert.deepEqual(paste.getSize(), original.getSize());
    assert.ok(original.getSize().width > 100 && original.getSize().height > 100);
    assert.ok(paste.toBitmap().equals(original.toBitmap()), '貼付画像の画素不一致');
    console.log('Electron Browser → Windows → Chrome Ctrl+V 全画素一致', original.getSize());
  } finally {
    const [item] = await clipboard.read();
    if (item?.types.includes('image/png')) {
      const current = nativeImage.createFromBuffer(Buffer.from(await (await item.getType('image/png')).arrayBuffer()));
      if (current.toBitmap().equals(original.toBitmap())) clipboard.clear();
    }
  }
}

if (process.versions.electron) {
  const { app } = require('electron');
  capture().then(() => app.exit(0), e => { console.error(e); app.exit(1); });
} else receiver().catch(e => { console.error(e); process.exitCode = 1; });
