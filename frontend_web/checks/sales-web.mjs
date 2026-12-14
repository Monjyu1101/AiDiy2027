// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
// backend_server/checks/sales_web.py の一時サーバー専用
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { mkdir, writeFile, readdir, readFile, rename } from 'node:fs/promises';
import { createServer } from 'vite';

const modules = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = createRequire(import.meta.url)(modules ? join(modules, 'playwright-core') : 'playwright-core');
const target = 'http://127.0.0.1:' + Number(process.argv[2]);
assert.equal(await (await fetch(target + '/test-scope')).text(), '"sales-web-temporary"');
const vite = await createServer({ server: { host: '127.0.0.1', port: 0, hmr: false,
  proxy: Object.fromEntries(['/core', '/apps', '/mcp'].map(p => [p, { target }])) } });
let browser;
let writer;
try {
  await vite.listen();
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port;
  browser = await chromium.launch({ channel: 'chrome', headless: true, executablePath: process.env.CHROME_PATH });
  if (process.argv.includes('--manual-print')) {
    // キオスク印刷の選択先がOS既定に戻った場合にも紙へ出力させない。
    assert.equal(process.platform, 'win32', 'F-701 の自動操作は Windows 専用です');
    execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
      $ErrorActionPreference = 'Stop'
      foreach ($printer in Get-Printer) {
        if ($printer.DriverName -eq 'Microsoft Print To PDF' -and $printer.PortName -eq 'PORTPROMPT:') { continue }
        if ($printer.DriverName -like 'Send to Microsoft OneNote*' -and $printer.PortName -eq 'nul:') { continue }
        throw 'F-701: unexpected printer'
      }`], { windowsHide: true });
    const root = dirname(process.argv[3]);
    const profile = join(root, 'profile');
    const output = join(root, 'print');
    await mkdir(output);
    await mkdir(join(profile, 'Default'), { recursive: true });
    const appState = { version: 2, recentDestinations: [{ id: 'Save as PDF', origin: 'local', account: '' }],
      selectedDestinationId: 'Save as PDF', marginsType: 1, shouldPrintBackgrounds: true,
      mediaSize: { name: 'ISO_A4', width_microns: 210000, height_microns: 297000 } };
    await writeFile(join(profile, 'Default', 'Preferences'), JSON.stringify({
      printing: { print_preview_sticky_settings: { appState: JSON.stringify(appState) } },
      savefile: { default_directory: output }, download: { default_directory: output }
    }));
    writer = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: false,
      args: ['--kiosk-printing'], viewport: { width: 1440, height: 950 } });
  }
  async function login(id) {
    const page = id === 'writer' && writer ? await writer.newPage() : await browser.newPage({ viewport: { width: 1440, height: 950 } });
    page.setDefaultTimeout(30000);
    await page.goto(origin);
    await page.getByPlaceholder('利用者ID').fill(id);
    await page.getByPlaceholder('パスワード').fill('training-only');
    await page.locator('.login-btn').click();
    await page.locator('.login-btn').waitFor({ state: 'detached' });
    return page;
  }
  // 認証情報はブラウザから出さない。
  const post = (page, path, body) => page.evaluate(async ([path, body]) => {
    const response = await fetch('/apps/' + path, { method: 'POST', headers: {
      'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('token')
    }, body: JSON.stringify(body) });
    return [response.status, await response.json()];
  }, [path, body]);
  const page = await login('writer');
  const btn = name => page.getByRole('button', { name, exact: true });
  const link = name => page.getByRole('link', { name, exact: true });
  const list = master => origin + '/Mマスタ/' + master + '/一覧';
  const form = page.locator('form.detail-form');
  const day = '2026/12/10';
  const category = '追加区分';
  const reader = await login('reader');
  async function lifecycle(master, name, key, expected) {
    const get = async () => (await post(page, master + '/取得', key))[1].data;
    await link(name).click();
    await btn('削除').click();
    await btn('OK').click();
    await page.getByLabel('無効も表示').waitFor();
    assert.equal((await get()).有効, false);
    await page.getByLabel('無効も表示').check();
    await link(name).click();
    await btn('その他').click();
    await page.locator('.valid-checkbox-label').click();
    await btn('更新').click();
    await link(name).waitFor();
    const saved = await get();
    assert.equal(saved.有効, true);
    expected(saved);
    await reader.goto(list(master));
    await reader.getByRole('link', { name, exact: true }).click();
    await reader.locator('fieldset[disabled]').waitFor();
    assert.equal(await reader.getByRole('button', { name: /^(登録|更新|削除)$/ }).count(), 0);
    const body = master === 'M税率区分' ? { ...key, 税率区分名: '禁止' } : { ...key, 明細: saved.明細 };
    for (const op of ['登録', '変更', '削除']) {
      assert.equal((await post(reader, master + '/' + op, op === '削除' ? key : body))[0], 403);
    }
    assert.deepEqual(await get(), saved);
    console.log(master, '登録・変更・無効化・復帰・参照制限・書込3操作403 OK');
  }
  await page.goto(list('M税率区分'));
  await btn('新規').click();
  await form.getByLabel(/税率区分ID/).fill('12');
  await form.getByLabel(/税率区分名/).fill(category);
  await btn('登録').click();
  await link(category).click();
  await form.getByLabel('税率区分備考').fill('試験');
  await btn('更新').click();
  await lifecycle('M税率区分', category, { 税率区分ID: 12 }, row => assert.equal(row.税率区分備考, '試験'));
  await page.goto(list('M税率設定'));
  await btn('新規').click();
  await form.getByLabel(/税率適用日付/).fill(day);
  for (const [pattern, value] of [[/1 : 標準/, '0.10'], [/2 : 軽減/, '0.08'], [/12 : 追加区分/, '0.12']]) {
    await form.getByLabel(pattern).fill(value);
  }
  await btn('登録').click();
  await link(day).click();
  await form.getByLabel(/12 : 追加区分/).fill('0.15');
  await btn('更新').click();
  await lifecycle('M税率設定', day, { 税率適用日付: '2026-12-10' },
    row => assert.equal(row.明細.find(x => x.税率区分ID === 12).税率, '0.15'));

  const products = [[12, '追加品'], [2, '軽減品']];
  for (const [id, name] of products) {
    const result = await post(page, 'M商品/登録', { 商品ID: 'P' + id, 商品名: name, 税率区分ID: id,
      売上単価: '50.00', 単位: '個', 商品分類ID: 'TEST' });
    assert.equal(result[1].status, 'OK');
  }
  await page.goto(origin + '/Tトラン/T商品売上/一覧');
  await btn('新規').click();
  await page.locator('tbody .select-cell option[value="P12"]').first().waitFor({ state: 'attached' });
  await page.locator('#form-date').fill('2026-12-10');
  for (const [index, [id]] of products.entries()) {
    const selects = page.locator('tbody .select-cell');
    if (await selects.count() <= index) await btn('行追加').click();
    await selects.nth(index).selectOption('P' + id);
    const qty = page.locator('tbody input[inputmode=numeric]:not([aria-label])').nth(index);
    await qty.fill('2');
    await qty.press('Tab');
  }
  await page.locator('.tax-gross').getByText('223', { exact: true }).waitFor();
  const response = page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === '/apps/T商品売上/登録');
  const issued = page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === '/core/F文書発行/売上登録');
  await btn('登録/発行').click();
  const saved = (await (await response).json()).data;
  assert.equal(saved.売上日, '2026-12-10');
  assert.equal(Number(saved.税額.伝票税込金額), 223);
  assert.equal(Number(saved.税額.伝票税額合計), 23);
  assert.equal((await (await issued).json()).status, 'OK');
  assert.equal((await issued).request().postDataJSON().売上伝票ID, saved.売上伝票ID);
  await page.waitForURL(url => decodeURI(url.pathname) === '/Tトラン/T商品売上/一覧');
  await page.goto(origin + '/Tトラン/T商品売上/編集?' + new URLSearchParams({ モード: '編集', 売上伝票ID: saved.売上伝票ID }));
  await page.locator('.tax-gross').getByText('223', { exact: true }).waitFor();
  assert.equal(await btn('PDF文書発行').count(), 0);
  console.log('T商品売上 15%・8%の2明細、保存後の再表示とPDF発行依頼 OK');
  // 発行ワーカーで保存した原本を、同じログインのF文書一覧から取得する。
  const title = '売上伝票 ' + saved.売上伝票ID;
  for (const actor of [page, reader]) {
    await actor.goto(origin + '/F文書');
    await actor.getByRole('region', {name:/F文書ファイリング/}).getByRole('link',{name:/F文書内容/}).click();
    if (actor === reader) {
      await actor.getByText('文書がありません。').waitFor();
      assert.equal(await actor.getByRole('link',{name:title,exact:true}).count(),0);
      continue;
    }
    const item = link(title);
    const deadline = Date.now() + 90000;
    while (!await item.isVisible() && Date.now() < deadline) {
      await page.waitForTimeout(900);
      if (!await item.isVisible()) await btn('再検索').click();
    }
    await item.waitFor();
    await page.getByLabel('キーワード').fill(saved.売上伝票ID);
    await btn('再検索').click();
    await item.waitFor();
    const [file] = await Promise.all([page.waitForEvent('download'),
      page.getByRole('button',{name:/^売上伝票_.*\.pdf$/}).click()]);
    await file.saveAs(process.argv[3]);
    await item.click();
    assert.equal(await page.getByLabel('タイトル',{exact:true}).inputValue(),title);
    assert.equal(await page.getByLabel('金額（円）').inputValue(),'223');
    if (writer) {
      const root = dirname(process.argv[3]);
      const output = join(root, 'print');
      const [popup] = await Promise.all([page.waitForEvent('popup'), btn('ブラウザーで印刷').click()]);
      await popup.waitForURL('blob:**');
      // Chrome 内蔵ビューアーは拡張機能内で初期化され、ページ側から内部DOMを参照できない。
      await popup.waitForLoadState('load');
      await popup.waitForTimeout(1800);
      await popup.evaluate(() => { setTimeout(() => window.print(), 0); });
      let file;
      for (let i = 0; i < 60; i++) {
        await page.waitForTimeout(500);
        const pdf = (await readdir(output)).find(f => /\.pdf$/i.test(f));
        if (pdf && (await readFile(join(output, pdf))).subarray(-32).includes('%%EOF')) { file = pdf; break; }
      }
      assert.ok(file, 'ChromeのPDF保存が完了していません');
      await rename(join(output, file), join(root, 'printed.pdf'));
      await popup.close();
      await btn('印刷済みを記録').click();
      await btn('OK').click();
      await page.getByText('印刷済みを記録しました。').waitFor();
      await page.reload();
      const stamp = await page.locator('span').filter({hasText:/^印刷済み/}).locator('small').first().innerText();
      assert.match(stamp, /\d+:\d+:\d+/);
      await page.goto(origin + '/C管理');
      await page.getByRole('region', {name:/F文書ファイリング/}).getByRole('link',{name:/F文書内容/}).click();
      await link(title).waitFor();
      await link('F文書印刷へ').click();
      await page.getByText('印刷済み ' + stamp, {exact:true}).first().waitFor();
      await page.reload();
      await page.getByText('印刷済み ' + stamp, {exact:true}).first().waitFor();
      console.log('F-701 Chrome PDF保存・文書内容と印刷一覧の再読込後の日時一致 OK', stamp);
    }
  }
  console.log('F文書内容 発行済みPDFを検索・取得・再表示、別利用者の一覧から除外 OK');
  if (process.argv.includes('--camera')) {
    const { checkCamera } = await import('./filing-camera.mjs');
    await checkCamera(page, reader, origin);
  }
} finally {
  await writer?.close();
  await browser?.close();
  await vite.close();
}
