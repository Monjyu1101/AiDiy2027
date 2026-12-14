// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const admin = { 利用者ID: 'owner', 利用者名: '検証利用者', 権限ID: '1' };
const salesPath = '/Tトラン/T商品売上/編集';
const sales = { 売上伝票ID: 'S001', 売上日: '2026-12-14', 売上備考: '保存済み', 有効: true,
  明細一覧: [{ 明細SEQ: 1, 商品ID: 'P1', 売上数量: 2, 単価: '100.00', 税率区分ID: 1 }] };
const key = 'a'.repeat(32);
const document = { 文書ID: key, 文書分類ID: '開発資料', 文書日付: '2026-12-14', タイトル: '保存済み資料', 備考: '', 有効: true };
const categories = [{ 文書分類ID: '開発資料', 文書分類名: '開発資料', 有効: true }];
const folder = '/synthetic/project';
const rules = { プロジェクトパス: folder, 更新版: 'fixture', 文字列: [{ id: '1', ラベル: 'test', 文字数: 8, 無効: false }] };

const editorPaths = [];
const routerDir = new URL('../src/router/', import.meta.url);
for (const file of readdirSync(routerDir).filter(name => /^(?:apps|core)Router\.ts$/.test(name))) {
  const source = readFileSync(new URL(file, routerDir), 'utf8');
  editorPaths.push(...Array.from(source.matchAll(/path: '([^']+\/編集)'/g), m => m[1]));
}
const useCDP = Boolean(process.env.AIDIY_TEST_CDP);
const browser = useCDP ? await chromium.connectOverCDP(process.env.AIDIY_TEST_CDP)
  : await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });

