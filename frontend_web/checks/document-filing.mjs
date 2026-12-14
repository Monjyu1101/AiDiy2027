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
const docClasses = ['開発資料','領収書','納品書','売上伝票'].map(x => ({ 文書分類ID: x, 文書分類名: x, 有効: true }));
let record, search, updateCount = 0, confirmed = 0, queued = 0, downloaded = false, analyzed = 0;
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
    if (path === '/core/F文書印刷/登録') ++queued;
    if (path === '/core/F文書印刷/PDF候補') data = [record];
    if (path === '/core/F文書印刷/プリンター') data = ['検証プリンター'];
    if (path === '/core/F文書印刷/処理一覧') data = { items: [], total: 0, スレッド: '停止中' };
    if (path === '/core/F文書分類/一覧') data = route.request().postDataJSON().ページ
      ? { items: docClasses, total: docClasses.length, total_all: docClasses.length, ページ: 1, limit: 30 } : docClasses;
    if (path === '/core/F文書分類/登録') {
      data = { 文書分類ID: 'F-123456789012345678901234', 文書分類名: route.request().postDataJSON().文書分類名, 有効: true };
      docClasses.push(data);
    }
    if (path === '/core/F文書分類/取得') data = docClasses.find(row => row.文書分類ID === route.request().postDataJSON().文書分類ID);
    if (path === '/core/F文書分類/変更') {
      const patch = route.request().postDataJSON();
      data = docClasses.find(row => row.文書分類ID === patch.文書分類ID);
      Object.assign(data, patch);
    }
    if (path.startsWith('/core/F文書内容/')) {
      const body = route.request().postDataJSON();
      if (path.endsWith('/解析設定')) data = { モデル: 'freeai_chat/test-vision' };
      if (path.endsWith('/AI解析')) {
        ++analyzed;
        assert.equal(body.形式, 'pdf');
        assert.equal(body.モデル, 'freeai_chat/test-vision');
        assert.deepEqual(Buffer.from(body.ファイル内容, 'base64'), sample);
        data = { 文書分類ID: '領収書', 文書日付: '2026-12-10', 取引先: 'テスト商店', 伝票番号: 'INV-001', 金額: 0 };
      }
      if (path.endsWith('/一覧')) {
        search = body;
        const items = record && (record.有効 || body.無効も表示) ? [record] : [];
        data = { items, total: items.length, limit: 30, ページ: 1 };
      }
      if (path.endsWith('/登録')) {
        const { ファイル内容, ...meta } = body;
        assert.deepEqual(Buffer.from(ファイル内容, 'base64'), sample);
        assert.equal(meta.文書分類ID, '領収書');
        assert.equal(meta.金額, 0);
        assert.equal(meta.伝票番号, 'INV-001');
        assert.equal(meta.ファイル名, '領収書.pdf');
        record = { ...meta, 文書分類名: '領収書', 文書ID: 'a'.repeat(32), 有効: true, バイト数: sample.length, 登録日時: '2026-12-10T12:00:00Z', 更新日時: '2026-12-10T12:00:00Z', 登録利用者ID: 'owner', 登録利用者名: '検証利用者', 登録端末ID: '端末A', 更新利用者ID: 'editor', 更新端末ID: '端末B' };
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
  await page.goto(origin + '/F文書');
  await page.getByRole('region', { name: /F文書ファイリング/ }).getByRole('link', { name: /F文書分類/ }).click();
  await page.getByRole('link', { name: '新規登録' }).click();
  await page.getByRole('heading', { name: '【 F文書分類 】新規登録' }).waitFor();
  const contentTab = page.getByRole('button', { name: '内容', exact: true });
  const otherTab = page.getByRole('button', { name: 'その他', exact: true });
  const categoryState = page.getByRole('checkbox', { name: '有効の切り替え' });
  assert.equal(await contentTab.getAttribute('aria-pressed'), 'true');
  assert.equal(await categoryState.count(), 0);
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), true);
  assert.equal(await categoryState.isDisabled(), true, '新規は常に有効');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === '文書分類名');
  await page.getByLabel('文書分類名', { exact: true }).fill('見積書');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.getByRole('link', { name: '見積書', exact: true }).click();
  await page.getByRole('heading', { name: '【 F文書分類 】編集' }).waitFor();
  const category = page.getByLabel('文書分類名', { exact: true });
  await category.fill('見積書保管');
  const printer = page.getByLabel('プリンター', { exact: true });
  await printer.selectOption('検証プリンター');
  await otherTab.click();
  assert.equal(await category.count(), 0);
  await page.locator('.valid-checkbox-label').click();
  assert.equal(await categoryState.isChecked(), false);
  await contentTab.click();
  assert.equal(await category.inputValue(), '見積書保管');
  assert.equal(await printer.inputValue(), '検証プリンター');
  await otherTab.click();
  await page.getByRole('button', { name: '更新', exact: true }).click();
  const updatedCategory = page.getByRole('link', { name: '見積書保管', exact: true });
  await updatedCategory.click();
  await category.waitFor();
  assert.equal(await contentTab.getAttribute('aria-pressed'), 'true');
  assert.equal(await printer.inputValue(), '検証プリンター');
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), false, '更新で無効化を保存');
  await page.locator('.valid-checkbox-label').click();
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await updatedCategory.waitFor();
  await page.getByRole('link', { name: '売上伝票', exact: true }).click();
  await otherTab.click();
  assert.equal(await categoryState.isDisabled(), true, '売上伝票分類は無効化不可');
  await page.getByRole('button', { name: '一覧に戻る', exact: true }).click();
  await updatedCategory.waitFor();
  await page.goto(origin + '/F文書');
  await page.getByRole('region', { name: /F文書ファイリング/ }).getByRole('link', { name: /F文書内容/ }).click();
  await page.getByText('文書がありません。').waitFor();
  await page.getByRole('link', { name: '新規登録' }).click();
  await page.getByRole('heading', { name: '【 F文書内容 】新規登録' }).waitFor();
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), true);
  assert.equal(await categoryState.isDisabled(), true);
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'タイトル');
  const date = page.getByLabel('文書日付', { exact: true });
  assert.equal(await date.locator('..').evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(255, 255, 255)');
  assert.equal(await page.getByRole('button', { name: '登録', exact: true }).evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(40, 167, 69)');
  await page.getByRole('option', { name: '見積書保管', exact: true }).waitFor({ state: 'attached' });
  await page.getByLabel('文書分類', { exact: true }).selectOption('領収書');
  assert.equal(await page.getByLabel('文書分類', { exact: true }).inputValue(), '領収書');
  const camera = page.getByLabel('カメラで撮影');
  assert.equal(await camera.getAttribute('capture'), 'environment');
  const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD0sAAAAASUVORK5CYII=', 'base64');
  await camera.setInputFiles({name:'撮影.png', mimeType:'image/png', buffer:photo});
  await page.getByAltText('取り込んだ原本のプレビュー').waitFor();
  assert.equal(analyzed, 0);
  await page.getByLabel('登録ファイル').setInputFiles({ name: '領収書.pdf', mimeType: 'application/pdf', buffer: sample });
  assert.equal(analyzed, 0);
  await page.getByRole('button', { name: 'AI解析', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText('テスト商店', { exact: true }).waitFor();
  assert.equal(record, undefined);
  assert.equal(await page.getByLabel('金額（円）').inputValue(), '');
  await page.getByRole('button', { name: '候補を反映' }).click();
  assert.equal(await page.getByLabel('金額（円）').inputValue(), '0');
  assert.equal(analyzed, 1);
  await page.getByLabel('タイトル', { exact: true }).fill('領収書の見本');
  await page.getByLabel('金額（円）').fill('0');
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.getByText('文書を登録しました。').waitFor();
  await page.getByRole('link', { name: '領収書の見本' }).waitFor();
  await page.getByLabel('キーワード').fill('領収書');
  const searched = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書内容/一覧');
  await page.getByRole('button', { name: '再検索', exact: true }).click();
  await searched;
  await page.getByRole('cell', { name: '領収書', exact: true }).dblclick();
  await page.getByLabel('タイトル', { exact: true }).fill('領収書を整理');
  const editAmount = page.getByLabel('金額（円）');
  await editAmount.fill('1234567');
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), true);
  assert.ok(await page.getByLabel('登録日時', { exact: true }).inputValue());
  assert.equal(await page.getByLabel('登録利用者', { exact: true }).inputValue(), '検証利用者 (owner)');
  assert.equal(await page.getByLabel('更新利用者', { exact: true }).inputValue(), 'editor');
  assert.equal(await page.getByLabel('登録端末', { exact: true }).inputValue(), '端末A');
  assert.equal(await page.getByLabel('更新端末', { exact: true }).inputValue(), '端末B');
  await contentTab.click();
  assert.equal(await editAmount.inputValue(), '1,234,567');
  await editAmount.focus();
  await page.waitForFunction(() => {
    const input = document.activeElement;
    return input.value === '1234567' && input.selectionStart === 0 && input.selectionEnd === 7;
  });
  await editAmount.press('6');
  assert.equal(await editAmount.inputValue(), '6');
  await otherTab.click();
  await page.locator('.valid-checkbox-label').click();
  assert.equal(await categoryState.isChecked(), false);
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await page.getByText('文書情報を更新しました。').waitFor();
  await page.getByText('文書がありません。').waitFor();
  assert.equal(record.有効, false);
  assert.equal(record.金額, 6);
  assert.equal(await page.getByRole('columnheader', { name: '有効', exact: true }).count(), 0);
  const includeInactive = page.getByRole('checkbox', { name: '無効も表示' });
  await includeInactive.check();
  const validMark = page.getByRole('checkbox', { name: '有効状態', exact: true });
  await validMark.waitFor();
  assert.equal(await validMark.getAttribute('aria-checked'), 'false');
  assert.equal(search.キーワード, '領収書');
  assert.equal(updateCount, 1);
  await page.getByRole('link', { name: '領収書を整理' }).click();
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), false);
  await page.locator('.valid-checkbox-label').click();
  await page.getByRole('button', { name: '更新', exact: true }).click();
  await validMark.waitFor();
  assert.equal(await validMark.getAttribute('aria-checked'), 'true');
  assert.equal(await includeInactive.isChecked(), true);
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
  const unconfirmed = page.locator('tbody').getByText('印刷未確認', { exact: true });
  const recordPrint = page.getByRole('button', { name: '印刷済みを記録' });
  await unconfirmed.waitFor();
  await recordPrint.click();
  const cancel = page.getByRole('button', { name: 'キャンセル', exact: true });
  await cancel.click();
  await cancel.waitFor({ state: 'hidden' });
  await unconfirmed.waitFor();
  await recordPrint.click();
  await page.getByRole('button', { name: 'OK', exact: true }).waitFor();
  assert.equal(confirmed, 0, '取消後の印刷確認API呼び出し');
  assert.equal(queued, 0, '取消後の自動印刷依頼');
  console.log('F-701 印刷確認を取消後も未確認、記録・自動印刷ともに0件、再操作可能 OK');
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText('印刷済みを記録しました。').waitFor();
  assert.equal(confirmed, 1);
  await page.getByRole('link', { name: '領収書を整理' }).click();
  await page.getByRole('button', { name: 'ブラウザーで印刷' }).waitFor();
  await page.getByText(/^印刷済み /).waitFor();
  await page.getByRole('button', { name: '一覧に戻る' }).click();
  await page.getByRole('link', { name: 'F文書印刷へ' }).click();
  await page.getByText(/^印刷済み /).waitFor();
  assert.equal(queued, 0);
  console.log('F文書内容: 認証付き原本・手動印刷・F文書印刷と共通の印刷確認 OK');
  const entryURL = origin + '/Fファイリング/F文書内容/編集?文書ID=' + record.文書ID;
  for (const oldAmount of [-5, 9007199254740992]) {
    // 大きな整数はJSON受信時点で丸められる。元の値を確実に残すため変更要求に含めない。
    record.金額 = oldAmount;
    await page.goto(entryURL);
    await page.getByLabel('備考', { exact: true }).fill('備考だけを変更');
    const request = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書内容/変更');
    await page.getByRole('button', { name: '更新', exact: true }).click();
    assert.equal(Object.hasOwn((await request).postDataJSON(), '金額'), false);
    await page.waitForURL(url => decodeURI(url.pathname) === '/Fファイリング/F文書内容/一覧');
    assert.equal(record.金額, oldAmount);
  }
  await page.goto(entryURL);
  await page.getByLabel('金額（円）').fill('');
  const clearRequest = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書内容/変更');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  assert.equal((await clearRequest).postDataJSON().金額, null);
  await page.waitForURL(url => decodeURI(url.pathname) === '/Fファイリング/F文書内容/一覧');
  assert.equal(record.金額, null);
  console.log('F文書内容: 復元金額の再送なし・明示消去を確認');
} finally {
  await browser.close();
}
