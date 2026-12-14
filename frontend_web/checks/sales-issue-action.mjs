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
const doc = { 文書ID: key, タイトル: '売上伝票 S001', 採番ID: 'T商品売上', 伝票番号: 'S001', 伝票キー: 'T商品売上：S001', 有効: true, 用紙サイズ: 'B5', ファイル名: '売上.pdf' };
const otherDoc = { 文書ID: 'c'.repeat(32), タイトル: '別の伝票 S002', 有効: true, ファイル名: '売上2.pdf' };
const versionRow = (文書ID, タイトル, day, 有効 = true) => ({
  文書ID, タイトル, 有効, ID: 'pdf:' + 文書ID, 受付日時: `2026-12-${day}T00:00:00+00:00`, 状態: '印刷未依頼', 原本行: true,
});
const latestRow = versionRow(key, doc.タイトル, 14);
const previousRows = [versionRow('1'.repeat(32), '売上伝票 S001 旧版2', 13, false),
  versionRow('2'.repeat(32), '売上伝票 S001 旧版1', 12, false)];
const CDP = process.env.AIDIY_TEST_CDP;
const browser = CDP ? await chromium.connectOverCDP(CDP)
  : await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
let stored = false, hasPDF = false, issueFails = false, saveFails = false;
const writes = [], printQueries = [];
let candidateCalls = 0, printRegistration;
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
      assert.deepEqual(Object.keys(body), ['売上伝票ID', '依頼ID', '印刷依頼']);
      assert.equal(body.印刷依頼, true);
      assert.match(body.依頼ID, /^[0-9a-f]{32}$/);
      if (issueFails) return route.fulfill({ status: 503, json: { detail: '模擬発行停止' } });
      data = { 状態: '待機', 文書ID: key };
    }
    if (path === '/core/F文書印刷/売上原本') data = { 文書ID: hasPDF && body.売上伝票ID === 'S001' ? key : null };
    if (path === '/core/F文書印刷/PDF候補') { candidateCalls++; data = [doc, otherDoc]; }
    if (path === '/core/F文書印刷/プリンター') data = ['検証プリンター'];
    if (path === '/core/F文書印刷/登録') printRegistration = body;
    if (path === '/core/F文書内容/ファイル') {
      assert.equal(body.文書ID, key);
      return route.fulfill({ contentType: 'application/pdf', body: '%PDF-1.7\nfixture\n%%EOF\n' });
    }
    if (path === '/core/F文書内容/取得') {
      assert.equal(body.文書ID, key);
      data = doc;
    }
    if (path === '/core/F文書印刷/処理一覧') {
      printQueries.push(body);
      // 本番の処理一覧は受付後に原本行を印刷依頼行へ置き換える。
      const active = printRegistration
        ? { ...latestRow, ID: printRegistration.依頼ID, 原本行: false, 状態: '待機',
          プリンター: printRegistration.確認先, 部数: printRegistration.部数 }
        : latestRow;
      const items = body.文書ID === key ? [active, ...(body.無効も表示 ? previousRows : [])] : [];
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
  assert.equal(await btn('登録/印刷').isDisabled(), true);
  assert.equal(await btn('再印刷').count(), 0);
  await page.locator('#form-date').fill('2026-12-14');
  await page.locator('select.select-cell').selectOption('P1');
  await page.locator('tbody input[inputmode=numeric]:not([aria-label])').first().fill('2');
  await click(btn('登録/印刷'));
  await waitPath(list);
  assert.deepEqual(writes, [['登録','S001'], ['発行','S001']]);
  console.log('OK: 登録/印刷は保存→採番された伝票のA4 PDF発行・印刷依頼');

  await open('売上伝票ID=S001');
  const remarks = page.locator('textarea').first();
  await page.waitForFunction(() => document.querySelector('textarea')?.value === '保存済み');
  assert.equal(await btn('更新/印刷').isDisabled(), true);
  assert.equal(await btn('再印刷').count(), 0);
  await remarks.fill('試験更新');
  saveFails = true;
  await click(btn('更新/印刷'));
  await page.getByText('模擬保存失敗').waitFor();
  assert.deepEqual(writes.slice(2), [['変更','S001']]);
  saveFails = false;
  issueFails = true;
  await click(btn('更新/印刷'));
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
  assert.equal(await btn('更新/印刷').isDisabled(), true);
  const before = writes.length;
  await click(btn('再印刷'));
  await waitPath(printing);
  assert.equal(new URL(page.url()).searchParams.get('対象文書ID'), key);
  await page.getByRole('cell', { name: doc.タイトル }).waitFor();
  for (const field of ['採番ID', '伝票番号']) {
    assert.equal(new URL(page.url()).searchParams.get(field), doc[field]);
    assert.equal(printQueries.at(-1)[field], doc[field]);
  }
  const voucher = page.getByLabel('伝票キー', {exact:true});
  assert.equal(await voucher.inputValue(), doc.伝票キー);
  assert.equal(await voucher.isEditable(), false);
  assert.equal(await page.getByLabel('原本PDF', { exact: true }).count(), 0);
  const current = page.getByRole('row').filter({ has: page.getByRole('cell', { name: doc.タイトル, exact: true }) });
  assert.deepEqual(await current.getByRole('button').allTextContents(), ['印刷依頼', 'ブラウザー印刷']);
  assert.equal(await current.getByRole('button', { name: '印刷依頼', exact: true }).isDisabled(), true);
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
    assert.equal(await mark.getAttribute('aria-checked'), String(record.有効));
    if (!record.有効) assert.equal(await row.getByRole('button', { name: /印刷|原本を選択/ }).count(), 0);
  }
  assert.equal(await voucher.inputValue(), doc.伝票キー);
  assert.equal(printQueries.at(-1).文書ID, key);
  assert.equal(printQueries.at(-1).無効も表示, true);
  await includeOld.uncheck();
  await page.getByRole('cell', { name: previousRows[0].タイトル, exact: true }).waitFor({ state: 'detached' });
  console.log('OK: 無効も表示で同一売上の3版と有効チェックを表示し、旧版は印刷させない');
  await page.getByLabel('プリンター', { exact: true }).selectOption('検証プリンター');
  const job = current.getByRole('button', { name: '印刷依頼', exact: true });
  await job.click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText(/印刷依頼を登録しました/).waitFor();
  const { 依頼ID, ...payload } = printRegistration;
  assert.match(依頼ID, /^[0-9a-f]{32}$/);
  assert.deepEqual(payload, { 文書ID: key, プリンター: '検証プリンター', 確認先: '検証プリンター', 部数: 1, 用紙サイズ: 'B5' });
  await current.getByRole('cell', { name: '待機', exact: true }).waitFor();
  assert.equal(await job.isDisabled(), true, '受付済みの印刷依頼を重複登録しない');
  assert.equal(await current.getByRole('button', { name: 'ブラウザー印刷', exact: true }).isEnabled(), true,
    '印刷依頼行に切り替わったあとも、最新版のブラウザー印刷を残す');
  const file = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書内容/ファイル');
  await current.getByRole('button', { name: 'ブラウザー印刷', exact: true }).click();
  assert.deepEqual((await file).postDataJSON(), { 文書ID: key });
  console.log('OK: キー欄には操作なし、最新版行から印刷依頼・ブラウザー印刷');
  await click(btn('戻る'));
  await waitPath(edit);
  assert.equal(new URL(page.url()).searchParams.get('売上伝票ID'), 'S001');
  console.log('OK: 再印刷は対象原本だけの印刷画面を開き、伝票へ戻れる');
  await page.goto(origin + printing, { waitUntil: 'domcontentloaded' });
  await btn('印刷設定').click();
  const pdfSelect = page.getByLabel("原本PDF", { exact: true });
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
