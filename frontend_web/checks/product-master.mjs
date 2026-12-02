// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const user = { 利用者ID: 'guide', 利用者名: '試験利用者', 権限ID: '1' };
const category = { 商品分類ID: 'TEST', 商品分類名: '試験分類', 有効: true };
const list = '/Mマスタ/M商品/一覧';
const edit = '/Mマスタ/M商品/編集';

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  let saved;
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'training-only' };
    if (path.endsWith('/M商品分類/一覧')) data = { items: [category] };
    if (path.endsWith('/M商品/登録') || path.endsWith('/M商品/変更')) {
      saved = { ...route.request().postDataJSON(), 商品分類名: category.商品分類名 };
      data = saved;
    }
    if (path.endsWith('/M商品/取得')) data = saved;
    if (path.endsWith('/V商品/一覧')) data = { items: saved ? [saved] : [], total: Number(Boolean(saved)) };
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  const field = key => page.locator('[id="form-product-' + key + '"]');
  const price = field('売上単価');
  const pack = field('入数');
  const unit = field('入数単位');
  const pricingTab = page.getByRole('button', { name: '単価等', exact: true });
  const contentTab = page.getByRole('button', { name: '内容', exact: true });
  await page.goto(origin + list);
  await page.getByRole('button', { name: '新規', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === edit);
  await field('id').fill('NEW');
  await field('name').fill('試験商品');
  await field('unit').fill('個');
  const select = field('category-id');
  await select.locator('option[value="TEST"]').waitFor({ state: 'attached' });
  await select.selectOption('TEST');
  assert.equal(await price.count(), 0);
  await pricingTab.click();
  assert.equal(await field('name').count(), 0);
  assert.equal(await pack.inputValue(), '1');
  assert.equal(await field('換算分子').inputValue(), '1');
  assert.equal(await field('換算分母').inputValue(), '1');
  assert.equal(await unit.getAttribute('placeholder'), '個');
  const numerator = await field('換算分子').boundingBox();
  const denominator = await field('換算分母').boundingBox();
  assert.ok(numerator && denominator && Math.abs(numerator.y - denominator.y) < 1 && numerator.x < denominator.x);
  await field('換算分母').fill('0');
  await contentTab.click();
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.getByText('換算分母は1以上の整数を入力してください。', { exact: true }).waitFor();
  assert.equal(await field('換算分母').evaluate(el => el === document.activeElement), true);
  assert.equal(saved, undefined);
  await field('換算分母').fill('1');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === list);
  await page.getByRole('link', { name: 'NEW', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === edit);
  await page.waitForFunction(() => document.getElementById('form-product-id')?.value === 'NEW');
  await pricingTab.click();
  await page.waitForFunction(() => document.getElementById('form-product-入数単位')?.value === '個');
  assert.deepEqual([saved.売上単価, saved.入数, saved.入数単位, saved.入数単価, saved.仕入単価], ['0.00', 1, '個', '0.00', '0.00']);
  assert.deepEqual([saved.換算単位, saved.換算分子, saved.換算分母], ['個', 1, 1]);
  await price.fill('１２３４５６．２５');
  await pack.fill('12');
  assert.equal(await price.inputValue(), '123,456.25');
  await unit.fill('箱');
  await field('入数単価').fill('1,200,000.60');
  await field('仕入単価').fill('70000.03');
  await field('換算単位').fill('袋');
  await field('換算分子').fill('1');
  await field('換算分母').fill('20');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === list);
  for (const label of ['入数', '入数単価']) await page.locator('thead').getByText(label, { exact: true }).waitFor();
  for (const value of ['123,456.25円', '1,200,000.60円', '70,000.03円', '箱']) {
    await page.getByRole('cell', { name: value, exact: true }).waitFor();
  }
  assert.deepEqual([saved.売上単価, saved.入数, saved.入数単位, saved.入数単価, saved.仕入単価],
    ['123456.25', 12, '箱', '1200000.60', '70000.03']);
  assert.deepEqual([saved.換算単位, saved.換算分子, saved.換算分母], ['袋', 1, 20]);
  console.log('M商品マスタ: 単価等タブ・換算の1行表示・入力チェック・登録編集・一覧 OK');
} finally {
  await browser.close();
}
