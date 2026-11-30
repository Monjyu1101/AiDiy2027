// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 開発サーバーと Chrome / playwright-core を使用。API は合成データで模擬する。
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const user = { 利用者ID: 'guide', 利用者名: '試験利用者', 権限ID: '1' };
const day = { 日誌日付: '2026-11-26', ...user };
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const textFile = `${'長い添付名'.repeat(40)}.txt`;
const first = { 作業ID: 42, プロジェクト: 'C:/' + 'very-long-project'.repeat(20), 作業タイトル: '動作確認'.repeat(45),
  作業時間: 7.75, 新規更新ファイル数: 1 };
const second = { 作業ID: 43, プロジェクト: '第二作業', 作業タイトル: '二件目', 作業時間: null, 新規更新ファイル数: 0 };
const files = [{ 行番号: 1, 添付番号: 1, ファイル名: '試験.png', 画像: true },
  { 行番号: 1, 添付番号: 2, ファイル名: textFile, 画像: false }];

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true });
  await page.addInitScript(user => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(user));
  }, user);
  const requested = [];
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'training-only' };
    if (path.endsWith('/一覧候補')) data = { 利用者: [user], プロジェクト: [] };
    if (path.endsWith('/利用者候補')) data = [user];
    if (path.endsWith('/一覧検索')) data = { items: [{ ...day, 記録件数: 2,
      作業一覧: [{ ...first, 添付: files }, { ...second, 添付: [] }] }], total: 1, limit: 1000 };
    if (path.endsWith('/添付取得')) {
      const body = route.request().postDataJSON();
      requested.push(body);
      data = body.添付番号 === 1
        ? { ファイル名: files[0].ファイル名, base64内容: png, MIME: 'image/png' }
        : { ファイル名: '説明.txt', base64内容: 'YWJj', MIME: 'application/octet-stream' };
    }
    if (path.endsWith('/取得') && path.includes('/T日誌/')) {
      data = { ...day, 更新版: 'a'.repeat(64), 記録: [{ ...first, 明細: [{ 行番号: 1, 作業内容: '明細本文', 添付: [] }] }] };
    }
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  await page.goto(origin + '/Tトラン/T日誌/一覧');
  const thumb = page.getByRole('button', { name: '試験.png を拡大表示' });
  await thumb.locator('img').waitFor();
  await page.waitForFunction(() => document.querySelector('.attachment-thumb img')?.naturalWidth > 0);
  assert.equal(requested.length, 1, '一覧は写真の縮小データだけを取得');
  assert.equal(requested[0].縮小, true);
  assert.equal(requested[0].作業ID, first.作業ID);

  const dimensions = await page.locator('.diary-list-table').evaluate(table => ({
    scroll: [...table.querySelectorAll('.table-container, .common-table')].map(el => [el.scrollWidth, el.clientWidth]),
    document: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
    rowTops: [...table.querySelectorAll('td .work-line:nth-child(2)')].map(el => el.getBoundingClientRect().top),
    columns: [...table.querySelectorAll('thead tr:first-child th')].slice(0, -1).map(el => (el.querySelector('button > span') ?? el).textContent.trim()),
  }));
  assert.equal(dimensions.rowTops.length, 5);
  assert.equal(new Set(dimensions.rowTops).size, 1, '添付の行高に合わせてすべての作業列が揃う');
  assert.equal(dimensions.columns[2], '作業数');
  assert.deepEqual(dimensions.columns.slice(-2), ['新規・更新数', '添付ファイル']);
  assert.ok([...dimensions.scroll, dimensions.document].every(([scroll, client]) => scroll <= client + 1), JSON.stringify(dimensions));
  const name = page.getByRole('button', { name: `${textFile} をダウンロード` });
  assert.ok((await thumb.boundingBox()).y < (await name.boundingBox()).y, 'ファイルは縦順に並ぶ');

  await thumb.click();
  const dialog = page.getByRole('dialog', { name: '試験.png' });
  await dialog.getByRole('img', { name: '試験.png' }).waitFor();
  assert.equal(requested.at(-1).縮小, false);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  const downloadReady = page.waitForEvent('download');
  await name.click();
  const download = await downloadReady;
  assert.equal(download.suggestedFilename(), '説明.txt');
  assert.equal(await readFile(await download.path(), 'utf8'), 'abc');
  assert.equal(requested.at(-1).添付番号, 2);

  await page.getByRole('link', { name: day.日誌日付 }).click();
  const record = page.locator('.record-bar').first();
  await record.waitFor();
  for (const [label, value] of [['時間(h)', '7.75'], ['新規・更新数', '1']]) {
    const input = page.getByLabel(label, { exact: true });
    assert.equal(await input.inputValue(), value);
    assert.equal(await input.evaluate(el => getComputedStyle(el).textAlign), 'center');
  }
  const colors = await page.evaluate(() => ({
    record: getComputedStyle(document.querySelector('.record-bar')).backgroundColor,
    line: getComputedStyle(document.querySelector('.line-bar')).backgroundColor,
    label: getComputedStyle(document.querySelector('.detail-label')).backgroundColor,
  }));
  assert.equal(colors.record, 'rgb(55, 71, 79)');
  assert.equal(colors.line, colors.label);
  console.log('日誌: 1920px の列幅、添付の縦並び・拡大・ダウンロード、編集の見出し配色を確認');
} finally {
  await browser.close();
}