let writes = 0;
try {
  const page = useCDP ? browser.contexts()[0].pages().find(tab => tab.url() === 'about:blank') : await browser.newPage();
  assert.ok(page, 'CDPテスト用ブラウザーの空白タブが必要です');
  page.setDefaultTimeout(7000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(user => {
    // この試験の強制遷移はボタン状態だけを見る。離脱確認は各画面の別の試験で行う。
    window.addEventListener('beforeunload', event => event.stopImmediatePropagation(), { capture: true });
    localStorage.setItem('token', 'synthetic-check');
    localStorage.setItem('user', JSON.stringify(user));
  }, admin);
  await page.route(url => url.origin === origin && /^\/(?:core|apps)\//.test(url.pathname), route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = { items: [], total: 0, total_all: 0, limit: 30, ページ: 1 };
    if (/\/(?:登録|変更|削除|保存)$/.test(path)) {
      writes++;
      return route.fulfill({ json: { status: 'NG', message: '試験のため書き込みなし' } });
    }
    if (path.endsWith('/現在利用者')) data = admin;
    if (path.endsWith('/トークン更新')) data = { access_token: 'synthetic-check' };
    if (path === '/apps/T商品売上/取得') data = sales;
    if (/\/T商品(?:売上|仕入)\/税額計算$/.test(path)) {
      data = { 明細: [], 伝票税抜金額: '200', 伝票税額合計: '0', 伝票税込金額: '200' };
    }
    if (path === '/apps/M商品/一覧') data = [{ 商品ID: 'P1', 商品名: '商品', 売上単価: 100, 有効: true }];
    if (path === '/apps/T日誌/利用者候補') data = [admin];
    if (path === '/core/F文書分類/一覧') data = categories;
    if (path === '/core/F文書内容/取得') data = document;
    if (path === '/core/A保護/取得') data = rules;
    if (path === '/core/AIコア/フォルダ参照') data = { 選択パス: folder };
    if (path.endsWith('/プリンター')) data = [];
    return route.fulfill({ json: { status: 'OK', message: '', data } });
  });
  const disabled = async (save, expected) => {
    await save.waitFor({ state: 'attached' });
    await save.evaluate((button, value) => {
      if (button.disabled === value) return;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { observer.disconnect(); reject(Error('保存ボタンの状態が切り替わりません')); }, 3000);
        const observer = new MutationObserver(() => {
          if (button.disabled === value) { clearTimeout(timer); observer.disconnect(); resolve(); }
        });
        observer.observe(button, { attributes: true, attributeFilter: ['disabled'] });
      });
    }, expected);
  };
  const open = (path, query = '?モード=新規') => page.goto(origin + path + query, { waitUntil: 'domcontentloaded' });
  const save = () => page.getByRole('button', { name: /^(登録|更新)(\/発行)?$|^保存$/ });
  async function muted(element) {
    await page.waitForFunction(button => getComputedStyle(button).backgroundColor === 'rgb(229, 231, 235)',
      await element.elementHandle(), { timeout: 3000 });
  }
  const editableText = 'form input:not([readonly]):not(:disabled):is([type=text],input:not([type])), form textarea:not([readonly]):not(:disabled)';
  for (const path of editorPaths) {
    if (path === '/A保護/編集') continue;
    await open(path);
    await disabled(save(), true);
    await muted(save());
    const field = page.locator(editableText).filter({ visible: true }).first();
    const original = await field.inputValue();
    await field.focus();
    await field.blur();
    await disabled(save(), true);
    await field.fill(original + '1');
    await disabled(save(), false);
    await page.waitForFunction(button => ['rgb(40, 167, 69)', 'rgb(30, 126, 52)'].includes(getComputedStyle(button).backgroundColor),
      await save().elementHandle(), { timeout: 3000 });
    await field.fill(original);
    await disabled(save(), false);
    console.log('OK: 初期無効・入力時有効・元に戻しても有効', path);
  }

  // 保存済み売上。読込/他タブ/表示整形やEnter相当では変更扱いにしない。
  await open(salesPath, '?売上伝票ID=S001');
  const remarks = page.locator('textarea').first();
  await page.waitForFunction(() => document.querySelector('textarea')?.value === '保存済み');
  await disabled(save(), true);
  await save().hover();
  await muted(save());
  await page.getByRole('button', { name: 'その他', exact: true }).click();
  await disabled(save(), true);
  await page.getByRole('button', { name: '内容', exact: true }).click();
  await page.locator('input[inputmode=decimal]').first().focus();
  await page.locator('input[inputmode=decimal]').first().blur();
  await disabled(save(), true);
  await page.locator('form.detail-form').evaluate(form => form.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true })));
  await page.waitForTimeout(200);
  assert.equal(writes, 0);
  await page.getByRole('button', { name: '行追加' }).evaluate(button => button.click());
  await disabled(save(), false);
  await page.locator('.btn-row-delete').last().evaluate(button => button.click());
  await disabled(save(), false);
  await remarks.fill('変更');
  await Promise.all([
    page.waitForResponse(response => decodeURI(new URL(response.url()).pathname) === '/apps/T商品売上/変更', { timeout: 7000 }),
    save().evaluate(button => button.click()),
  ]);
  await disabled(save(), false);
  assert.equal(writes, 1);
  await open(salesPath, '?売上伝票ID=S001');
  await disabled(save(), true);
  console.log('OK: 売上の読込・タブ・フォーカス・行追加削除・更新失敗後の再試行・再読込');

  // ファイル登録は選択やドロップで有効になる。
  await open('/Fファイリング/F文書内容/編集');
  await disabled(save(), true);
  await page.getByLabel('登録ファイル').setInputFiles({ name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from('test') });
  await disabled(save(), false);
  await open('/Fファイリング/F文書内容/編集', '?文書ID=' + key);
  await disabled(save(), true);
  console.log('OK: F文書のファイル選択・既存文書の読込');

  await open('/A保護/編集', '');
  await page.getByRole('button', { name: 'フォルダ選択' }).click();
  await page.getByRole('button', { name: '読込', exact: true }).click();
  await disabled(save(), true);
  await muted(save());
  await page.getByLabel('ラベル 1').fill('変更');
  await disabled(save(), false);
  await page.getByLabel('ラベル 1').fill('test');
  await disabled(save(), false);
  await page.getByRole('button', { name: '読込', exact: true }).click();
  await disabled(save(), true);
  console.log('OK: A保護の読込・編集・再読込');
} finally {
  await browser.close();
}
