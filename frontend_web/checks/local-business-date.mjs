// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const user = { 利用者ID: 'date-test', 利用者名: '日付試験', 権限ID: '1' };
try {
  const page = await browser.newPage({ timezoneId: 'Asia/Tokyo' });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'test-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  await page.route('https://holidays-jp.github.io/**', route => route.fulfill({ json: {} }));
  const searches = [];
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = { items: [], total: 0 };
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'test-only' };
    if (path.endsWith('/一覧候補')) data = { 利用者: [user], プロジェクト: [] };
    if (path.endsWith('/利用者候補')) data = [user];
    if (path === '/apps/T日誌/一覧検索') searches.push(route.request().postDataJSON());
    if (path.endsWith('/カレンダ集計')) data = [];
    return route.fulfill({ json: { status: 'OK', data } });
  });

  const freeze = time => page.clock.setFixedTime(new Date(time));
  const value = async (input, expected) => {
    await input.waitFor();
    for (let retry = 0; retry < 50 && await input.inputValue() !== expected; retry++) {
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    assert.equal(await input.inputValue(), expected);
  };
  const diary = origin + '/Tトラン/T日誌/一覧';
  const freshDiary = (query = {}) => diary + '?' + new URLSearchParams({ URLメニュー: '/Tトラン', ...query });
  const checkRange = async (start, end) => {
    await value(page.getByLabel('開始日付', { exact: true }), start);
    await value(page.getByLabel('終了日付', { exact: true }), end);
  };

  await freeze('2026-12-09T23:59:00+09:00');
  await page.goto(freshDiary());
  await checkRange('2026-12-01', '2026-12-31');
  // 同じ一覧を表示したまま0時をまたぐ。新規入力は編集画面を開いた時点の日付。
  await freeze('2026-12-10T00:01:00+09:00');
  await page.getByRole('link', { name: '新規', exact: true }).click();
  await value(page.locator('input[type=date][required]'), '2026-12-10');

  for (const time of ['08:59:00', '09:01:00']) {
    await freeze('2026-12-10T' + time + '+09:00');
    const request = page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === '/apps/T日誌/一覧検索');
    await page.goto(freshDiary());
    await checkRange('2026-12-01', '2026-12-31');
    await request;
    assert.equal(searches.at(-1).終了日付, '2026-12-31');
    for (const kind of ['売上', '仕入', '棚卸']) {
      await page.goto(origin + '/Tトラン/T商品' + kind + '/編集?' + new URLSearchParams({ モード: '新規' }));
      await value(page.locator('input[type=date]'), '2026-12-10');
    }
  }

  await page.goto(freshDiary({ 開始日付: '2026-12-05', 終了日付: '2026-12-05' }));
  await checkRange('2026-12-05', '2026-12-05');
  await page.getByRole('link', { name: '新規', exact: true }).click();
  await value(page.locator('input[type=date][required]'), '2026-12-05');

  await freeze('2027-01-01T00:01:00+09:00');
  await page.goto(freshDiary());
  await checkRange('2027-01-01', '2027-01-31');
  await page.goto(origin + '/Sスケジュール/S日誌_カレンダ表示');
  await page.getByRole('table', { name: '2027年01月の日誌' }).waitFor();
  console.log('日誌・商品伝票：ローカル0時、朝9時前後、月替わり、明示日付を確認');
} finally {
  await browser.close();
}
