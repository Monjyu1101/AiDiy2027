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
const taxCategories = [
  { 税率区分ID: 1, 税率区分名: '標準(一般)', 有効: true },
  { 税率区分ID: 2, 税率区分名: '軽減(食品等)', 有効: true },
  { 税率区分ID: 12, 税率区分名: '無効区分', 有効: false },
];
const partnerCategory = { 取引先分類ID: '1', 取引先分類名: '試験分類', 有効: true };
const partnerList = '/Mマスタ/M取引先/一覧';
const partnerEdit = '/Mマスタ/M取引先/編集';
const list = '/Mマスタ/M商品/一覧';
const edit = '/Mマスタ/M商品/編集';

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  let saved;
  let savedPartner;
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'training-only' };
    if (path.endsWith('/M商品分類/一覧')) data = { items: [category] };
    if (path.endsWith('/M税率区分/一覧')) data = { items: taxCategories };
    if (path.endsWith('/M取引先分類/一覧')) data = { items: [partnerCategory] };
    if (path.endsWith('/M取引先/登録') || path.endsWith('/M取引先/変更')) {
      savedPartner = { ...route.request().postDataJSON(), 取引先分類名: partnerCategory.取引先分類名 };
      data = savedPartner;
    }
    if (path.endsWith('/M取引先/取得')) data = savedPartner;
    if (path.endsWith('/V取引先/一覧')) data = { items: savedPartner ? [savedPartner] : [], total: Number(Boolean(savedPartner)) };
    if (path.endsWith('/M商品/登録') || path.endsWith('/M商品/変更')) {
      saved = { ...route.request().postDataJSON(), 商品分類名: category.商品分類名 };
      saved.税率区分名 = taxCategories.find(item => item.税率区分ID === saved.税率区分ID)?.税率区分名;
      data = saved;
    }
    if (path.endsWith('/M商品/取得')) data = saved;
    if (path.endsWith('/V商品/一覧')) data = { items: saved ? [saved] : [], total: Number(Boolean(saved)) };
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  const field = key => page.locator('[id="form-product-' + key + '"]');
  const price = field('売上単価');
  const taxCategory = field('tax-category');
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
  assert.equal(await taxCategory.inputValue(), '1');
  assert.equal(await taxCategory.locator('option[value="12"]').count(), 0);
  assert.ok((await taxCategory.boundingBox()).y < (await price.boundingBox()).y);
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
  assert.equal(saved.税率区分ID, 1);
  await taxCategory.selectOption('2');
  await price.fill('１２３４５６．２５');
  await pack.fill('12');
  assert.equal(await price.inputValue(), '123,456.25');
  await price.click();
  assert.deepEqual(await price.evaluate(input => [input.value, input.selectionStart, input.selectionEnd]), ['123456.25', 0, 9]);
  await page.keyboard.insertText('234567.50');
  await price.press('Tab');
  assert.equal(await price.inputValue(), '234,567.50');
  await unit.fill('箱');
  await field('入数単価').fill('1,200,000.60');
  await field('仕入単価').fill('70000.03');
  await field('換算単位').fill('袋');
  await field('換算分子').fill('1');
  await field('換算分母').fill('20');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === list);
  for (const label of ['入数', '入数単価']) await page.locator('thead').getByText(label, { exact: true }).waitFor();
  for (const value of ['234,567.50円', '1,200,000.60円', '70,000.03円', '箱']) {
    await page.getByRole('cell', { name: value, exact: true }).waitFor();
  }
  assert.deepEqual([saved.売上単価, saved.入数, saved.入数単位, saved.入数単価, saved.仕入単価],
    ['234567.50', 12, '箱', '1200000.60', '70000.03']);
  assert.deepEqual([saved.換算単位, saved.換算分子, saved.換算分母], ['袋', 1, 20]);
  assert.equal(saved.税率区分ID, 2);
  await page.getByRole('cell', { name: '2 : 軽減(食品等)', exact: true }).waitFor();
  const headers = await page.locator('thead th').allTextContents();
  const taxIndex = headers.findIndex(label => label.includes('税率区分'));
  assert.ok(taxIndex >= 0 && headers[taxIndex + 1].includes('売上単価'));
  await page.getByRole('link', { name: 'NEW', exact: true }).click();
  await page.getByRole('button', { name: '単価等', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('form-product-tax-category')?.value === '2');

  await page.goto(origin + partnerList);
  await page.getByRole('button', { name: '新規', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === partnerEdit);
  const partnerField = key => page.locator('#form-partner-' + key);
  const exempt = partnerField('tax-exempt-sales');
  const purchasesExempt = partnerField('tax-exempt-purchases');
  await partnerField('id').fill('TEST');
  await partnerField('name').fill('試験取引先');
  await partnerField('category-id').selectOption('1');
  assert.equal(await exempt.isChecked(), false);
  assert.equal(await purchasesExempt.isChecked(), false);
  const taxRow = page.getByRole('group', { name: '非課税取引先', exact: true }).locator('..');
  const salesLabel = exempt.locator('..');
  const purchasesLabel = purchasesExempt.locator('..');
  assert.equal(await taxRow.locator('input[type="checkbox"]').count(), 2);
  assert.equal(await taxRow.locator('[required], .required-mark').count(), 0);
  assert.equal(await taxRow.getByText('国外取引先等', { exact: true }).count(), 1);
  const [salesBox, purchasesBox] = await Promise.all([salesLabel.boundingBox(), purchasesLabel.boundingBox()]);
  assert.ok(salesBox && purchasesBox && salesBox.y === purchasesBox.y && salesBox.x < purchasesBox.x);
  assert.equal(await salesLabel.locator('.tax-exempt-status').textContent(), '課税');
  assert.equal(await purchasesLabel.locator('.tax-exempt-status').textContent(), '課税');
  await purchasesExempt.press('Space');
  assert.equal(await exempt.isChecked(), false);
  assert.equal(await purchasesExempt.isChecked(), true);
  assert.equal(await purchasesLabel.locator('.tax-exempt-status').textContent(), '非課税');
  await purchasesExempt.press('Space');
  assert.equal(await purchasesExempt.isChecked(), false);
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === partnerList);
  assert.equal(savedPartner.非課税取引先チェック_売上時, false);
  await page.getByRole('link', { name: 'TEST', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === partnerEdit);
  await page.waitForFunction(() => document.getElementById('form-partner-id')?.value === 'TEST');
  await exempt.locator('..').click();
  assert.equal(await exempt.isChecked(), true);
  assert.equal(await salesLabel.locator('.tax-exempt-status').textContent(), '非課税');
  assert.equal(await purchasesLabel.locator('.tax-exempt-status').textContent(), '課税');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await page.waitForURL(url => decodeURI(url.pathname) === partnerList);
  assert.equal(savedPartner.非課税取引先チェック_売上時, true);
  assert.equal(savedPartner.非課税取引先チェック_仕入時, false);
  const partnerHeaders = await page.locator('thead th').allTextContents();
  const classificationIndex = partnerHeaders.findIndex(label => label.includes('取引先分類'));
  assert.ok(classificationIndex >= 0 && partnerHeaders[classificationIndex + 1].includes('非課税取引先（売上時）'));
  assert.ok(partnerHeaders[classificationIndex + 2].includes('非課税取引先（仕入時）'));
  await page.getByRole('link', { name: 'TEST', exact: true }).click();
  await page.waitForFunction(() => document.getElementById('form-partner-tax-exempt-sales')?.checked === true);
  console.log('M取引先マスタ: 非課税取引先の既定値・登録更新・一覧・再表示 OK');
  console.log('M商品マスタ: 単価等タブ・換算の1行表示・入力チェック・登録編集・一覧 OK');
} finally {
  await browser.close();
}
