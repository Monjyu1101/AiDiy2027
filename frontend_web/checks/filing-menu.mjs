// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const browser = process.env.AIDIY_TEST_CDP
  ? await chromium.connectOverCDP(process.env.AIDIY_TEST_CDP)
  : await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });

const admin = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
const routeFor = name => '/Fファイリング/' + name + '/一覧';
const waitPath = (page, path) => page.waitForURL(url => decodeURI(url.pathname) === path);

try {
  const page = process.env.AIDIY_TEST_CDP
    ? browser.contexts()[0].pages().find(tab => tab.url() === 'about:blank')
    : await browser.newPage();
  assert.ok(page, 'CDPテスト用ブラウザーに専用の空白タブが必要です');
  await page.goto(origin + '/F文書');
  await waitPath(page, '/ログイン');
  console.log('OK: F文書メニューはログイン必須');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(user => {
    localStorage.setItem('token', 'synthetic-check');
    localStorage.setItem('user', JSON.stringify(user));
  }, admin);
  await page.route(url => url.origin === origin && /^\/(?:core|apps)\//.test(url.pathname), route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = { items: [], total: 0, total_all: 0, limit: 30, ページ: 1 };
    if (path.endsWith('/現在利用者')) data = admin;
    if (path.endsWith('/トークン更新')) data = { access_token: 'synthetic-check' };
    if (/\/(?:PDF候補|プリンター)$/.test(path)) data = [];
    return route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  await page.goto(origin + '/C管理');
  await page.getByRole('heading', { name: /管理/ }).waitFor();
  assert.equal(await page.getByRole('main').getByRole('link', { name: /F文書/ }).count(), 0);
  const nav = page.getByRole('navigation');
  const topTabs = (await nav.getByRole('link').allTextContents()).map(label => label.trim());
  assert.ok(topTabs.includes('C管理'));
  assert.deepEqual(topTabs.slice(topTabs.indexOf('C管理'), topTabs.indexOf('C管理') + 3),
    ['C管理', 'F文書', 'Mマスタ'], 'F文書はC管理のすぐ右');
  const managementCard = await page.getByRole('main').locator('.menu-card-fixed').first().boundingBox();
  assert.ok(managementCard);
  await nav.getByRole('link', { name: 'F文書', exact: true }).click();
  await waitPath(page, '/F文書');
  const region = page.getByRole('region', { name: /F文書ファイリング/ });
  await region.getByText('文書の電子的保存と、発行、印刷の管理メニュー', { exact: true }).waitFor();
  const cards = region.locator('.menu-card-fixed');
  assert.equal(await cards.count(), 4);
  const cardLayout = () => cards.evaluateAll(elements => elements.map(element => ({
    x: element.offsetLeft, y: element.offsetTop, width: element.offsetWidth,
  })));
  const wide = await cardLayout();
  assert.equal(wide[0].x, managementCard.x);
  assert.ok(wide.every(card => card.width === managementCard.width));
  assert.ok(wide.every((card, i) => card.y === wide[0].y &&
    card.x === wide[0].x + i * (managementCard.width + 20)), '通常幅では左詰めで一列');
  await page.setViewportSize({ width: 900, height: 900 });
  const wrapped = await cardLayout();
  assert.equal(wrapped[3].x, wrapped[0].x);
  assert.ok(wrapped[3].y > wrapped[0].y, '狭いデスクトップでは左端に折り返す');
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await cardLayout();
  assert.ok(mobile.every((card, i) => card.x === mobile[0].x && card.width === mobile[0].width &&
    (i === 0 || card.y > mobile[i - 1].y)), 'スマートフォンでは一列に縦並び');
  await page.setViewportSize({ width: 1440, height: 900 });
  console.log('OK: F文書タブの並びとカードの左詰め・折り返し・縦並び');

  if (process.env.AIDIY_FILING_MENU_SCREENSHOT) {
    await page.locator('nav .tab.active').getByText('F文書', { exact: true }).waitFor();
    await page.screenshot({ path: process.env.AIDIY_FILING_MENU_SCREENSHOT, animations: 'disabled' });
  }
  for (const name of ['F文書分類', 'F文書内容', 'F文書発行', 'F文書印刷']) {
    await region.getByRole('link', { name: new RegExp(name) }).click();
    await waitPath(page, routeFor(name));
    await page.getByRole('heading', { name: new RegExp(name) }).waitFor();
    await page.getByRole('button', { name: 'メニュー', exact: true }).click();
    await waitPath(page, '/F文書');
    console.log('OK: トップ → ' + name + ' → F文書');
  }

  // ブックマークと過去に保存されたメニュー指定でも新しい入口へ戻る。
  await page.goto(origin + routeFor('F文書分類') + '?URLメニュー=／C管理');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await waitPath(page, '/F文書');
  await page.goto(origin + '/F文書内容/一覧');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await waitPath(page, '/F文書');
  console.log('OK: 旧メニュー指定・直接URLからF文書へ復帰');

  // 旧形式のMマスタの選択が、カテゴリの並び替え後も同じ項目に復元される。
  await page.evaluate(() => localStorage.setItem('メニュー_最終選択',
    JSON.stringify({ rowIdx: 1, colIdx: [0, 3, 0, 0, 0, 0] })));
  await page.goto(origin + '/メニュー');
  await page.locator('.item-card.selected').getByText('M商品', { exact: true }).waitFor();
  assert.deepEqual(await page.locator('.axis-tile .axis-letter').allTextContents(), ['C', 'F', 'M', 'T', 'S', 'V']);
  await page.keyboard.press('ArrowUp'); // M → F
  await page.keyboard.press('ArrowUp'); // F → C
  await page.locator('.axis-tile.selected .axis-letter').getByText('C', { exact: true }).waitFor();
  await page.keyboard.press('ArrowDown'); // C → F
  await page.locator('.axis-tile.selected .axis-letter').getByText('F', { exact: true }).waitFor();
  await page.reload();
  await page.locator('.item-card.selected').getByText('F文書ファイリング', { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => {
    const { axis, items } = JSON.parse(localStorage.getItem('メニュー_最終選択'));
    return [axis, items.M];
  }), ['F', 'M商']);
  await page.keyboard.press('Enter');
  await waitPath(page, '/F文書');
  console.log('OK: メニューのカテゴリ順、キーボード移動、新旧の選択復元');

  // 以前の最後尾カテゴリとして保存されたF文書からも開ける。
  await page.evaluate(() => localStorage.setItem('メニュー_最終選択',
    JSON.stringify({ rowIdx: 5, colIdx: [0, 0, 0, 0, 0, 0] })));
  await page.goto(origin + '/メニュー');
  await page.locator('.item-card.selected').getByText('F文書ファイリング', { exact: true }).waitFor();
  await page.keyboard.press('Enter');
  await waitPath(page, '/F文書');
  console.log('OK: メニューの独立したF文書項目から開く');
  await page.close();
} finally {
  await browser.close();
}
