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
const user = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
let created, updated, putCount = 0;
try {
  const page = await browser.newPage();
  await page.addInitScript(value => {
    localStorage.setItem('token', 'synthetic-check');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'synthetic-check' };
    if (path === '/apps/M取引先分類/一覧') data = [{ 取引先分類ID: '1', 取引先分類名: '標準', 有効: true }];
    if (path === '/apps/M取引先/登録') { created = route.request().postDataJSON(); data = created; }
    if (path === '/apps/M取引先/取得') data = created;
    if (path === '/apps/M取引先/変更') { ++putCount; updated = route.request().postDataJSON(); data = updated; }
    return route.fulfill({ json: { status: 'OK', message: '保存しました。', data } });
  });
  const edit = origin + '/Mマスタ/M取引先/編集';
  await page.goto(edit);
  const number = page.getByLabel('インボイス登録番号', { exact: true });
  await number.waitFor();
  assert.equal(await number.getAttribute('required'), null);
  assert.equal(await number.evaluate(el => {
    const row = el.closest('.detail-row');
    return row.previousElementSibling.querySelector('.detail-label').textContent.includes('取引先分類')
      && row.nextElementSibling.querySelector('.detail-label').textContent.includes('非課税取引先');
  }), true);
  await page.locator('#form-partner-id').fill('INV1');
  await page.locator('#form-partner-name').fill('試験取引先');
  await page.locator('#form-partner-category-id').selectOption('1');
  const register = page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === '/apps/M取引先/登録');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await register;
  assert.equal(created.インボイス登録番号, null);

  await page.goto(edit + '?取引先ID=INV1');
  await page.getByRole('button', { name: '更新', exact: true }).waitFor();
  // 更新ボタンは詳細取得より先に表示される。登録内容の反映後に入力する。
  await page.waitForFunction(() => document.querySelector('#form-partner-name')?.value === '試験取引先');
  await number.fill('T123');
  await page.getByText('Tと半角数字13桁で入力してください。', { exact: true }).waitFor();
  await page.getByRole('button', { name: '更新', exact: true }).click();
  assert.equal(putCount, 0);
  await number.fill('T1234567890123');
  const changed = page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === '/apps/M取引先/変更');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await changed;
  assert.equal(updated.インボイス登録番号, 'T1234567890123');
  assert.equal(updated.非課税取引先チェック_売上時, false);
  assert.equal(updated.非課税取引先チェック_仕入時, false);
  console.log('M取引先: 表示順、任意入力と書式、税チェックの独立 OK');
} finally {
  await browser.close();
}
