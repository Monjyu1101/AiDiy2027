// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const edit = '/Tトラン/T商品売上/編集', list = '/Tトラン/T商品売上/一覧';
const printing = '/Fファイリング/F文書印刷/一覧', key = 'b'.repeat(32);
const user = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
const tax = { 明細: [], 伝票税抜金額: '200', 伝票税額合計: '0', 伝票税込金額: '200' };
const sale = { 売上伝票ID: 'S001', 売上日: '2026-12-14', 売上備考: '保存済み', 有効: true, 税額: tax,
  明細一覧: [{ 明細SEQ: 1, 商品ID: 'P1', 売上数量: 2, 単価: '100.00', 税率区分ID: 1 }] };
const doc = { 文書ID: key, タイトル: '売上伝票 S001', 有効: true, ファイル名: '売上.pdf' };
const otherDoc = { 文書ID: 'c'.repeat(32), タイトル: '別の伝票 S002', 有効: true, ファイル名: '売上2.pdf' };
const versionRow = (文書ID, タイトル, day, 無効 = false) => ({
  文書ID, タイトル, 無効, ID: 'pdf:' + 文書ID, 受付日時: `2026-12-${day}T00:00:00+00:00`, 状態: '印刷未依頼', 原本行: true,
});
const latestRow = versionRow(key, doc.タイトル, 14);
const previousRows = [versionRow('1'.repeat(32), '売上伝票 S001 旧版2', 13, true),
  versionRow('2'.repeat(32), '売上伝票 S001 旧版1', 12, true)];
const CDP = process.env.AIDIY_TEST_CDP;
const browser = CDP ? await chromium.connectOverCDP(CDP)
  : await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
