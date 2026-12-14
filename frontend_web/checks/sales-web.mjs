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
  page.on('pageerror', error => console.log('画面エラー', error.message));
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
  if (!process.argv.includes('--revisions')) {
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

  }
  const products = [[12, '追加品'], [2, '軽減品']];
  for (const [id, name] of products) {
    const result = await post(page, 'M商品/登録', { 商品ID: 'P' + id, 商品名: name, 税率区分ID: id,
      売上単価: '50.00', 単位: '個', 商品分類ID: 'TEST' });
    assert.equal(result[1].status, 'OK', JSON.stringify(result[1]));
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
  await btn('登録/印刷').click();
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
  assert.equal((await issued).request().postDataJSON().印刷依頼, true);
  const title = 'T商品売上：' + saved.売上伝票ID;
  const revisions = process.argv.includes('--revisions');
  if (revisions) {
    const edit = page.url();
    const wait = path => page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === '/core/' + path);
    async function printDoc(docID, reprint = false) {
      const table = page.locator('.filing-list tbody');
      const request = table.getByRole('button', { name: '印刷依頼', exact: true });
      if (reprint) {
        const view = new URL(edit);
        view.searchParams.set('モード', '表示');
        await page.goto(view.href);
        await btn('再印刷').waitFor();
        assert.equal(await btn('更新/印刷').count(), 0);
        await btn('再印刷').click();
      } else {
        await page.goto(origin + '/Fファイリング/F文書内容/一覧');
        const deadline = Date.now() + 90000;
        const item = page.locator('a.filing-record-link').filter({hasText: title});
        while (!(await item.first().getAttribute('href', {timeout:1000}).catch(()=>'') || '').includes(docID)) {
          assert.ok(Date.now() < deadline, '発行された原本を確認できません');
          await page.waitForTimeout(800);
          await btn('再検索').click();
        }
        await item.click();
        await btn('印刷').click();
      }
      await table.getByText(title, {exact:true}).waitFor();
      const params = new URL(page.url()).searchParams;
      for (const [key, value] of [['採番ID','T商品売上'],['伝票番号',saved.売上伝票ID]]) {
        assert.equal(params.get(key), value);
      }
      assert.equal(await page.getByLabel('伝票キー', {exact:true}).inputValue(), title);
      assert.equal(await table.locator('tr').count(), 1);
      if (reprint) {
        await page.getByLabel('無効も表示').check();
        await table.getByText(/原本: 無効/).waitFor();
        assert.equal(await table.locator('tr').count(), 2);
        assert.equal(await request.count(), 1);
        await request.click();
        await page.getByText(/再印刷しますか？/).waitFor();
        const submitted = wait('F文書印刷/登録');
        await btn('OK').click();
        const result = await submitted;
        assert.equal(result.status(), 200, await result.text());
        const job = (await result.json()).data;
        assert.equal(job.文書ID, docID);
        assert.equal(job.プリンター, 'Microsoft Print to PDF');
        assert.ok(result.request().postDataJSON().再印刷元ID);
      }
      // 初回・訂正は売上画面から発行と印刷を一括依頼済み。ここでは状態を確認するだけ。
      const deadline = Date.now() + 75000;
      for (;;) {
        await page.waitForTimeout(800);
        const updated = wait('F文書印刷/処理一覧');
        await btn('再検索').click();
        const row = (await (await updated).json()).data.items.find(x => x.文書ID === docID && !x.原本行);
        if (row?.状態 === 'スプーラー受付済み') {
          assert.equal(row.プリンター, 'Microsoft Print to PDF');
          break;
        }
        assert.ok(Date.now() < deadline && ['待機','処理中'].includes(row?.状態), JSON.stringify(row));
      }
      if (!reprint) {
        await btn('印刷済みを記録').click();
        await btn('OK').click();
        await page.getByText('印刷済みを記録しました。').waitFor();
      }
      console.log(reprint ? '訂正版 再印刷' : '発行と印刷の一括依頼', 'Microsoft Print to PDF OK');
    }
    const first = (await (await issued).json()).data.文書ID;
    await printDoc(first);
    await page.goto(edit);
    await page.locator('.tax-gross').getByText('223', {exact:true}).waitFor();
    await btn('再印刷').waitFor();
    await page.waitForLoadState('networkidle');
    const qty = page.locator('tbody tr:has(option[value="P12"]:checked) input[inputmode=numeric]:not([aria-label])');
    assert.equal(await qty.inputValue(), '2');
    await qty.click();
    await qty.fill('4');
    assert.equal(await qty.inputValue(), '4');
    await qty.press('Tab');
    await page.locator('.tax-gross').getByText('338', {exact:true}).waitFor();
    const next = wait('F文書発行/売上登録');
    await btn('更新/印刷').click();
    const second = (await (await next).json()).data.文書ID;
    assert.notEqual(first, second);
    await page.waitForURL(url => decodeURI(url.pathname) === '/Tトラン/T商品売上/一覧');
    await printDoc(second);
    await printDoc(second, true);
    const pdf = wait('F文書内容/ファイル');
    const [popup] = await Promise.all([page.waitForEvent('popup'), btn('ブラウザー印刷').click()]);
    assert.equal((await pdf).request().postDataJSON().文書ID, second);
    await writeFile(process.argv[3], await (await pdf).body());
    await saveFromBrowser(popup);
  } else {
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
    await item.click();
    const [file] = await Promise.all([page.waitForEvent('download'), btn('ダウンロード').click()]);
    await file.saveAs(process.argv[3]);
    assert.equal(await page.getByLabel('タイトル',{exact:true}).inputValue(),title);
    assert.equal(await page.getByLabel('金額（円）').inputValue(),'223');
    if (writer) {
      await btn('印刷').click();
      await btn('印刷設定').click();
      const [popup] = await Promise.all([page.waitForEvent('popup'), btn('ブラウザーで印刷').click()]);
      await saveFromBrowser(popup);
      await btn('印刷設定').click();
      await page.getByRole('dialog', { name: '印刷設定' }).getByRole('button', { name: '印刷済みを記録' }).click();
      await btn('OK').click();
      await page.getByText('印刷済みを記録しました。').waitFor();
      await btn('戻る').click();
      await btn('再発行').waitFor();
      await page.reload();
      const stamp = await page.locator('span').filter({hasText:/^印刷済み/}).locator('small').first().innerText();
      assert.match(stamp, /\d+:\d+:\d+/);
      await page.goto(origin + '/F文書');
      await page.getByRole('region', {name:/F文書ファイリング/}).getByRole('link',{name:/F文書内容/}).click();
      await link(title).click();
      await btn('再発行').click();
      await btn('印刷設定').click();
      await page.getByText('印刷済み ' + stamp, {exact:true}).first().waitFor();
      await page.reload();
      await btn('印刷設定').click();
      await page.getByText('印刷済み ' + stamp, {exact:true}).first().waitFor();
      console.log('F-701 Chrome PDF保存・文書内容と印刷一覧の再読込後の日時一致 OK', stamp);
    }
  }
  console.log('F文書内容 発行済みPDFを検索・取得・再表示、別利用者の一覧から除外 OK');
  }
  async function saveFromBrowser(popup) {
    const root = dirname(process.argv[3]);
    const output = join(root, 'print');
    await popup.waitForURL('blob:**');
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
  }
  if (process.argv.includes('--camera')) {
    const { checkCamera } = await import('./filing-camera.mjs');
    await checkCamera(page, reader, origin);
  }
} finally {
  await writer?.close();
  await browser?.close();
  await vite.close();
}
