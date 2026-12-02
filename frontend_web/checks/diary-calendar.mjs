// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 開発サーバーへ接続し、日誌と外部祝日APIは合成データで模擬する。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const user = { 利用者ID: 'guide', 利用者名: '試験利用者', 権限ID: '1' };

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  const months = [];
  const searches = [];
  const movements = [];
  let 外部障害 = false;
  await page.route('https://holidays-jp.github.io/**', async route => {
    assert.equal(route.request().method(), 'GET');
    assert.equal(route.request().headers().authorization, undefined);
    assert.equal(route.request().headers().referer, undefined);
    if (外部障害) await route.abort('failed');
    else await route.fulfill({ json: { '2026-11-23': '勤労感謝の日' }, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'training-only' };
    if (path.endsWith('/一覧候補')) data = { 利用者: [user], プロジェクト: [] };
    if (path.endsWith('/一覧検索')) {
      searches.push(route.request().postDataJSON());
      data = { items: [], total: 0, limit: 1000 };
    }
    if (path === '/apps/M商品/一覧') data = { items: [] };
    const stock = path.match(/^\/apps\/V商品(入庫|出庫)\/(カレンダ集計|一覧)$/);
    if (stock) {
      const [, kind, action] = stock;
      const body = route.request().postDataJSON();
      movements.push({ kind, action, body });
      data = action === '一覧' ? { items: [], total: 0, limit: 1000 }
        : body.開始日付 === '2026-11-01' ? [
          { 日付: '2026-11-23', 伝票件数: kind === '入庫' ? 2 : 4, 明細件数: kind === '入庫' ? 5 : 9 },
        ] : [];
    }
    if (path === '/apps/T日誌/カレンダ集計') {
      const body = route.request().postDataJSON();
      months.push(body);
      data = body.開始日付 === '2026-11-01' ? [
        { 日誌日付: '2026-11-23', プロジェクト: 'C:/第一プロジェクト', 明細件数: 7 },
        { 日誌日付: '2026-11-23', プロジェクト: '', 明細件数: 0 },
      ] : [];
    }
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  await page.goto(origin + '/Sスケジュール');
  await page.getByRole('link', { name: /S日誌_カレンダ表示/ }).click();
  await page.getByRole('table').waitFor();
  await page.goto(origin + '/Sスケジュール/S日誌_カレンダ表示?年月=2026-12');
  await page.getByRole('button', { name: '◀前月', exact: true }).click();
  const calendar = page.getByRole('table', { name: '2026年11月の日誌' });
  const day = calendar.getByRole('link', { name: /勤労感謝の日/ });
  await day.getByText('C:/第一プロジェクト').waitFor();
  assert.equal(await day.getByLabel('明細 7件').count(), 1);
  assert.equal(await day.getByText('プロジェクト未指定').count(), 1);
  assert.equal(await day.getByLabel('明細 0件').count(), 1);
  assert.equal(await calendar.locator('tbody .calendar-day').count(), 30);
  assert.deepEqual(months.at(-1), { 開始日付: '2026-11-01', 終了日付: '2026-11-30' });
  const color = selector => calendar.locator(selector).first().evaluate(el => getComputedStyle(el).backgroundColor);
  assert.equal(await color('td.saturday:not(.outside)'), 'rgb(224, 247, 250)');
  assert.equal(await color('td.sunday:not(.outside)'), 'rgb(255, 235, 238)');
  assert.equal(await color('td.holiday'), 'rgb(255, 235, 238)');
  await day.click();
  await page.getByText('日誌がありません。', { exact: true }).waitFor();
  assert.deepEqual(searches.at(-1), { 開始日付: '2026-11-23', 終了日付: '2026-11-23', 件数制限: true });
  await page.getByRole('link', { name: '戻る', exact: true }).click();
  await calendar.getByText('C:/第一プロジェクト').waitFor();
  const checkLayout = async () => {
    const result = await calendar.evaluate(table => {
      const nav = table.closest('.page-container').querySelector('.navigation');
      const [prev, month, next] = [...nav.children].map(el => el.getBoundingClientRect());
      const frame = table.parentElement.getBoundingClientRect();
      return {
        left: Math.abs(prev.left - frame.left),
        right: Math.abs(next.right - frame.right),
        center: Math.abs((month.left + month.right - frame.left - frame.right) / 2),
        buttons: [...nav.querySelectorAll('button')].map(el => getComputedStyle(el).backgroundColor),
        headings: [...table.querySelectorAll('thead th')].map(el => {
          const { backgroundColor, textAlign } = getComputedStyle(el);
          return [backgroundColor, textAlign];
        }),
      };
    });
    assert.ok(result.left <= 2 && result.right <= 2 && result.center <= 2, JSON.stringify(result));
    assert.deepEqual(result.buttons, ['rgb(0, 123, 255)', 'rgb(0, 123, 255)']);
    assert.deepEqual(result.headings, Array.from({ length: 7 }, () => ['rgb(44, 62, 80)', 'center']));
  };
  await checkLayout();
  await page.getByRole('button', { name: '翌月▶', exact: true }).click();
  await page.getByRole('table', { name: '2026年12月の日誌' }).waitFor();
  assert.equal(await page.getByText('C:/第一プロジェクト').count(), 0);
  await page.getByRole('button', { name: '翌月▶', exact: true }).click();
  await page.getByRole('table', { name: '2027年1月の日誌' }).waitFor();
  assert.equal(await page.locator('.calendar-day').count(), 31);

  外部障害 = true;
  await page.setViewportSize({ width: 390, height: 844 });
  const failure = page.waitForEvent('requestfailed', r => r.url().includes('holidays-jp.github.io'));
  await page.goto(origin + '/Sスケジュール/S日誌_カレンダ表示?年月=2026-11');
  await failure;
  await calendar.getByText('C:/第一プロジェクト').waitFor();
  await checkLayout();
  assert.equal(await calendar.locator('.holiday').count(), 0);
  assert.equal(await page.getByRole('alert').count(), 0);
  assert.equal(await page.locator('.calendar-container').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  await calendar.getByRole('link', { name: '1日', exact: true }).click();
  await page.getByText('日誌がありません。', { exact: true }).waitFor();
  assert.equal(searches.at(-1).開始日付, '2026-11-01');
  for (const [kind, tickets, details] of [['入庫', 2, 5], ['出庫', 4, 9]]) {
    await page.goto(origin + '/Sスケジュール');
    await page.getByRole('link', { name: new RegExp(`S商品${kind}_カレンダ表示`) }).click();
    await page.getByRole('heading', { name: `【 S商品${kind}_カレンダ表示 】` }).waitFor();
    await page.goto(origin + `/Sスケジュール/S商品${kind}_カレンダ表示?年月=2026-12`);
    await page.getByRole('button', { name: '◀前月', exact: true }).click();
    const stock = page.getByRole('table', { name: `2026年11月の商品${kind}` });
    const entry = stock.getByRole('link').filter({ has: page.getByText('23日', { exact: true }) });
    await entry.getByLabel(`伝票 ${tickets}件`).waitFor();
    await entry.getByLabel(`明細 ${details}件`).waitFor();
    assert.deepEqual(movements.at(-1), { kind, action: 'カレンダ集計', body: { 開始日付: '2026-11-01', 終了日付: '2026-11-30' } });
    const daily = page.waitForRequest(req => {
      const path = decodeURI(new URL(req.url()).pathname);
      return path === `/apps/V商品${kind}/一覧`;
    });
    await entry.click();
    const { 開始日付, 終了日付 } = (await daily).postDataJSON();
    assert.equal(開始日付, '2026-11-23');
    assert.equal(終了日付, 開始日付);
    await page.getByRole('button', { name: '戻る', exact: true }).click();
    await stock.getByLabel(`明細 ${details}件`).waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
  }
  console.log('商品入出庫カレンダ: メニュー・月移動・異なる集計値・日別一覧と復帰 OK');
  console.log('日誌カレンダ: 月移動・集計表示・週末/祝日色・日別一覧と復帰・祝日障害時の継続 OK');
} finally {
  await browser.close();
}