let stored = false, hasPDF = false, issueFails = false, saveFails = false;
const writes = [], printQueries = [];
let candidateCalls = 0;
try {
  const page = CDP ? browser.contexts()[0].pages().find(tab => tab.url() === 'about:blank') : await browser.newPage();
  assert.ok(page);
  page.setDefaultTimeout(10000);
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'synthetic-check');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  await page.route(url => url.origin === origin && /^\/(?:core|apps)\//.test(url.pathname), route => {
    const url = new URL(route.request().url());
    const path = decodeURI(url.pathname), body = route.request().postDataJSON();
    let status = 'OK', message = '', data = { items: [], total: 0, ページ: 1, limit: 30 };
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'synthetic-check' };
    if (path.endsWith('/税額計算')) data = tax;
    if (path === '/apps/M商品/一覧') data = [{ 商品ID: 'P1', 商品名: '試験商品', 売上単価: '100.00', 税率区分ID: 1, 有効: true }];
    if (path === '/apps/T商品売上/取得') data = sale;
    if (path === '/apps/T商品売上/登録' || path === '/apps/T商品売上/変更') {
      const isNew = path.endsWith('/登録');
      writes.push([isNew ? '登録' : '変更', isNew ? sale.売上伝票ID : url.searchParams.get('売上伝票ID')]);
      if (!saveFails) { stored = true; data = sale; }
      else { status = 'NG'; message = '模擬保存失敗'; }
    }
    if (path === '/core/F文書発行/売上登録') {
      assert.ok(stored, '売上の保存成功後にだけ発行を頼む');
      writes.push(['発行', body.売上伝票ID]);
      assert.deepEqual(Object.keys(body), ['売上伝票ID', '依頼ID']);
      assert.match(body.依頼ID, /^[0-9a-f]{32}$/);
      if (issueFails) return route.fulfill({ status: 503, json: { detail: '模擬発行停止' } });
      data = { 状態: '待機', 文書ID: key };
    }
    if (path === '/core/F文書印刷/売上原本') data = { 文書ID: hasPDF && body.売上伝票ID === 'S001' ? key : null };
    if (path === '/core/F文書印刷/PDF候補') { candidateCalls++; data = [doc, otherDoc]; }
    if (path === '/core/F文書印刷/プリンター') data = [];
    if (path === '/core/F文書内容/取得') {
      assert.equal(body.文書ID, key);
      data = doc;
    }
    if (path === '/core/F文書印刷/処理一覧') {
      printQueries.push(body);
      const items = body.文書ID === key ? [latestRow, ...(body.無効も表示 ? previousRows : [])] : [];
      data = { ...data, items, total: items.length, total_all: items.length,
        スレッド: '停止中', 更新情報: { 件数: 3, 最終更新日時: '2026-12-14T00:00:00Z' } };
    }
    return route.fulfill({ json: { status, message, data } });
  });
  const open = query => page.goto(origin + edit + '?' + query, { waitUntil: 'domcontentloaded' });
  const waitPath = path => page.waitForURL(url => decodeURI(url.pathname) === path);
  const btn = name => page.getByRole('button', { name, exact: true });
  const click = item => item.evaluate(button => button.click());

  await open('モード=新規');
  await page.getByRole('heading', { name: /T商品売上.*新規登録/ }).waitFor();
  assert.equal(await btn('PDF文書発行').count(), 0);
  assert.equal(await page.getByRole('link', { name: 'F文書発行へ' }).count(), 0);
  assert.equal(await btn('登録/発行').isDisabled(), true);
  assert.equal(await btn('再印刷').count(), 0);
  await page.locator('#form-date').fill('2026-12-14');
  await page.locator('select.select-cell').selectOption('P1');
  await page.locator('tbody input[inputmode=numeric]:not([aria-label])').first().fill('2');
  await click(btn('登録/発行'));
  await waitPath(list);
  assert.deepEqual(writes, [['登録','S001'], ['発行','S001']]);
  console.log('OK: 登録/発行は保存→採番された伝票のA4 PDF依頼');

  await open('売上伝票ID=S001');
  const remarks = page.locator('textarea').first();
  await page.waitForFunction(() => document.querySelector('textarea')?.value === '保存済み');
  assert.equal(await btn('更新/発行').isDisabled(), true);
  assert.equal(await btn('再印刷').count(), 0);
  await remarks.fill('試験更新');
  saveFails = true;
  await click(btn('更新/発行'));
  await page.getByText('模擬保存失敗').waitFor();
  assert.deepEqual(writes.slice(2), [['変更','S001']]);
  saveFails = false;
  issueFails = true;
  await click(btn('更新/発行'));
  await waitPath(list);
  assert.deepEqual(writes.slice(2), [['変更','S001'], ['変更','S001'], ['発行','S001']]);
  await page.getByText(/商品売上を更新しました。.*模擬発行停止/).waitFor();
  console.log('OK: 保存失敗では発行しない。発行のみ失敗時は保存成功を通知');

  hasPDF = true;
  await open('売上伝票ID=S001');
  await btn('再印刷').waitFor();
  const backBox = await btn('一覧に戻る').boundingBox();
  const reprintBox = await btn('再印刷').boundingBox();
  assert.ok(backBox && reprintBox && backBox.y === reprintBox.y
    && backBox.x + backBox.width <= reprintBox.x, '再印刷は左上の「一覧に戻る」の右');
  assert.equal(await page.locator('.form-buttons').getByRole('button', { name: '再印刷', exact: true }).count(), 0);
  assert.equal(await btn('更新/発行').isDisabled(), true);
  const before = writes.length;
  await click(btn('再印刷'));
  await waitPath(printing);
  assert.equal(new URL(page.url()).searchParams.get('対象文書ID'), key);
  await page.getByRole('cell', { name: doc.タイトル }).waitFor();
  await page.waitForFunction(id => document.querySelector('select[aria-label=原本PDF]')?.value === id, key);
  const pdfSelect = page.getByLabel('原本PDF', { exact: true });
  assert.equal(await pdfSelect.isDisabled(), true);
  assert.equal(await pdfSelect.locator('option').filter({ hasText: otherDoc.タイトル }).count(), 0);
  assert.equal(candidateCalls, 0, '対象ありでは全候補を取得しない');
  assert.equal(printQueries.at(-1).文書ID, key);
  assert.equal(writes.length, before, '再印刷は画面遷移のみ');
  assert.equal(await page.getByRole('cell', { name: previousRows[0].タイトル, exact: true }).count(), 0);
  const includeOld = page.getByRole('checkbox', { name: '無効も表示', exact: true });
  await includeOld.check();
  await page.getByRole('columnheader', { name: '有効', exact: true }).waitFor();
  for (const record of [latestRow, ...previousRows]) {
    const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: record.タイトル, exact: true }) });
    const mark = row.getByRole('checkbox', { name: '有効状態', exact: true });
    await mark.waitFor();
    assert.equal(await mark.getAttribute('aria-checked'), String(!record.無効));
    if (record.無効) assert.equal(await row.getByRole('button', { name: /印刷|原本を選択/ }).count(), 0);
  }
  assert.equal(await pdfSelect.inputValue(), key, '旧版の表示のみ。印刷原本は最新版のまま');
  assert.equal(printQueries.at(-1).文書ID, key);
  assert.equal(printQueries.at(-1).無効も表示, true);
  await includeOld.uncheck();
  await page.getByRole('cell', { name: previousRows[0].タイトル, exact: true }).waitFor({ state: 'detached' });
  console.log('OK: 無効も表示で同一売上の3版と有効チェックを表示し、旧版は印刷させない');
  await click(btn('戻る'));
  await waitPath(edit);
  assert.equal(new URL(page.url()).searchParams.get('売上伝票ID'), 'S001');
  console.log('OK: 再印刷は対象原本だけの印刷画面を開き、伝票へ戻れる');
  await page.goto(origin + printing, { waitUntil: 'domcontentloaded' });
  await pdfSelect.selectOption(otherDoc.文書ID);
  assert.equal(await pdfSelect.isEnabled(), true);
  assert.equal(await pdfSelect.inputValue(), otherDoc.文書ID);
  assert.ok(candidateCalls > 0);
  assert.equal(printQueries.at(-1).文書ID, undefined);
  assert.equal(writes.length, before);
  console.log('OK: 通常のF文書印刷では別の原本も選択できる');
} finally {
  await browser.close();
}
