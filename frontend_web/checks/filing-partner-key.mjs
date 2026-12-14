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
  取引先名: 'サンプル得意先', 取引先ID: 'T101', 採番ID: 'T商品売上', 伝票番号: 'HO0000000008',
  伝票キー: 'T商品売上：HO0000000008', 金額: 37950, 備考: '', 有効: true,
  文書ID: '1'.repeat(32), 文書伝票ID: 'FD00010001', 文書束ID: '1'.repeat(32), ファイル名: '原本.pdf', バイト数: 32,
  登録日時: '2026-12-14T00:00:00Z', 更新日時: '2026-12-14T00:00:00Z' };
const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD0sAAAAASUVORK5CYII=', 'base64');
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
    if (path === '/core/F文書内容/ファイル') {
      return route.fulfill({ contentType: 'application/octet-stream',
        body: route.request().postDataJSON().文書ID === manual.文書ID ? photo : '%PDF-1.7\nfixture' });
    }
    if (path === '/core/F文書内容/一覧') {
      const items = [base, manual].filter(Boolean);
      data = { items, total: items.length, limit: 30, ページ: 1, 文書分類候補: classRows };
    }
    if (path === '/core/F文書内容/取込') {
      const file = route.request().postDataJSON();
      assert.equal(file.ファイル名, '先方資料.png');
      assert.deepEqual(Buffer.from(file.ファイル内容, 'base64'), photo);
      data = {取込ID:'a'.repeat(32)};
    }
    if (path === '/core/F文書内容/登録') {
      const { 取込ID, ...body } = route.request().postDataJSON();
      assert.equal(取込ID, 'a'.repeat(32));
      assert.equal('ファイル内容' in body, false);
      assert.equal(body.取引先ID, 'T101');
      assert.equal(body.取引先名, 'サンプル得意先');
      assert.equal('伝票キー' in body, false);
      assert.equal('文書伝票ID' in body, false);
      manual = { ...base, ...body, ファイル名: '先方資料.png', 文書伝票ID: 'FD00010002', 文書ID: '2'.repeat(32), 文書束ID: '2'.repeat(32), 伝票キー: null, 採番ID: null };
      data = manual;
    }
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });
  const entry = origin + '/Fファイリング/F文書内容/編集';
  await page.goto(entry);
  const select = page.getByRole('combobox', { name: '取引先ID', exact: true });
  const partner = page.getByRole('textbox', { name: '取引先名', exact: true });
  const date = page.getByLabel('文書日付', { exact: true });
  const amount = page.getByLabel('金額（円）', { exact: true });
  await partner.fill('手入力の取引先');
  assert.equal(await partner.inputValue(), '手入力の取引先');
  assert.equal(await date.isEditable(), true);
  await select.selectOption('T101');
  assert.equal(await partner.isEditable(), false);
  assert.equal(await partner.inputValue(), 'サンプル得意先');
  await select.selectOption('');
  assert.equal(await partner.isEditable(), true);
  assert.equal(await partner.inputValue(), '');
  await select.selectOption('T101');
  assert.equal(await select.locator('option[value="T999"]').count(), 0);
  assert.equal(await page.getByText('伝票キー', { exact: true }).count(), 0);
  await page.getByLabel('伝票番号').fill('EXT-10');
  assert.equal(await page.getByLabel('文書伝票ID', { exact: true }).count(), 0);
  await page.getByLabel('登録ファイル').setInputFiles({ name: '先方資料.png', mimeType: 'image/png', buffer: photo });
  const registered = page.waitForResponse(resp => decodeURI(new URL(resp.url()).pathname) === '/core/F文書内容/登録');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  assert.equal((await registered).status(), 200);
  assert.equal(manual.伝票番号, 'EXT-10');
  await page.goto(origin + '/Fファイリング/F文書内容/一覧');
  await page.getByRole('link', { name: base.タイトル, exact: true }).waitFor();
  await page.getByText('EXT-10', { exact: true }).waitFor();
  for (const label of ['文書伝票ID', '取引先ID', '取引先名']) await page.getByRole('columnheader', { name: label, exact: true }).waitFor();
  for (const item of [base, manual]) await page.getByText(item.文書伝票ID, { exact: true }).waitFor();
  assert.equal(await page.getByRole('columnheader', { name: '伝票キー', exact: true }).count(), 0);
  assert.equal(await page.getByText(base.伝票キー, { exact: true }).count(), 0);
  assert.equal(await page.getByText(base.伝票番号, { exact: true }).count(), 0);
  await page.getByRole('link', { name: manual.文書伝票ID, exact: true }).click();
  await page.getByLabel('伝票番号').waitFor();
  const number = page.getByLabel('文書伝票ID', { exact: true });
  assert.equal(await number.inputValue(), manual.文書伝票ID);
  assert.equal(await number.isEditable(), false);
  const image = page.getByAltText('取り込んだ原本のプレビュー');
  await image.waitFor();
  assert.equal(await image.evaluate(el => el.naturalWidth), 1);
  assert.equal(await select.inputValue(), 'T101');
  assert.equal(await select.isEnabled(), true);
  assert.equal(await amount.isEditable(), true);
  assert.equal(await date.isEditable(), true);
  assert.equal(await partner.isEditable(), false);
  await page.goto(entry + '?文書ID=' + base.文書ID);
  await page.getByText('採番ID：T商品売上', { exact: true }).waitFor();
  await page.getByText('伝票番号：HO0000000008', { exact: true }).waitFor();
  assert.equal(await date.isEditable(), false);
  assert.equal(await amount.isEditable(), false);
  await amount.focus();
  assert.equal(await amount.inputValue(), '37,950');
  assert.equal(await select.isDisabled(), true);
  assert.equal(await partner.isEditable(), false);
  assert.equal(await partner.inputValue(), base.取引先名);
  base.取引先ID = null;
  await page.reload();
  await page.getByText('採番ID：T商品売上', { exact: true }).waitFor();
  assert.equal(await select.inputValue(), '');
  assert.equal(await partner.isEditable(), false);
  assert.equal(await page.getByLabel('伝票番号').count(), 0);
  console.log('F文書内容: マスター選択・手動登録・再読込・自社発行専用の伝票キー OK');
} finally {
  await browser.close();
}
