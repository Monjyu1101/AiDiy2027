// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = createRequire(import.meta.url)(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const categories = [{ 税率区分ID: 1, 税率区分名: '標準' }, { 税率区分ID: 2, 税率区分名: '軽減' },
  { 税率区分ID: 9, 税率区分名: '非課税' }].map(item => ({ ...item, 有効: true }));
const rates = [];
const changes = [];

async function screen(role, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const user = { 利用者ID: 'training', 利用者名: '試験用', 権限ID: role };
  await page.addInitScript(value => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    const ok = data => route.fulfill({ json: { status: 'OK', message: '', data } });
    if (path.endsWith('/現在利用者')) return ok(user);
    if (path.endsWith('/トークン更新')) return ok({ access_token: 'training-only' });
    const match = path.match(/^\/apps\/(M税率区分|M税率設定)\/(一覧|取得|登録|変更|削除)$/);
    if (!match) return ok({});
    const [, master, op] = match;
    const body = route.request().postDataJSON();
    const [rows, key] = master === 'M税率区分' ? [categories, '税率区分ID'] : [rates, '税率適用日付'];
    if (op === '一覧') {
      const items = rows.filter(item => body.無効も表示 || item.有効);
      return ok({ items, total: items.length, limit: null });
    }
    const row = rows.find(item => item[key] === body[key]);
    if (op === '取得') return ok(row);
    changes.push([master, op]);
    if (op === '登録' && row) return route.fulfill({ json: { status: 'NG', message: '適用日が重複しています。' } });
    if (op === '登録') rows.push(body);
    else Object.assign(row, op === '削除' ? { 有効: false } : body);
    return ok({});
  });
  return page;
}

try {
  const page = await screen('1', 1440);
  const button = name => page.getByRole('button', { name, exact: true });
  const form = page.locator('form.detail-form');
  const link = name => page.getByRole('link', { name, exact: true });
  const list = master => origin + '/Mマスタ/' + master + '/一覧';
  await page.goto(list('M税率区分'));
  await link('標準').waitFor();
  await button('新規').click();
  await form.getByLabel(/税率区分ID/).fill('12');
  await form.getByLabel(/税率区分名/).fill('追加区分');
  await button('登録').click();
  await link('追加区分').click();
  await form.getByLabel('税率区分備考').fill('試験');
  await button('更新').click();
  await page.getByText('試験', { exact: true }).waitFor();
  await link('追加区分').click();
  await button('削除').click();
  await button('OK').click();
  await link('標準').waitFor();
  assert.equal(await link('追加区分').count(), 0);
  await page.getByLabel('無効も表示').check();
  await link('追加区分').click();
  await button('その他').click();
  await page.locator('.valid-checkbox-label').click();
  await button('更新').click();
  await link('追加区分').waitFor();
  assert.equal(categories.at(-1).有効, true);
  assert.equal(categories.at(-1).税率区分備考, '試験');

  await page.goto(list('M税率設定'));
  const date = '2026/12/10';
  async function register() {
    await button('新規').click();
    await form.getByLabel(/税率適用日付/).fill(date);
    const exempt = form.getByLabel(/9 : 非課税/);
    assert.equal(await exempt.isEditable(), false);
    assert.equal(await exempt.inputValue(), '0');
    await form.getByLabel(/1 : 標準/).fill('0.10');
    await form.getByLabel(/2 : 軽減/).fill('0.08');
    await form.getByLabel(/12 : 追加区分/).fill('0.12');
    await button('登録').click();
  }
  await register();
  await link(date).waitFor();
  assert.equal(rates[0].税率適用日付, '2026-12-10');
  assert.deepEqual(rates[0].明細.map(item => item.税率), ['0.10', '0.08', '0', '0.12']);
  const filter = page.getByLabel('税率適用日付で絞り込む');
  await filter.fill('2026');
  await link(date).click();
  await form.getByLabel(/12 : 追加区分/).fill('0.15');
  await button('更新').click();
  await link(date).waitFor();
  assert.equal(await filter.inputValue(), '2026');
  assert.equal(rates[0].明細.at(-1).税率, '0.15');
  await register();
  await page.getByText('適用日が重複しています。').waitFor();
  assert.equal(rates.length, 1);
  const before = changes.length;
  const reader = await screen('2', 390);
  for (const [master, name] of [['M税率区分', '追加区分'], ['M税率設定', date]]) {
    await reader.goto(list(master));
    await reader.getByRole('link', { name, exact: true }).click();
    await reader.locator('fieldset[disabled]').waitFor();
    assert.equal(await reader.getByRole('button', { name: /^(登録|更新|削除)$/ }).count(), 0);
  }
  assert.equal(changes.length, before);
  console.log('税率区分の登録・変更・無効化と復帰、適用日別税率・重複拒否・条件復元・一般利用者の参照 OK');
} finally {
  await browser.close();
}
