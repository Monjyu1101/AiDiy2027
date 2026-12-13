// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const user = { 利用者ID: 'guide', 利用者名: '試験利用者', 権限ID: '1' };
const products = [
  { 商品ID: 'RED', 商品名: '軽減品', 税率区分ID: 2 },
  { 商品ID: 'STD', 商品名: '標準品', 税率区分ID: 1 },
  { 商品ID: 'EXTRA', 商品名: '追加区分商品', 税率区分ID: 12 },
].map(item => ({
  ...item, 単位: '個', 売上単価: '10.25', 仕入単価: '10.25',
  換算分子: 1, 換算分母: 1, 換算単位: '個', 有効: true,
}));
const partners = [
  { 取引先ID: 'DOM', 取引先名: '通常取引先', 有効: true, 非課税取引先チェック_売上時: false, 非課税取引先チェック_仕入時: false },
  { 取引先ID: 'EX-S', 取引先名: '売上のみ非課税', 有効: true, 非課税取引先チェック_売上時: true, 非課税取引先チェック_仕入時: false },
  { 取引先ID: 'EX-P', 取引先名: '仕入のみ非課税', 有効: true, 非課税取引先チェック_売上時: false, 非課税取引先チェック_仕入時: true },
];
const savedTax = {
  日付: '2026-12-10', 取引先ID: 'DOM', 非課税取引先: false,
  伝票税抜金額: '10', 伝票税額合計: '1', 伝票税込金額: '11',
  明細: [{ 税率区分ID: 2, 税率区分名: '軽減(食品等)', 税率: '0.0800', 税抜金額: '10', 税額: '1' }],
};
const taxes = [{ 税率区分ID: 1, 税率区分名: '標準(一般)' }, { 税率区分ID: 2, 税率区分名: '軽減(食品等)' }, { 税率区分ID: 12, 税率区分名: '追加区分' }];

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(8000);
  await page.addInitScript(value => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  let previewRequests = 0;
  const issues = [];
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'training-only' };
    if (path === '/core/F文書発行/売上登録') issues.push(route.request().postDataJSON());
    if (path === '/core/F文書発行/処理一覧') data = {
      items: [], total: 0, スレッド: '停止中', 更新情報: { 件数: 0, 最終更新日時: null },
    };
    if (path.endsWith('/M商品/一覧')) data = { items: products };
    if (path.endsWith('/M取引先/一覧')) data = { items: partners };
    if (path.endsWith('/M税率区分/一覧')) data = { items: taxes };
    for (const kind of ['売上', '仕入']) {
      if (path.endsWith(`/V商品${kind}/一覧`)) data = {
        items: [{ 一覧行ID: 'TAX-1', [kind + '伝票ID']: 'TAX', [kind + '日']: '2026-12-10',
          取引先ID: kind === '売上' ? 'EX-S' : 'EX-P', 非課税取引先: true, 商品ID: 'STD', 金額: '10', 有効: true }], total: 1,
      };
      if (path.endsWith(`/T商品${kind}/税額計算`)) {
        ++previewRequests;
        const body = route.request().postDataJSON();
        const amount = body.明細一覧[0].金額 || '10';
        const exempt = body.取引先ID === (kind === '売上' ? 'EX-S' : 'EX-P');
        const category = exempt ? 9 : products.find(item => item.商品ID === body.明細一覧[0].商品ID).税率区分ID;
        const rate = { 1: 10, 2: 8, 9: 0, 12: 12 }[category];
        const tax = Math.floor((Number(amount) * rate + 50) / 100);
        data = { ...savedTax, 日付: body[kind + '日'], 取引先ID: body.取引先ID, 非課税取引先: exempt,
          伝票税抜金額: amount, 伝票税額合計: String(tax), 伝票税込金額: String(Number(amount) + tax),
          明細: [{ 税率区分ID: category, 税率区分名: exempt ? '非課税' : taxes.find(row => row.税率区分ID === category).税率区分名,
            税抜金額: amount, 税率: (rate / 100).toFixed(4), 税額: String(tax) }] };
      }
      if (path.endsWith(`/T商品${kind}/取得`)) data = {
        [kind + '伝票ID']: 'TAX', [kind + '日']: '2026-12-10', 有効: true, 取引先ID: savedTax.取引先ID, 非課税取引先: savedTax.非課税取引先, 税額: savedTax,
        明細一覧: [{ ...products[1], 税率区分ID: 2, 明細SEQ: 1, [kind + '数量']: 1,
          換算数量: 1, 単価: '10.25', 金額: '10' }],
      };
    }
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  for (const kind of ['売上', '仕入']) {
    const path = `${origin}/Tトラン/T商品${kind}/編集`;
    const relevant = kind === '売上' ? 'EX-S' : 'EX-P';
    const other = kind === '売上' ? 'EX-P' : 'EX-S';
    const query = new URLSearchParams({ モード: '編集', [kind + '伝票ID']: 'TAX' });
    await page.goto(`${path}?${query}`);
    const header = page.locator('th.w-tax', { hasText: '税率区分' });
    await header.waitFor();
    assert.equal(await header.evaluate(th => th.previousElementSibling?.textContent?.trim()), kind === '売上' ? '金額' : '仕入金額');
    const cell = page.getByRole('cell', { name: '2 : 軽減(食品等)', exact: true });
    await cell.waitFor();
    assert.equal(await cell.locator('input, select, textarea, [contenteditable]').count(), 0);
    if (kind === '売上') {
      const issue = page.getByRole('button', { name: 'PDF文書発行', exact: true });
      await issue.click();
      await page.getByText(/保存済みの売上伝票「TAX」.*未保存/).waitFor();
      await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
      assert.deepEqual(issues, []);
      await issue.click();
      await page.getByRole('button', { name: 'OK', exact: true }).click();
      await page.getByText(/PDF文書発行依頼を登録しました/).waitFor();
      assert.deepEqual(issues, [{ 売上伝票ID: 'TAX' }]);
      await page.getByRole('link', { name: 'F文書発行へ', exact: true }).click();
      await page.getByRole('heading', { name: /F文書発行.*一覧/ }).waitFor();
      const params = new URL(page.url()).searchParams;
      assert.equal(params.get('URLメニュー'), '/Tトラン');
      assert.ok(params.get('URL戻り先')?.includes('T商品売上/編集'));
      await page.locator('.header-actions').getByRole('button', { name: '戻る', exact: true }).click();
      await cell.waitFor();
      assert.equal(new URL(page.url()).searchParams.get('売上伝票ID'), 'TAX');
    }
    const requestsBefore = previewRequests;
    const taxTab = page.getByRole('button', { name: '税額計算', exact: true });
    const summary = page.getByRole('region', { name: '伝票税額' });
    const gross = summary.getByRole('row').filter({ hasText: '伝票税込金額' });
    await summary.getByText('保存済み', { exact: true }).waitFor();
    assert.equal(await taxTab.count(), 0, '税額専用タブを出さない');
    assert.equal(await summary.getByText('取引先ID', { exact: true }).count(), 0);
    assert.equal(await page.getByRole('checkbox', { name: '非課税取引先' }).count(), 0);
    const fields = page.locator('.voucher-heading-fields');
    const taxColumn = page.locator('.voucher-heading-tax');
    const [left, right] = await Promise.all([fields.boundingBox(), taxColumn.boundingBox()]);
    assert.ok(left && right && left.x + left.width < right.x && left.y === right.y, '横幅がある場合は見出しの右側に並べる');
    assert.equal(await taxColumn.evaluate(node => getComputedStyle(node).borderInlineStartWidth), '1px');
    await page.setViewportSize({ width: 390, height: 844 });
    const [top, bottom] = await Promise.all([fields.boundingBox(), taxColumn.boundingBox()]);
    assert.ok(top && bottom && top.y + top.height < bottom.y, '狭い場合は見出しの下に並べる');
    assert.equal(await taxColumn.evaluate(node => getComputedStyle(node).borderBlockStartWidth), '1px');
    assert.equal(await summary.locator('table').evaluate(node => node.getBoundingClientRect().right <= window.innerWidth), true);
    await page.setViewportSize({ width: 1920, height: 1080 });
    assert.equal(await gross.getByRole('cell').innerText(), '11');
    const rowHeadings = await summary.locator('table').evaluate(table =>
      Array.from(table.rows, row => row.cells[0]?.textContent.trim()));
    assert.deepEqual(rowHeadings, ['伝票税抜金額', '税の内訳', '税率区分', '軽減(食品等)', '伝票税込金額']);
    assert.equal(await summary.getByRole('row').filter({ hasText: '伝票税抜金額' }).getByRole('cell').innerText(), '10');
    const separators = await summary.locator('.tax-breakdown-title th, .tax-gross th')
      .evaluateAll(cells => cells.map(cell => getComputedStyle(cell).borderTopWidth));
    assert.deepEqual(separators, ['2px', '2px']);
    assert.equal(previewRequests, requestsBefore);
    const product = page.locator('tbody .select-cell');
    assert.equal(await product.inputValue(), 'STD', '現在の商品マスタの区分1ではなく保存済み区分2を表示する');
    await product.selectOption('RED');
    await product.selectOption('STD');
    await page.getByRole('cell', { name: '1 : 標準(一般)', exact: true }).waitFor();
    await product.selectOption('EXTRA');
    await page.getByRole('cell', { name: '12 : 追加区分', exact: true }).waitFor();
    const extraRow = summary.getByRole('row').filter({ hasText: '追加区分' });
    await extraRow.getByRole('cell', { name: '12%', exact: true }).waitFor();
    await product.selectOption('');
    assert.equal(await page.getByRole('cell', { name: '1 : 標準(一般)', exact: true }).count(), 0);
    const partner = page.getByLabel('取引先ID', { exact: true });
    assert.equal(await partner.inputValue(), 'DOM');
    await partner.selectOption(other);
    await summary.getByText('日付と明細を入力すると試算を表示します。').waitFor();
    assert.equal(await gross.count(), 0, '不完全な明細に古い税額を出さない');
    await product.selectOption('STD');
    await summary.getByRole('rowheader', { name: '標準(一般)', exact: true }).waitFor();
    await partner.selectOption(relevant);
    await summary.getByRole('rowheader', { name: '非課税', exact: true }).waitFor();
    const amount = page.getByRole('textbox', { name: kind === '売上' ? '金額' : '仕入金額', exact: true });
    const unitPrice = page.getByRole('textbox', { name: kind === '売上' ? '単価' : '仕入単価', exact: true });
    await unitPrice.fill('1234.56');
    await unitPrice.press('Tab');
    assert.equal(await unitPrice.inputValue(), '1,234.56');
    assert.deepEqual(await amount.evaluate(input => [input.value, input.selectionStart, input.selectionEnd]), ['1234', 0, 4]);
    await page.keyboard.insertText('9876');
    await amount.press('Tab');
    assert.equal(await amount.inputValue(), '9,876');
    await amount.click();
    assert.deepEqual(await amount.evaluate(input => [input.value, input.selectionStart, input.selectionEnd]), ['9876', 0, 4]);
    await page.keyboard.insertText('4321');
    await amount.press('Tab');
    assert.equal(await amount.inputValue(), '4,321');
    await unitPrice.click();
    assert.deepEqual(await unitPrice.evaluate(input => [input.value, input.selectionStart, input.selectionEnd]), ['1234.56', 0, 7]);
    await page.keyboard.insertText('2500.75');
    await unitPrice.press('Tab');
    assert.equal(await unitPrice.inputValue(), '2,500.75');
    assert.equal(await amount.inputValue(), '2500', '単価変更で手入力金額を解除して再計算');
    await amount.fill('23');
    await amount.press('Tab');
    await summary.getByText('試算（未保存）', { exact: true }).waitFor();
    assert.equal(await gross.getByRole('cell').innerText(), '23');
    await amount.fill('41');
    await amount.press('Tab');
    await gross.getByRole('cell', { name: '41', exact: true }).waitFor();
    const update = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === `/apps/T商品${kind}/変更`);
    await page.getByRole('button', { name: '更新', exact: true }).click();
    const sent = (await update).postDataJSON();
    assert.equal(sent.取引先ID, relevant);
    assert.equal(sent.明細一覧[0].単価, '2500.75');
    assert.equal(sent.明細一覧[0].金額, '41');
    assert.equal('税額' in sent, false, 'クライアント側の税額を保存しない');
    assert.equal('非課税取引先' in sent, false, 'チェックは取引先マスタから転写する');
    await page.goto(`${origin}/Tトラン/T商品${kind}/一覧`);
    const listCheck = page.getByRole('checkbox', { name: '非課税取引先', checked: true });
    await listCheck.waitFor();
    assert.equal(await listCheck.getAttribute('aria-readonly'), 'true');
    assert.equal(await listCheck.evaluate(box => box.closest('td')?.previousElementSibling?.textContent?.trim()), relevant);
    const heading = page.locator('thead th').filter({ hasText: '非課税取引先' });
    assert.match(await heading.evaluate(th => th.previousElementSibling?.textContent?.trim() ?? ''), /取引先ID/);

  }
  console.log('売上・仕入：メイン右側の税額、狭い画面、即時再計算、非課税判定と保存内容を確認');
} finally {
  await browser.close();
}
