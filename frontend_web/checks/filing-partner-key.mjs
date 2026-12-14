// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const user = { 利用者ID: 'owner', 利用者名: 'テスト利用者', 権限ID: '1' };
const classRows = [{ 文書分類ID: '開発資料', 文書分類名: '開発資料', 有効: true }];
const base = { 文書日付: '2026-12-22', 文書分類ID: '開発資料', 文書分類名: '開発資料', タイトル: '自社発行文書',
  取引先: 'サンプル得意先', 取引先ID: 'T101', 採番ID: 'T商品売上', 伝票番号: 'HO0000000008',
  伝票キー: 'T商品売上：HO0000000008', 金額: 37950, 備考: '', 有効: true,
  文書ID: '1'.repeat(32), 文書束ID: '1'.repeat(32), ファイル名: '原本.pdf', バイト数: 32,
  登録日時: '2026-12-14T00:00:00Z', 更新日時: '2026-12-14T00:00:00Z' };
let manual;
try {
  const page = await browser.newPage();
  await page.addInitScript(value => {
    localStorage.setItem('token', 'fixture');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path === '/apps/M取引先/一覧') data = { items: [
      { 取引先ID: 'T101', 取引先名: 'サンプル得意先', 有効: true },
      { 取引先ID: 'T999', 取引先名: '無効の取引先', 有効: false },
    ] };
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'fixture' };
    if (path === '/core/F文書分類/一覧') data = classRows;
    if (path === '/core/F文書内容/取得') data = route.request().postDataJSON().文書ID === base.文書ID ? base : manual;
    if (path === '/core/F文書内容/一覧') {
      const items = [base, manual].filter(Boolean);
      data = { items, total: items.length, limit: 30, ページ: 1, 文書分類候補: classRows };
    }
    if (path === '/core/F文書内容/登録') {
      const { ファイル内容, ...body } = route.request().postDataJSON();
      assert.equal(body.取引先ID, 'T101');
      assert.equal(body.取引先, 'サンプル得意先');
      assert.equal('伝票キー' in body, false);
      manual = { ...base, ...body, 文書ID: '2'.repeat(32), 文書束ID: '2'.repeat(32), 伝票キー: null, 採番ID: null };
      data = manual;
    }
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });
  const entry = origin + '/Fファイリング/F文書内容/編集';
  await page.goto(entry);
  const select = page.getByRole('combobox', { name: '取引先', exact: true });
  await select.selectOption('T101');
  assert.equal(await select.locator('option[value="T999"]').count(), 0);
  assert.equal(await page.getByText('伝票キー', { exact: true }).count(), 0);
  await page.getByLabel('先方伝票番号').fill('EXT-10');
  await page.getByLabel('登録ファイル').setInputFiles({ name: '先方資料.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nfixture') });
  const registered = page.waitForResponse(resp => decodeURI(new URL(resp.url()).pathname) === '/core/F文書内容/登録');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  assert.equal((await registered).status(), 200);
  assert.equal(manual.伝票番号, 'EXT-10');
  await page.goto(origin + '/Fファイリング/F文書内容/一覧');
  await page.getByText(base.伝票キー, { exact: true }).waitFor();
  await page.goto(entry + '?文書ID=' + manual.文書ID);
  await page.getByLabel('先方伝票番号').waitFor();
  assert.equal(await select.inputValue(), 'T101');
  await page.goto(entry + '?文書ID=' + base.文書ID);
  await page.getByText('採番ID：T商品売上', { exact: true }).waitFor();
  await page.getByText('伝票番号：HO0000000008', { exact: true }).waitFor();
  assert.equal(await page.getByLabel('先方伝票番号').count(), 0);
  console.log('F文書内容: マスター選択・手動登録・再読込・自社発行専用の伝票キー OK');
} finally {
  await browser.close();
}
