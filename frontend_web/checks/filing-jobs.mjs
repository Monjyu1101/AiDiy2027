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
const admin = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
const doc = { 文書ID: 'a'.repeat(32), タイトル: '売上テスト', 文書日付: '2026-12-10',
  分類: '売上伝票', 有効: true, ファイル名: '売上テスト.pdf' };
const stamp = Object.fromEntries(['F文書内容','F発行','F印刷'].map(key => [key, { 件数: 1, 最終更新日時: 'a' }]));
const state = { F発行: '稼働中', F印刷: '停止中' };
let requests = [], submitted, printerOffline = false;
try {
  const page = await browser.newPage();
  await page.clock.install();
  await page.addInitScript(value => {
    localStorage.setItem('token', 'synthetic-check');
    localStorage.setItem('user', JSON.stringify(value));
  }, admin);
  await page.route(url => url.origin === origin && /^\/(?:core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/現在利用者')) data = admin;
    if (path.endsWith('/トークン更新')) data = { access_token: 'synthetic-check' };
    const [, kind, action] = path.match(/^\/core\/(F文書内容|F発行|F印刷)\/(.+)$/) || [];
    if (kind) {
      requests.push(path);
      if (action === '一覧') data = { items: [doc], total: 1, limit: 30, ページ: 1, 更新情報: stamp[kind] };
      if (action === '処理一覧') data = { items: [], total: 0, スレッド: state[kind], 更新情報: stamp[kind] };
      if (action === '更新確認') data = { ...stamp[kind], スレッド: state[kind] };
      if (action === 'PDF候補') data = [doc];
      if (action === 'プリンター') {
        if (printerOffline) return route.fulfill({ status: 503, json: { detail: 'プリンター取得停止中' } });
        data = ['複合機', '帳票専用'];
      }
      if (kind === 'F文書内容' && action === 'ファイル') {
        assert.equal(route.request().postDataJSON().文書ID, doc.文書ID);
        assert.equal(route.request().headers().authorization, 'Bearer synthetic-check');
        return route.fulfill({ contentType: 'application/octet-stream', body: '%PDF-1.7\nfixture\n%%EOF\n' });
      }
      if (action === 'スレッド') {
        const control = route.request().postDataJSON();
        if (kind === 'F印刷' && control.操作 === '開始') assert.equal(control.プリンター, '帳票専用');
        state[kind] = control.操作 === '開始' ? '稼働中' : '停止中';
        data = state[kind];
      }
      if (kind === 'F印刷' && action === '登録') submitted = route.request().postDataJSON();
    }
    return route.fulfill({ json: { status: 'OK', message: '', data } });
  });
  const menu = () => page.getByRole('region', { name: 'Fファイリング' });
  const waitFor = path => page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === path);
  for (const name of ['F文書内容', 'F発行', 'F印刷']) {
    await page.goto(origin + '/C管理');
    await menu().getByRole('link', { name: new RegExp(name) }).click();
    const list = '/core/' + name + '/' + (name === 'F文書内容' ? '一覧' : '処理一覧');
    if (name === 'F文書内容') await page.getByRole('link', {name: doc.タイトル}).waitFor();
    else await page.getByText('依頼はありません。').waitFor();
    const n = requests.filter(x => x === list).length;
    const checked = waitFor('/core/' + name + '/更新確認');
    await page.clock.fastForward(15001); await checked;
    assert.equal(requests.filter(x => x === list).length, n);
    stamp[name].最終更新日時 = 'b';
    const refreshed = waitFor(list);
    await page.clock.fastForward(15001); await refreshed;
    assert.equal(requests.filter(x => x === list).length, n + 1);
    if (name !== 'F文書内容') {
      if (name === 'F印刷') {
        assert.equal(await page.getByRole('button', { name: '開始', exact: true }).isDisabled(), true);
        await page.getByLabel('プリンター', { exact: true }).selectOption('帳票専用');
      } else {
        await page.getByText('処理スレッド：稼働中').waitFor();
        await page.getByRole('button', { name: '停止', exact: true }).click();
        await page.getByText('処理スレッド：停止中').waitFor();
      }
      await page.getByRole('button', { name: '開始', exact: true }).click();
      await page.getByText('処理スレッド：稼働中').waitFor();
      await page.getByRole('button', { name: '停止', exact: true }).click();
      await page.getByText('処理スレッド：停止中').waitFor();
    }
  }
  await page.getByLabel('原本PDF').selectOption(doc.文書ID);
  await page.getByLabel('プリンター', { exact: true }).selectOption('帳票専用');
  await page.getByRole('spinbutton', { name: '部数' }).fill('2');
  await page.getByRole('button', { name: '印刷依頼', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText(/印刷依頼を登録しました/).waitFor();
  assert.equal(submitted.プリンター, '帳票専用');
  assert.equal(submitted.部数, 2);
  assert.equal(submitted.文書ID, doc.文書ID);
  // ブラウザーの組込みPDF閲覧機能ではなく、別タブへ渡すBlobの型・原本と
  // 手動操作がCoreの印刷キューへ送られないことを確認する。
  await page.evaluate(() => {
    window.open = () => ({ opener: window, closed: false, close() {},
      location: { replace(url) {
        void fetch(url).then(r => r.blob()).then(async blob => {
          document.body.dataset.manualPdf = blob.type + ' ' + (await blob.slice(0, 5).text());
        });
      } },
    });
  });
  printerOffline = true;
  await page.getByRole('button', { name: '候補を再取得' }).click();
  await page.getByText('プリンター取得停止中').waitFor();
  const before = requests.filter(x => x === '/core/F印刷/登録').length;
  await page.getByRole('button', { name: 'ブラウザーで印刷' }).click();
  await page.waitForFunction(() => document.body.dataset.manualPdf === 'application/pdf %PDF-');
  assert.equal(requests.filter(x => x === '/core/F印刷/登録').length, before);
  console.log('F文書内容／F発行／F印刷：更新確認、開始・停止、印刷指定、キューを使わない手動印刷 OK');
} finally {
  await browser.close();
}
