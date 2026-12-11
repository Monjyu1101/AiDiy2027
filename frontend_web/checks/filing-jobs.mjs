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
  文書分類ID: '売上伝票', 分類プリンター: null, 有効: true, ファイル名: '売上テスト.pdf' };
const category = { 文書分類ID: '売上伝票', 文書分類名: '売上伝票', 有効: true, プリンター: null };
const stamp = Object.fromEntries(['F文書内容','F発行','F印刷'].map(key => [key, { 件数: 1, 最終更新日時: 'a' }]));
const state = { F発行: '稼働中', F印刷: '停止中' };
let requests = [], submitted, printerOffline = false, issued = false;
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
    if (path.startsWith('/core/F文書分類/')) {
      const action = path.split('/').at(-1);
      if (action === '変更') {
        category.プリンター = route.request().postDataJSON().プリンター;
        doc.分類プリンター = category.プリンター;
      }
      data = action !== '一覧' ? category : route.request().postDataJSON().ページ
        ? { items: [category], total: 1, total_all: 1, ページ: 1, limit: 30 } : [category];
    }
    const [, kind, action] = path.match(/^\/core\/(F文書内容|F発行|F印刷)\/(.+)$/) || [];
    if (kind) {
      requests.push(path);
      if (kind === 'F文書内容' && action === '改訂一覧') {
        assert.equal(route.request().postDataJSON().文書ID, doc.文書ID);
        data = { items: [{ ...doc, 文書ID: '2'.repeat(32), タイトル: '伝票の初版', ファイル名: '初版.pdf',
          登録日時: '2026-12-10T09:00:00+09:00' }], total: 1, limit: 30, ページ: 1 };
      }
      if (action === '一覧') data = { items: [{ ...doc, 文書束ID: '3'.repeat(32), 伝票番号: 'A-01', 版数: 2 }], total: 1, limit: 30, ページ: 1, 更新情報: stamp[kind] };
      if (action === '処理一覧') {
        const items = issued && kind === 'F発行' ? [{ ID: 'issued', 文書ID: doc.文書ID, タイトル: doc.タイトル,
          状態: '発行済み', 受付日時: '2026-12-10T12:00:00+09:00', 取引先: '試験先' }] : [];
        data = { items, total: items.length, スレッド: state[kind], 更新情報: stamp[kind] };
      }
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
  const titleButton = name => page.locator('.page-title .header-actions').getByRole('button', { name, exact: true });
  const waitFor = path => page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === path);
  for (const name of ['F文書内容', 'F発行', 'F印刷']) {
    await page.goto(origin + '/C管理');
    await menu().getByRole('link', { name: new RegExp(name) }).click();
    const list = '/core/' + name + '/' + (name === 'F文書内容' ? '一覧' : '処理一覧');
    if (name === 'F文書内容') await page.getByRole('link', {name: doc.タイトル}).waitFor();
    else await page.getByText('依頼はありません。').waitFor();
    const table = page.locator('.filing-list');
    assert.equal(await table.locator('thead th').first().evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(55, 71, 79)');
    assert.equal(await table.locator('.table-footer .pager').count(), 1);
    const n = requests.filter(x => x === list).length;
    const checked = waitFor('/core/' + name + '/更新確認');
    await page.clock.fastForward(15001); await checked;
    assert.equal(requests.filter(x => x === list).length, n);
    stamp[name].最終更新日時 = 'b';
    const refreshed = waitFor(list);
    await page.clock.fastForward(15001); await refreshed;
    assert.equal(requests.filter(x => x === list).length, n + 1);
    const limit = page.getByRole('checkbox', { name: '件数制限' });
    const inactive = page.getByRole('checkbox', { name: '無効も表示' });
    assert.equal(await limit.isChecked(), true);
    assert.equal(await inactive.isChecked(), false);
    const [unlimited] = await Promise.all([waitFor(list), limit.uncheck()]);
    assert.equal(unlimited.request().postDataJSON().件数制限, false);
    const [withInactive] = await Promise.all([waitFor(list), inactive.check()]);
    assert.equal(withInactive.request().postDataJSON().無効も表示, true);
    const label = page.locator('.filing-search-panel .detail-label').first();
    assert.equal(await label.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(225, 245, 254)');
    const columnFilter = page.locator('.filing-list thead .filter-input').filter({ visible: true });
    assert.ok(await columnFilter.count() >= 5);
    const filter = table.getByRole('textbox', { name: name === 'F文書内容' ? 'タイトルフィルタ' : '文書フィルタ', exact: true });
    const [filtered] = await Promise.all([waitFor(list), filter.fill('越ページ')]);
    assert.deepEqual(filtered.request().postDataJSON().列フィルタ, { タイトル: '越ページ' });
    await Promise.all([waitFor(list), filter.clear()]);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.locator('.filing-search-panel').evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    await page.setViewportSize({ width: 1280, height: 900 });
    if (name !== 'F文書内容') {
      await page.getByLabel('状態', { exact: true }).selectOption('待機');
      await page.getByRole('textbox', { name: 'キーワード' }).fill('検索試験');
      const [searched] = await Promise.all([waitFor(list), page.getByRole('button', { name: '再検索' }).click()]);
      assert.deepEqual(searched.request().postDataJSON(), { 状態: '待機', キーワード: '検索試験', 件数制限: false, 無効も表示: true, 列フィルタ: {}, ページ: 1 });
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
  assert.equal(submitted.確認先, '帳票専用');
  assert.equal(submitted.部数, 2);
  assert.equal(submitted.文書ID, doc.文書ID);
  await page.goto(origin + '/C管理');
  await menu().getByRole('link', { name: /F文書分類/ }).click();
  const master = page.locator('.filing-list');
  assert.equal(await master.locator('thead th').first().evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(55, 71, 79)');
  const categoryFilter = master.getByRole('textbox', { name: '文書分類名フィルタ' });
  const [categoryFiltered] = await Promise.all([waitFor('/core/F文書分類/一覧'), categoryFilter.fill('売上')]);
  assert.deepEqual(categoryFiltered.request().postDataJSON().列フィルタ, { 文書分類名: '売上' });
  const newButton = page.getByRole('link', { name: '新規登録', exact: true });
  assert.equal(await newButton.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(40, 167, 69)');
  assert.equal(await page.getByRole('checkbox', { name: '件数制限' }).isChecked(), true);
  await page.getByRole('checkbox', { name: '無効も表示' }).check();
  await page.getByRole('link', { name: '売上伝票', exact: true }).click();
  await titleButton('戻る').waitFor();
  assert.ok(decodeURI(new URL(page.url()).searchParams.get('URL戻り先') || '').endsWith('/F文書分類/一覧'));
  await titleButton('戻る').click();
  assert.equal(await categoryFilter.inputValue(), '売上');
  assert.equal(await page.getByRole('checkbox', { name: '無効も表示' }).isChecked(), true);
  await page.getByRole('link', { name: '売上伝票', exact: true }).click();
  const categoryPrinter = page.getByLabel('プリンター', { exact: true });
  await categoryPrinter.selectOption('複合機');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await page.getByRole('cell', { name: '複合機', exact: true }).waitFor();
  assert.equal(category.プリンター, '複合機');
  assert.equal(await page.getByRole('checkbox', { name: '無効も表示' }).isChecked(), true);
  await page.getByRole('link', { name: '売上伝票', exact: true }).click();
  await page.getByLabel('プリンター', { exact: true }).selectOption('帳票専用');
  await titleButton('メニュー').click();
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  assert.equal(await page.getByLabel('プリンター', { exact: true }).inputValue(), '帳票専用');
  await titleButton('メニュー').click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await menu().waitFor();
  await menu().getByRole('link', { name: /F文書分類/ }).click();
  assert.equal(await page.getByRole('checkbox', { name: '無効も表示' }).isChecked(), false, 'メニューからの起動は初期化する');
  await titleButton('メニュー').click();
  await menu().getByRole('link', { name: /F文書内容/ }).click();
  const versions = page.getByRole('button', { name: /改訂履歴（2版）/ });
  await versions.click();
  await page.getByRole('link', { name: '伝票の初版', exact: true }).waitFor();
  assert.equal(await versions.getAttribute('aria-expanded'), 'true');
  await versions.click();
  assert.equal(await page.getByRole('link', { name: '伝票の初版', exact: true }).count(), 0);
  const keyword = page.getByPlaceholder('タイトル・ファイル名・取引先・備考・伝票番号');
  await keyword.fill('試験の絞り込み');
  await page.getByRole('button', { name: '再検索', exact: true }).click();
  await page.getByRole('link', { name: 'F印刷へ', exact: true }).click();
  await page.getByLabel('原本PDF').waitFor();
  await titleButton('戻る').click();
  assert.equal(await keyword.inputValue(), '試験の絞り込み');
  await titleButton('メニュー').click();
  issued = true;
  await menu().getByRole('link', { name: /F発行/ }).click();
  await page.getByLabel('状態', { exact: true }).selectOption('発行済み');
  await page.getByRole('textbox', { name: 'キーワード' }).fill('保存した条件');
  await Promise.all([waitFor('/core/F発行/処理一覧'), page.getByRole('button', { name: '再検索' }).click()]);
  await Promise.all([waitFor('/core/F発行/処理一覧'), page.getByRole('checkbox', { name: '件数制限' }).uncheck()]);
  await page.getByRole('link', { name: '印刷へ', exact: true }).click();
  await page.getByLabel('原本PDF').waitFor();
  await titleButton('戻る').click();
  await page.getByRole('link', { name: '印刷へ', exact: true }).waitFor();
  assert.equal(await page.getByLabel('状態', { exact: true }).inputValue(), '発行済み');
  assert.equal(await page.getByRole('textbox', { name: 'キーワード' }).inputValue(), '保存した条件');
  assert.equal(await page.getByRole('checkbox', { name: '件数制限' }).isChecked(), false);
  await titleButton('メニュー').click();
  await menu().getByRole('link', { name: /F印刷/ }).click();
  await page.getByLabel('原本PDF').selectOption(doc.文書ID);
  await page.getByText('自動印刷先：複合機（文書分類）').waitFor();
  await page.getByRole('button', { name: '印刷依頼', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText(/印刷依頼を登録しました/).waitFor();
  assert.equal(submitted.プリンター, '帳票専用');
  assert.equal(submitted.確認先, '複合機');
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
  console.log('F文書内容／F発行／F印刷：更新確認、開始・停止、分類別と既定の印刷指定、メニュー・呼出元への戻り、手動印刷 OK');
} finally {
  await browser.close();
}
