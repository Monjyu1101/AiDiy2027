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
const doc = { 文書ID: 'a'.repeat(32), タイトル: '売上テスト', 文書日付: '2026-12-10', 採番ID: 'T商品売上', 伝票番号: 'HO00000008',
  文書分類ID: '売上伝票', 分類プリンター: null, 有効: true, ファイル名: '売上テスト.pdf',
  原本ファイル名: '日付：20261222,T101：サンプル得意先,金額：37950円,T商品売上：HO00000008,作成,' + 'a'.repeat(32) + '.pdf' };
const category = { 文書分類ID: '売上伝票', 文書分類名: '売上伝票', 有効: true, プリンター: null };
const stamp = Object.fromEntries(['F文書内容','F文書発行','F文書印刷'].map(key => [key, { 件数: 1, 最終更新日時: 'a' }]));
const state = { F文書発行: '稼働中', F文書印刷: '停止中' };
let requests = [], submitted, issueSubmission, printerOffline = false, issued = false, issuedForPrint = false;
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
    const [, kind, action] = path.match(/^\/core\/(F文書内容|F文書発行|F文書印刷)\/(.+)$/) || [];
    if (kind) {
      requests.push(path);
      if (kind === 'F文書内容' && action === '取得') data = doc;
      if (kind === 'F文書内容' && action === '一覧') {
        const latest = { ...doc, 文書束ID: '3'.repeat(32), 伝票番号: 'A-01', 登録日時: '2026-12-10T09:00:00Z' };
        const items = [latest];
        if (route.request().postDataJSON().無効も表示) items.push({ ...latest, 文書ID: '2'.repeat(32),
          タイトル: '伝票の初版', ファイル名: '初版.pdf', 有効: false, 登録日時: '2026-12-10T08:00:00Z' });
        data = { items, total: items.length, limit: 30, ページ: 1, 更新情報: stamp[kind] };
      }
      if (action === '処理一覧') {
        const items = issued && kind === 'F文書発行' ? [{ ID: 'issued', 有効: true, 採番ID: doc.採番ID, 伝票番号: doc.伝票番号, 文書ID: doc.文書ID, タイトル: doc.タイトル,
          状態: '発行済み', 受付日時: '2026-12-10T12:00:00+09:00', 取引先名: '試験先' }] : [];
        if (kind === 'F文書印刷' && issuedForPrint && !submitted) items.push({ ID: 'pdf:' + doc.文書ID,
          文書ID: doc.文書ID, タイトル: doc.タイトル, 状態: '印刷未依頼', 有効: true, 原本行: true, 受付日時: '2026-12-10T12:00:00+09:00' });
        data = { items, total: items.length, スレッド: state[kind], 更新情報: stamp[kind] };
      }
      if (action === '更新確認') data = { ...stamp[kind], スレッド: state[kind] };
      if (action === 'PDF候補') data = issuedForPrint ? [doc] : [];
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
        if (kind === 'F文書印刷' && control.操作 === '開始') assert.equal(control.プリンター, '帳票専用');
        state[kind] = control.操作 === '開始' ? '稼働中' : '停止中';
        data = state[kind];
      }
      if (kind === 'F文書印刷' && action === '登録') submitted = route.request().postDataJSON();
      if (kind === 'F文書発行' && action === '売上登録') issueSubmission = route.request().postDataJSON();
    }
    return route.fulfill({ json: { status: 'OK', message: '', data } });
  });
  const menu = () => page.getByRole('region', { name: /F文書ファイリング/ });
  const titleButton = name => page.locator('.page-title .header-actions').getByRole('button', { name, exact: true });
  const waitFor = path => page.waitForResponse(r => decodeURI(new URL(r.url()).pathname) === path);
  async function assertSearchLayout(name) {
    const search = page.getByRole('form', { name: '検索条件' });
    await search.waitFor();
    if (name === 'F文書内容') {
      assert.deepEqual(await search.locator('.detail-label').allTextContents(), ['日付範囲', '文書分類', 'キーワード']);
    } else if (name === 'F文書印刷') {
      assert.deepEqual(await search.locator('.detail-label').allTextContents(), ['状態', 'キーワード']);
    }
    for (const width of [1920, 768, 640, 360]) {
      await page.setViewportSize({ width, height: 900 });
      const dims = await search.evaluate(node => {
        const rect = element => {
          const r = element.getBoundingClientRect();
          return { x: r.x, right: r.right, top: r.top, bottom: r.bottom, height: r.height };
        };
        return { outer: rect(node), overflow: node.scrollWidth > node.clientWidth + 1,
          rows: Array.from(node.querySelectorAll('.detail-row'), row => ({
            label: rect(row.querySelector('.detail-label')), value: rect(row.querySelector('.detail-value')),
            inputs: Array.from(row.querySelectorAll('.detail-input'), rect),
          })),
          submit: rect(node.querySelector('.filing-search-submit')),
          fresh: node.querySelector('.filing-new') ? rect(node.querySelector('.filing-new')) : null,
        };
      });
      const near = (a, b) => assert.ok(Math.abs(a - b) <= 1, name + ' at ' + width + ': ' + a + ' / ' + b);
      assert.equal(dims.overflow, false, name + ' at ' + width);
      near(dims.outer.x, dims.rows[0]?.label.x ?? dims.submit.x);
      for (const row of dims.rows) {
        near(row.label.top, row.value.top);
        near(row.label.bottom, row.value.bottom);
        near(row.label.right, row.value.x);
        near(row.value.x, dims.rows[0].value.x);
        near(row.value.right, dims.rows[0].value.right);
        for (const input of row.inputs) {
          near(input.height, 28);
          assert.ok(input.x >= row.value.x && input.right <= row.value.right);
        }
      }
      if (dims.rows.length && width > 760) near(dims.submit.bottom, dims.rows.at(-1).value.bottom);
      else near(dims.submit.x, dims.outer.x);
      if (dims.fresh) near(dims.fresh.right, dims.outer.right);
      if (name === 'F文書内容') {
        const dates = dims.rows[0].inputs;
        if (width <= 390) near(dates[0].x, dates[1].x);
        else near(dates[0].top, dates[1].top);
      }
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  }
  async function assertTableLayout(name) {
    const table = page.locator('.filing-list table');
    await page.setViewportSize({ width: 1920, height: 900 });
    const widths = await table.locator('thead tr').first().locator('th').evaluateAll(cells =>
      cells.map(cell => ({
        actual: cell.getBoundingClientRect().width,
        expected: Number.parseFloat(cell.style.width),
        dummy: cell.classList.contains('dummy-column'),
      })));
    assert.equal(widths.at(-1).dummy, true, name);
    assert.ok(widths.at(-1).actual > (name === 'F文書分類' ? 650 : 30), name + ': 右側の余白');
    for (const { actual, expected } of widths.slice(0, -1)) {
      assert.ok(Number.isFinite(expected) && actual >= expected - 1 && actual <= expected + 25,
        name + ': 実列の幅 ' + actual + ' / ' + expected);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const scrollArea = page.locator('.filing-list .table-container');
    assert.ok(await scrollArea.evaluate(node => node.getBoundingClientRect().right <= window.innerWidth + 1), name);
    await page.setViewportSize({ width: 1280, height: 900 });
  }
  for (const name of ['F文書内容', 'F文書発行', 'F文書印刷']) {
    await page.goto(origin + '/F文書');
    await menu().waitFor();
    const rows = await menu().locator('.menu-row').evaluateAll(rows =>
      rows.map(r => Array.from(r.querySelectorAll('.menu-card-title'), t => t.lastChild.textContent.trim())));
    assert.deepEqual(rows, [['F文書内容','F文書印刷'], ['F文書分類','F文書発行']]);
    await menu().getByRole('link', { name: new RegExp(name) }).click();
    const list = '/core/' + name + '/' + (name === 'F文書内容' ? '一覧' : '処理一覧');
    if (name === 'F文書内容') await page.getByRole('link', {name: doc.タイトル}).waitFor();
    else await page.getByText('依頼はありません。').waitFor();
    await assertSearchLayout(name);
    await assertTableLayout(name);
    const table = page.locator('.filing-list');
    assert.equal((await table.locator('thead tr').first().locator('th').nth(name === 'F文書内容' ? 3 : 1).innerText()).trim(), 'タイトル');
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
    const filter = table.getByRole('textbox', { name: 'タイトルフィルタ', exact: true });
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
      assert.deepEqual(searched.request().postDataJSON(), { 状態: '待機', キーワード: '検索試験', 件数制限: false, 無効も表示: true, 列フィルタ: {}, ページ: 1,
        ...(name === 'F文書印刷' ? { 採番ID: '', 伝票番号: '' } : {}) });
      if (name === 'F文書印刷') {
        assert.equal(await page.getByLabel('伝票キー', {exact:true}).count(), 0);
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
  assert.equal(await page.getByRole('option', { name: doc.タイトル, exact: true }).count(), 0);
  issuedForPrint = true;
  stamp.F文書印刷 = { 件数: 1, 最終更新日時: 'new-pdf' };
  await page.clock.fastForward(15001);
  const unqueued = page.locator('.filing-list tbody tr').filter({ hasText: '印刷未依頼' });
  await unqueued.getByText(doc.タイトル, { exact: true }).waitFor();
  assert.equal(await page.getByLabel('原本PDF').count(), 0);
  assert.equal(await page.getByRole('spinbutton', { name: '部数' }).count(), 0);
  assert.equal(submitted, undefined, '発行済みPDFの表示だけでは印刷依頼を登録しない');
  await page.getByLabel('プリンター', { exact: true }).selectOption('帳票専用');
  await unqueued.getByRole('button', { name: '原本を選択' }).click();
  await page.getByRole('dialog', { name: '印刷設定' }).waitFor();
  assert.equal(await page.getByLabel('原本PDF').inputValue(), doc.文書ID);
  await page.getByRole('spinbutton', { name: '部数' }).fill('2');
  await page.getByRole('button', { name: '印刷依頼', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText(/印刷依頼を登録しました/).waitFor();
  assert.equal(submitted.プリンター, '帳票専用');
  assert.equal(submitted.確認先, '帳票専用');
  assert.equal(submitted.部数, 2);
  assert.equal(submitted.文書ID, doc.文書ID);
  await page.goto(origin + '/F文書');
  await menu().getByRole('link', { name: /F文書分類/ }).click();
  await assertSearchLayout('F文書分類');
  await assertTableLayout('F文書分類');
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
  const headers = page.locator('.filing-list thead tr').first().locator('th:not(.dummy-column)');
  const oldLink = page.getByRole('link', { name: '伝票の初版', exact: true });
  const includeInactive = page.getByRole('checkbox', { name: '無効も表示' });
  await page.getByText('2026/12/10 18:00:00', { exact: true }).waitFor();
  assert.equal((await headers.last().innerText()).trim(), '登録日時');
  assert.equal(await oldLink.count(), 0);
  await includeInactive.check();
  await oldLink.waitFor();
  assert.deepEqual((await headers.allTextContents()).slice(-2).map(s => s.trim()), ['登録日時', '有効']);
  const oldRow = page.getByRole('row').filter({ has: oldLink });
  await oldRow.getByText('2026/12/10 17:00:00', { exact: true }).waitFor();
  assert.equal(await oldRow.locator('[aria-label="有効状態"]').getAttribute('aria-checked'), 'false');
  assert.equal(await page.getByRole('button', { name: /改訂履歴/ }).count(), 0);
  assert.equal(await page.getByText('初版.pdf', { exact: true }).count(), 0);
  await includeInactive.uncheck();
  await oldLink.waitFor({ state: 'detached' });
  const keyword = page.getByPlaceholder('文書伝票ID・タイトル・ファイル名・取引先名・備考・伝票番号');
  await keyword.fill('試験の絞り込み');
  await page.getByRole('button', { name: '再検索', exact: true }).click();
  await page.getByRole('link', { name: doc.タイトル, exact: true }).click();
  const filename = page.getByTitle(doc.原本ファイル名, { exact: true });
  await filename.waitFor();
  assert.equal(await filename.textContent(), doc.原本ファイル名);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await filename.evaluate(el => el.scrollWidth > el.clientWidth &&
      getComputedStyle(el).textOverflow === 'ellipsis' && el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1));
  }
  const [linked] = await Promise.all([waitFor('/core/F文書印刷/処理一覧'), page.getByRole('button', { name: '印刷', exact: true }).click()]);
  for (const field of ['採番ID', '伝票番号']) {
    assert.equal(linked.request().postDataJSON()[field], doc[field]);
    assert.equal(new URL(page.url()).searchParams.get(field), doc[field]);
  }
  assert.equal(await page.getByLabel('伝票キー', {exact:true}).inputValue(), 'T商品売上：HO00000008');
  assert.deepEqual(await page.locator('.filing-search-panel .detail-label').allTextContents(), ['状態', 'キーワード', '伝票キー']);
  assert.equal(linked.request().postDataJSON().文書ID, doc.文書ID);
  const settings = page.getByRole('button', { name: '印刷設定', exact: true });
  await settings.waitFor();
  assert.equal(await page.getByLabel('原本PDF').count(), 0);
  await settings.click();
  await page.getByRole('option', { name: doc.タイトル, exact: true }).waitFor({ state: 'attached' });
  assert.equal(await page.getByLabel('原本PDF').inputValue(), doc.文書ID);
  await page.getByRole('button', { name: '閉じる', exact: true }).click();
  await titleButton('戻る').click();
  await page.getByRole('button', { name: '一覧に戻る', exact: true }).click();
  assert.equal(await keyword.inputValue(), '試験の絞り込み');
  await titleButton('メニュー').click();
  issued = true;
  await menu().getByRole('link', { name: /F文書発行/ }).click();
  await page.getByLabel('売上伝票ID', { exact: true }).fill('HO00000001');
  await Promise.all([waitFor('/core/F文書発行/売上登録'),
    page.getByRole('button', { name: 'PDF文書発行', exact: true }).click()]);
  await page.getByText('PDF文書発行依頼を登録しました。').waitFor();
  assert.equal(issueSubmission.印刷依頼, false);
  assert.equal(issueSubmission.売上伝票ID, 'HO00000001');
  assert.match(issueSubmission.依頼ID, /^[0-9a-f]{32}$/);
  assert.equal(await page.getByRole('dialog').count(), 0);
  assert.equal(await page.getByRole('combobox', { name: '用紙サイズ', exact: true }).count(), 0);
  await page.getByLabel('状態', { exact: true }).selectOption('発行済み');
  await page.getByRole('textbox', { name: 'キーワード' }).fill('保存した条件');
  await Promise.all([waitFor('/core/F文書発行/処理一覧'), page.getByRole('button', { name: '再検索' }).click()]);
  await Promise.all([waitFor('/core/F文書発行/処理一覧'), page.getByRole('checkbox', { name: '件数制限' }).uncheck()]);
  await page.getByRole('link', { name: '印刷へ', exact: true }).click();
  await settings.waitFor();
  assert.equal(await page.getByLabel('原本PDF').count(), 0);
  await titleButton('戻る').click();
  await page.getByRole('link', { name: '印刷へ', exact: true }).waitFor();
  assert.equal(await page.getByLabel('状態', { exact: true }).inputValue(), '発行済み');
  assert.equal(await page.getByRole('textbox', { name: 'キーワード' }).inputValue(), '保存した条件');
  assert.equal(await page.getByRole('checkbox', { name: '件数制限' }).isChecked(), false);
  await titleButton('メニュー').click();
  await menu().getByRole('link', { name: /F文書印刷/ }).click();
  await settings.click();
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
  const before = requests.filter(x => x === '/core/F文書印刷/登録').length;
  await settings.click();
  await page.getByRole('button', { name: 'ブラウザーで印刷' }).click();
  await page.waitForFunction(() => document.body.dataset.manualPdf === 'application/pdf %PDF-');
  assert.equal(requests.filter(x => x === '/core/F文書印刷/登録').length, before);
  console.log('F文書内容／F文書発行／F文書印刷：更新確認、開始・停止、分類別と既定の印刷指定、メニュー・呼出元への戻り、手動印刷 OK');
} finally {
  await browser.close();
}
