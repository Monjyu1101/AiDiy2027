// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
const user = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
const sample = Buffer.from('%PDF-1.7\nfixture');
let record, search, updateCount = 0, confirmed = 0, queued = 0, downloaded = false;
try {
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1440, height: 900 } });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'synthetic-check');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'synthetic-check' };
    if (path === '/core/F印刷/登録') ++queued;
    if (path === '/core/F印刷/PDF候補') data = [record];
    if (path === '/core/F印刷/プリンター') data = [];
    if (path === '/core/F印刷/処理一覧') data = { items: [], total: 0, スレッド: '停止中' };
    if (path.startsWith('/core/F文書/')) {
      const body = route.request().postDataJSON();
      if (path.endsWith('/一覧')) {
        search = body;
        data = { items: record ? [record] : [], total: record ? 1 : 0, limit: 30, ページ: 1 };
      }
      if (path.endsWith('/登録')) {
        const { ファイル内容, ...meta } = body;
        assert.deepEqual(Buffer.from(ファイル内容, 'base64'), sample);
        assert.equal(meta.分類, '領収書');
        assert.equal(meta.金額, 0);
        assert.equal(meta.ファイル名, '領収書.pdf');
        record = { ...meta, 文書ID: 'a'.repeat(32), 有効: true, バイト数: sample.length };
        data = record;
      }
      if (path.endsWith('/取得')) data = record;
      if (path.endsWith('/変更')) {
        ++updateCount;
        assert.equal('ファイル内容' in body, false);
        record = { ...record, ...body };
        data = record;
      }
      if (path.endsWith('/印刷確認')) {
        assert.equal(body.文書ID, record.文書ID);
        record.印刷確認日時 = '2026-12-10T12:00:00Z';
        ++confirmed;
        data = record;
      }
      if (path.endsWith('/ファイル')) {
        assert.equal(body.文書ID, record.文書ID);
        assert.equal(route.request().headers().authorization, 'Bearer synthetic-check');
        downloaded = true;
        return route.fulfill({ contentType: 'application/octet-stream', body: sample });
      }
    }
    return route.fulfill({ json: { status: 'OK', message: '', data } });
  });
  await page.goto(origin + '/C管理');
  await page.getByRole('region', { name: 'Fファイリング' }).getByRole('link', { name: /F文書/ }).click();
  await page.getByText('文書がありません。').waitFor();
  await page.getByRole('link', { name: '新規登録' }).click();
  await page.getByRole('heading', { name: '【 F文書 】新規登録' }).waitFor();
  await page.getByLabel('分類', { exact: true }).selectOption('領収書');
  assert.equal(await page.getByLabel('分類', { exact: true }).inputValue(), '領収書');
  await page.getByLabel('登録ファイル').setInputFiles({ name: '領収書.pdf', mimeType: 'application/pdf', buffer: sample });
  await page.getByLabel('タイトル', { exact: true }).fill('領収書の見本');
  await page.getByLabel('金額（円）').fill('0');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.getByText('文書を登録しました。').waitFor();
  await page.getByRole('link', { name: '領収書の見本' }).waitFor();
  await page.getByLabel('キーワード').fill('領収書');
  const searched = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書/一覧');
  await page.getByRole('button', { name: '検索', exact: true }).click();
  await searched;
  await page.getByRole('link', { name: '領収書の見本' }).click();
  await page.getByLabel('タイトル', { exact: true }).fill('領収書を整理');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await page.getByText('文書情報を更新しました。').waitFor();
  await page.getByRole('link', { name: '領収書を整理' }).waitFor();
  assert.equal(search.キーワード, '領収書');
  assert.equal(updateCount, 1);
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: '領収書.pdf', exact: true }).click();
  const download = await event;
  assert.equal(download.suggestedFilename(), '領収書.pdf');
  assert.deepEqual(await readFile(await download.path()), sample);
  assert.equal(downloaded, true);
  await page.evaluate(() => {
    window.open = () => ({ opener: window, closed: false, close() {},
      location: { replace(url) {
        void fetch(url).then(r => r.blob()).then(async blob => {
          document.body.dataset.docPdf = blob.type + ' ' + (await blob.slice(0, 5).text());
        });
      } },
    });
  });
  await page.getByRole('button', { name: 'ブラウザーで印刷' }).click();
  await page.waitForFunction(() => document.body.dataset.docPdf === 'application/pdf %PDF-');
  assert.equal(confirmed, 0);
  assert.equal(queued, 0);
  await page.getByText('印刷未確認', { exact: true }).waitFor();
  await page.getByRole('button', { name: '印刷済みを記録' }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText('印刷済みを記録しました。').waitFor();
  assert.equal(confirmed, 1);
  await page.getByRole('link', { name: '領収書を整理' }).click();
  await page.getByRole('button', { name: 'ブラウザーで印刷' }).waitFor();
  await page.getByText(/^印刷済み /).waitFor();
  await page.getByRole('button', { name: '一覧に戻る' }).click();
  await page.getByRole('link', { name: 'F印刷へ' }).click();
  await page.getByText(/^印刷済み /).waitFor();
  assert.equal(queued, 0);
  console.log('F文書: 認証付き原本・手動印刷・F印刷と共通の印刷確認 OK');
} finally {
  await browser.close();
}
