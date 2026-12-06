// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// frontend_web の開発サーバーに対して実行する。API の値はすべて試験用。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const user = { 利用者ID: 'fixture', 利用者名: '画面試験', 権限ID: '1' };
const folder = '/fixture/project';
const secret = 'fixture-only-value';
const label = '本番DBの接続先';
const updated = '本番DBのホスト';
const decodedPath = url => decodeURI(new URL(url).pathname);
const url = (path, params = {}) => origin + path + '?' + new URLSearchParams(params);

try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 780 } });
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(err.message));
  await page.addInitScript(({ origin, user }) => {
    if (location.origin !== origin) return;
    localStorage.setItem('token', 'fixture-only');
    localStorage.setItem('user', JSON.stringify(user));
  }, { origin, user });
  let rows = [];
  let 更新版 = '';
  const 保存要求 = [];
  let nextPick = folder;
  await page.route(target => target.origin === origin && /^\/(core|apps)\//.test(target.pathname), async route => {
    const path = decodedPath(route.request().url());
    let data = { items: [], total: 0 };
    if (path.endsWith('/現在利用者')) data = user;
    if (path === '/core/AIコア/フォルダ参照') {
      data = { 選択パス: nextPick };
      nextPick = folder;
    }
    if (path.endsWith('/トークン更新')) data = { access_token: 'fixture-only' };
    if (path === '/core/A保護/取得' || path === '/core/A保護/保存') {
      const body = route.request().postDataJSON();
      assert.equal(body.プロジェクトパス, folder);
      if (path.endsWith('/保存')) {
        assert.equal(body.更新版, 更新版);
        保存要求.push(body);
        rows = body.文字列.map((row, i) => ({
          id: row.id ?? `fixture-${i}`,
          文字数: row.値 === undefined ? rows.find(existing => existing.id === row.id).文字数 : [...row.値].length,
          無効: row.無効,
          ラベル: row.ラベル,
        }));
        更新版 = String(保存要求.length);
      }
      data = { プロジェクトパス: folder, 更新版, 文字列: rows };
    }
    await route.fulfill({ json: { status: 'OK', data } });
  });

  // 実メニューの導線と直接起動時の既定値。
  await page.goto(origin + '/C管理');
  await page.getByRole('link', { name: /A保護/ }).click();
  await page.getByRole('heading', { name: /A保護/ }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('URLメニュー'), '／C管理');
  assert.equal(await page.getByRole('button', { name: '戻る', exact: true }).count(), 0);

  // 標準編集の画面幅と入力スタイルを使い、操作前後も設定値を再表示しない。
  const title = page.locator('.page-title');
  assert.equal(await title.evaluate(e => Math.round(e.getBoundingClientRect().height)), 35);
  assert.equal(await page.locator('.detail-label').first().evaluate(e => Math.round(e.getBoundingClientRect().width)), 160);
  const field = page.getByLabel('プロジェクト');
  assert.equal(await field.evaluate(e => e.readOnly), true);
  await page.getByRole('button', { name: 'フォルダ選択' }).click();
  await page.waitForFunction(path => document.querySelector('#project-folder')?.value === path, folder);
  nextPick = '';
  await page.getByRole('button', { name: 'フォルダ選択' }).click();
  await page.getByRole('button', { name: '読込', exact: true }).click();
  assert.equal(await field.inputValue(), folder);
  await page.getByRole('button', { name: /文字列追加/ }).click();
  const save = page.getByRole('button', { name: '保存', exact: true });
  assert.equal(await save.isEnabled(), false);
  await page.locator('input[type=password]').fill(secret);
  assert.equal(await save.isEnabled(), false);
  await page.getByLabel('ラベル 1').fill(label);
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.getByText('未保存の変更を破棄して移動しますか？').waitFor();
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  assert.equal(decodedPath(page.url()), '/A保護/編集');
  assert.equal(await page.locator('input[type=password]').inputValue(), secret);
  await page.getByRole('button', { name: '読込', exact: true }).click();
  await page.getByText('未保存の変更を破棄して読み込みますか？').waitFor();
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  assert.equal(await page.locator('input[type=password]').inputValue(), secret);
  await save.click();
  await page.getByText('保存しました。').waitFor();
  const saved = page.locator('#secret-0');
  assert.equal(await page.getByLabel('ラベル 1').inputValue(), label);
  assert.equal(await saved.inputValue(), `登録済み（${secret.length}文字）`);
  assert.equal(await saved.evaluate(e => e.readOnly), true);
  assert.equal(await page.locator('input[type=password]').count(), 0);
  assert.equal((await page.content()).includes(secret), false);
  assert.equal((await page.evaluate(() => JSON.stringify({ localStorage, sessionStorage, state: history.state }))).includes(secret), false);

  // モバイル幅で、入力・無効・外す・保存が横に見切れない。
  await page.setViewportSize({ width: 390, height: 700 });
  const x = await page.locator('.editor-content').evaluate(e => ({ scroll: e.scrollWidth, width: e.clientWidth }));
  assert.ok(x.scroll <= x.width, JSON.stringify(x));
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 700 });
    for (const selector of ['#label-0', '#secret-0', '#disabled-0', '.btn-danger', '.btn-success']) {
      const bounds = await page.locator(selector).boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width, selector);
    }
  }
  const disable = page.getByRole('checkbox', { name: '1行目を無効にする' });
  await page.getByLabel('ラベル 1').fill(updated);
  await disable.check();
  await save.click();
  await page.getByText('保存しました。').waitFor();
  await disable.uncheck();
  await save.click();
  await page.getByText('保存しました。').waitFor();
  await page.getByRole('button', { name: '1行目を外す' }).click();
  const removed = page.waitForResponse(response => decodedPath(response.url()) === '/core/A保護/保存');
  await save.click();
  await removed;
  await page.getByText('登録されている文字列はありません。').waitFor();
  assert.deepEqual(保存要求.map(q => q.文字列), [
    [{ ラベル: label, 値: secret, 無効: false }],
    [{ id: 'fixture-0', ラベル: updated, 無効: true }],
    [{ id: 'fixture-0', ラベル: updated, 無効: false }],
    [],
  ]);
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.waitForURL(target => decodedPath(target) === '/C管理');

  // 全角URL・クエリ保持・別のメニュー指定・無効な戻り先を実ルーターで確認。
  await page.goto(url('/A保護/編集', { URLメニュー: '／C管理', URL戻り先: '／C管理／C採番／一覧？probe＝ok' }));
  await page.getByRole('button', { name: 'フォルダ選択' }).click();
  await page.getByRole('button', { name: '読込', exact: true }).click();
  await page.getByRole('button', { name: /文字列追加/ }).click();
  await page.locator('input[type=password]').fill(secret);
  const back = page.getByRole('button', { name: '戻る', exact: true });
  await back.click();
  await page.getByRole('button', { name: 'キャンセル', exact: true }).click();
  assert.equal(decodedPath(page.url()), '/A保護/編集');
  assert.equal(await page.locator('input[type=password]').inputValue(), secret);
  await back.click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.waitForURL(target => decodedPath(target) === '/C管理/C採番/一覧' && target.searchParams.get('probe') === 'ok');
  const filter = '値？＆＝／';
  await page.goto(url('/A保護/編集', { URLメニュー: '/Tトラン', URL戻り先: '/C管理/C採番/一覧?probe=' + encodeURIComponent(filter) }));
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await page.waitForURL(target => decodedPath(target) === '/C管理/C採番/一覧' && target.searchParams.get('probe') === filter);
  await page.goto(url('/A保護/編集', { URLメニュー: '/Tトラン', URL戻り先: '//invalid.example/path' }));
  await page.getByRole('heading', { name: /A保護/ }).waitFor();
  assert.equal(await page.getByRole('button', { name: '戻る', exact: true }).count(), 0);
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.waitForURL(target => decodedPath(target) === '/Tトラン');
  await page.goto(origin + '/A保護/編集');
  await page.getByRole('button', { name: 'メニュー', exact: true }).click();
  await page.waitForURL(target => decodedPath(target) === '/C管理');

  assert.deepEqual(pageErrors, []);
  console.log('A保護: 編集様式、URL遷移、未保存確認、モバイル表示、登録・無効化・再有効化・削除を確認');
} finally {
  await browser.close();
}
