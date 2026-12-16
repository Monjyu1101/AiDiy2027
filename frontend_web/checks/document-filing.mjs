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
const requiredFields = slip => ({
  文書日付: true, タイトル: true, 取引先ID: false, 取引先名: slip, 金額: slip, 伝票番号: false, 備考: false,
});
const docClasses = ['開発資料','領収書','納品書','売上伝票'].map(x => ({
  文書分類ID: x, 文書分類名: x, 有効: true, 必須項目: requiredFields(x !== '開発資料'),
}));
const staged = new Map();
let stageSequence = 0;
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
    if (path === '/core/F文書印刷/初回登録') {
      assert.deepEqual(route.request().postDataJSON(), { 文書ID: record.文書ID });
      ++queued;
    }
    if (path === '/core/F文書印刷/登録') ++queued;
    if (path === '/core/F文書印刷/PDF候補') data = [record];
    if (path === '/core/F文書印刷/プリンター') data = ['検証プリンター'];
    if (path === '/core/F文書印刷/処理一覧') data = { items: [], total: 0, スレッド: '停止中' };
    if (path === '/core/F文書分類/一覧') data = route.request().postDataJSON().ページ
      ? { items: docClasses, total: docClasses.length, total_all: docClasses.length, ページ: 1, limit: 30 } : docClasses;
    if (path === '/core/F文書分類/登録') {
        const body = route.request().postDataJSON();
        assert.deepEqual(body.必須項目, { ...requiredFields(false), 備考: true });
        data = { ...body, 文書分類ID: 'F-123456789012345678901234', 有効: true };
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
      if (path.endsWith('/取込')) {
        const token = String(++stageSequence).padStart(32, '0');
        staged.set(token, body);
        data = { 取込ID: token };
      }
      if (path.endsWith('/取込取消')) staged.delete(body.取込ID);
      if (path.endsWith('/解析設定')) data = {
        既定プロバイダ: 'freeai_chat',
        モデル: 'freeai_chat/test-vision',
        プロバイダ: { freeai_chat: { 'test-vision': '初期モデル' }, openrt_chat: { 'vendor/vision': '選択モデル' } },
      };
      if (path.endsWith('/AI解析')) {
        ++analyzed;
        assert.equal(body.形式, 'pdf');
        assert.equal(body.モデル, analyzed === 1 ? 'openrt_chat/vendor/vision' : 'freeai_chat/test-vision');
        assert.deepEqual(Buffer.from(body.ファイル内容, 'base64'), sample);
        data = { 文書分類ID: '領収書', 文書日付: '2026-12-10', 取引先名: 'テスト商店', 伝票番号: 'INV-001', 金額: analyzed === 1 ? 34500 : 0, タイトル: 'AIの領収書', 備考: '原本の摘要' };
      }
      if (path.endsWith('/一覧')) {
        search = body;
        const items = record && (record.有効 || body.無効も表示) ? [record] : [];
        data = { items, total: items.length, limit: 30, ページ: 1 };
      }
      if (path.endsWith('/登録')) {
        const { 取込ID, ...meta } = body;
        assert.equal('ファイル内容' in body, false);
        assert.equal('ファイル名' in body, false);
        const file = staged.get(取込ID);
        assert.deepEqual(Buffer.from(file.ファイル内容, 'base64'), sample);
        assert.equal(meta.備考, '原本の摘要');
        assert.equal(meta.文書分類ID, '領収書');
        assert.equal(meta.金額, 0);
        assert.equal(meta.伝票番号, 'INV-001');
        assert.equal(file.ファイル名, '領収書.pdf');
        record = { ...meta, ファイル名: file.ファイル名, 文書伝票ID: 'FD00010007', 文書分類名: '領収書', 文書ID: 'a'.repeat(32), 有効: true, バイト数: sample.length, 登録日時: '2026-12-10T12:00:00Z', 更新日時: '2026-12-10T12:00:00Z', 登録利用者ID: 'owner', 登録利用者名: '検証利用者', 登録端末ID: '端末A', 更新利用者ID: 'editor', 更新端末ID: '端末B' };
        record.原本ファイル名 = '領収書_20261210_テスト商店_INV-001_0_作成_' + record.文書ID + '.pdf';
        data = record;
      }
      if (path.endsWith('/取得')) data = record;
      if (path.endsWith('/変更')) {
        ++updateCount;
        assert.equal('ファイル内容' in body, false);
        record = { ...record, ...body };
        data = record;
      }
      if (path.endsWith('/削除')) {
        assert.deepEqual(body, { 文書ID: record.文書ID });
        record.有効 = false;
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
        return route.fulfill({ contentType: 'application/octet-stream', body: sample,
          headers: { 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(record.タイトル + '.pdf') } });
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
  assert.equal(await page.getByRole('button', { name: '登録', exact: true }).isDisabled(), true);
  await contentTab.click();
  await page.getByLabel('文書分類名', { exact: true }).fill('見積書');
  const requiredTab = page.getByRole('button', { name: '入力必須', exact: true });
  const memoRule = page.getByRole('checkbox', { name: '備考を必須にする' });
  await requiredTab.click();
  assert.equal(await page.getByRole('checkbox', { name: '日付を必須にする' }).isChecked(), true);
  assert.equal(await page.getByRole('checkbox', { name: 'タイトルを必須にする' }).isChecked(), true);
  assert.equal(await page.getByRole('checkbox', { name: '金額を必須にする' }).isChecked(), false);
  const memoControl = memoRule.locator('..');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const ruleBox = await memoControl.boundingBox();
    const ruleMark = await memoControl.locator('.valid-checkbox-mark').evaluate(el => getComputedStyle(el).fontSize);
    await otherTab.click();
    const validControl = categoryState.locator('..');
    const validBox = await validControl.boundingBox();
    const validMark = await validControl.locator('.valid-checkbox-mark').evaluate(el => getComputedStyle(el).fontSize);
    assert.deepEqual([ruleBox.x, ruleBox.width, ruleBox.height, ruleMark],
      [validBox.x, validBox.width, validBox.height, validMark], '必須スイッチを有効欄の位置・寸法・文字サイズに合わせる');
    assert.ok(ruleBox.x + ruleBox.width <= width);
    await requiredTab.click();
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal((await memoControl.textContent()).replace(/\s/g, ''), '□任意');
  await memoControl.click();
  assert.equal((await memoControl.textContent()).replace(/\s/g, ''), '✅必須');
  assert.equal(await memoRule.isChecked(), true);
  await memoRule.focus();
  await memoRule.press('Space');
  assert.equal(await memoRule.isChecked(), false);
  await memoRule.press('Space');
  assert.equal(await memoRule.isChecked(), true);
  await page.getByRole('button', { name: '登録', exact: true }).click();
  await page.getByRole('link', { name: '見積書', exact: true }).click();
  await page.getByRole('heading', { name: '【 F文書分類 】編集' }).waitFor();
  const category = page.getByLabel('文書分類名', { exact: true });
  await requiredTab.click();
  assert.equal(await memoRule.isChecked(), true);
  await contentTab.click();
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
  const remove = page.getByRole('button', { name: '削除', exact: true });
  assert.equal(await remove.count(), 0);
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), true);
  assert.equal(await categoryState.isDisabled(), true);
  assert.equal(await page.getByRole('button', { name: '登録', exact: true }).isDisabled(), true);
  await contentTab.click();
  const date = page.getByLabel('文書日付', { exact: true });
  await date.fill('2026-12-09');
  assert.equal(await date.locator('..').evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(255, 255, 255)');
  assert.equal(await page.getByRole('button', { name: '登録', exact: true }).evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(229, 231, 235)');
  await page.getByRole('option', { name: '見積書保管', exact: true }).waitFor({ state: 'attached' });
  const documentClass = page.getByLabel('文書分類', { exact: true });
  assert.equal(await documentClass.inputValue(), '', '登録開始時は文書分類を選択しない');
  const camera = page.getByLabel('カメラで撮影');
  assert.equal(await page.getByRole('button', { name: 'AI解析', exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: '登録', exact: true }).isDisabled(), true);
  const left = await page.locator('.detail-form').boundingBox();
  const right = await page.locator('.original-column').boundingBox();
  assert.ok(left && right && right.x > left.x + left.width);
  assert.equal(await camera.getAttribute('capture'), 'environment');
  const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD0sAAAAASUVORK5CYII=', 'base64');
  await camera.setInputFiles({name:'撮影.png', mimeType:'image/png', buffer:photo});
  await page.getByAltText('取り込んだ原本のプレビュー').waitFor();
  await page.getByRole('button', { name: '画像を拡大' }).click();
  assert.equal(await page.getByLabel('画像を全体表示').innerText(), '125%');
  await page.getByLabel('画像を全体表示').click();
  assert.equal(analyzed, 0);
  await page.getByLabel('登録ファイル').setInputFiles({ name: '領収書.pdf', mimeType: 'application/pdf', buffer: sample });
  const preview = page.locator('iframe[title="原本PDFのプレビュー"]');
  await preview.waitFor();
  assert.equal(await page.getByAltText('取り込んだ原本のプレビュー').count(), 0);
  assert.equal(analyzed, 0);
  const saveDocument = page.getByRole('button', { name: '登録', exact: true });
  await saveDocument.click();
  await page.getByRole('alert').filter({ hasText: '文書分類を選択してください。' }).waitFor();
  assert.equal(record, undefined);
  const providerChoice = page.getByLabel('プロバイダ', { exact: true });
  const modelChoice = page.getByLabel('モデル', { exact: true });
  assert.equal(await providerChoice.inputValue(), 'auto');
  assert.equal(await modelChoice.inputValue(), 'auto');
  assert.equal(await modelChoice.isDisabled(), true);
  await providerChoice.selectOption('openrt_chat');
  assert.equal(await modelChoice.isEnabled(), true);
  assert.equal(await modelChoice.inputValue(), 'auto');
  assert.equal(await page.getByRole('button', { name: 'AI解析', exact: true }).isDisabled(), true);
  await modelChoice.selectOption('vendor/vision');
  const arrow = page.getByRole('button', { name: 'AI解析', exact: true });
  const [arrowBox, providerBox, modelBox] = await Promise.all([arrow.boundingBox(), providerChoice.boundingBox(), modelChoice.boundingBox()]);
  assert.ok(arrowBox.y + arrowBox.height <= providerBox.y && providerBox.y + providerBox.height <= modelBox.y);
  const analysisColumn = await page.locator('.analysis-column').boundingBox();
  assert.ok(Math.abs(arrowBox.y - analysisColumn.y - 100) < 1);
  assert.match(await arrow.evaluate(node => getComputedStyle(node).clipPath), /, 0(?:%|px) 50%,/);
  await arrow.click();
  await page.getByText(/openrt_chat\/vendor\/vision/).waitFor();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText(/読み取れた内容を反映/).waitFor();
  assert.equal(record, undefined);
  assert.equal(await page.getByLabel('取引先名', {exact:true}).inputValue(), 'テスト商店');
  assert.equal(await page.getByLabel('タイトル', {exact:true}).inputValue(), 'AIの領収書');
  assert.equal(await page.getByLabel('備考', {exact:true}).inputValue(), '原本の摘要');
  assert.equal(await page.getByLabel('金額（円）').inputValue(), '34,500');
  assert.equal(analyzed, 1);
  assert.equal(await documentClass.inputValue(), '領収書', '有効なAI分類を選択欄へ反映');
  assert.equal(await page.getByLabel('取引先名', { exact: true }).getAttribute('required'), '');
  assert.equal(await page.getByLabel('金額（円）').getAttribute('required'), '');
  const amount = page.getByLabel('金額（円）');
  await amount.fill('');
  await saveDocument.click();
  await page.getByRole('alert').filter({ hasText: '必須項目を入力してください：金額' }).waitFor();
  await amount.fill('34500');
  await documentClass.selectOption('開発資料');
  assert.equal(await amount.getAttribute('required'), null);
  await page.getByLabel('備考', {exact:true}).fill('手入力の備考');
  await page.getByLabel('登録ファイル').setInputFiles({ name: '別の原本.txt', mimeType: 'text/plain', buffer: Buffer.from('replacement') });
  await page.locator('.intake-filename').getByText('別の原本.txt', { exact: true }).waitFor();
  assert.equal(await page.getByLabel('タイトル', {exact:true}).inputValue(), '別の原本.txt');
  assert.equal(await page.getByLabel('取引先名', {exact:true}).inputValue(), '');
  assert.equal(await page.getByLabel('伝票番号', {exact:true}).inputValue(), '');
  assert.equal(await page.getByLabel('金額（円）').inputValue(), '');
  assert.equal(await date.inputValue(), '2026-12-09');
  assert.equal(await page.getByLabel('備考', {exact:true}).inputValue(), '手入力の備考');
  assert.equal(await documentClass.inputValue(), '開発資料', '原本差し替えでも手動選択を保持');
  assert.equal(analyzed, 1);

  await page.getByLabel('登録ファイル').setInputFiles({ name: '領収書.pdf', mimeType: 'application/pdf', buffer: sample });
  await preview.waitFor();
  await providerChoice.selectOption('auto');
  assert.equal(await modelChoice.inputValue(), 'auto');
  assert.equal(await modelChoice.isDisabled(), true);
  await arrow.click();
  await page.getByText(/freeai_chat\/test-vision/).waitFor();
  assert.equal(analyzed, 1);
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText(/読み取れた内容を反映/).waitFor();
  assert.equal(analyzed, 2);
  assert.equal(await documentClass.inputValue(), '開発資料', '解析で手動選択を上書きしない');
  await page.getByText('AI候補：領収書').waitFor();
  await documentClass.selectOption('領収書');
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
  await page.getByRole('columnheader', { name: '印刷状況', exact: true }).waitFor();
  await page.locator('tbody').getByText('印刷未確認', { exact: true }).waitFor();
  assert.equal(await page.getByRole('columnheader', { name: 'ファイル', exact: true }).count(), 0);
  assert.equal(await page.locator('tbody').getByRole('button', { name: /印刷|領収書\.pdf/ }).count(), 0);
  assert.equal(await page.getByRole('link', { name: 'F文書印刷へ' }).count(), 0);
  await page.getByRole('link', { name: '領収書を整理' }).click();
  await page.getByText(record.原本ファイル名, { exact: true }).waitFor();
  await preview.waitFor();
  assert.match(await preview.getAttribute('src'), /^blob:/);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const viewer = await preview.boundingBox(), form = await page.locator('.detail-form').boundingBox();
    assert.ok(viewer.x + viewer.width <= width);
    assert.ok(width > 900 ? viewer.x > form.x + form.width : viewer.y > form.y + form.height);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const toolbar = page.locator('.toolbar');
  assert.deepEqual(await toolbar.getByRole('button').allInnerTexts(), ['一覧に戻る']);
  await page.getByText('印刷未確認', { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: '印刷済みを記録' }).count(), 0);
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'ダウンロード', exact: true }).click();
  const download = await event;
  assert.equal(download.suggestedFilename(), '領収書を整理.pdf');
  assert.deepEqual(await readFile(await download.path()), sample);
  assert.equal(downloaded, true);
  const editURL = page.url();
  await page.locator('.form-buttons').getByRole('button', { name: '印刷', exact: true }).click();
  await page.getByRole('button', { name: '印刷設定' }).click();
  await page.getByRole('button', { name: 'ブラウザーで印刷' }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('文書ID'), record.文書ID);
  assert.equal(new URL(page.url()).searchParams.get('キーワード'), record.文書伝票ID);
  assert.equal(await page.getByLabel('キーワード', {exact:true}).inputValue(), record.文書伝票ID);
  assert.equal(await page.getByLabel('伝票キー', {exact:true}).count(), 0);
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
  assert.equal(queued, 1);
  const settings = page.getByRole('button', { name: '印刷設定', exact: true });
  const dialog = page.getByRole('dialog', { name: '印刷設定' });
  const unconfirmed = dialog.getByText('印刷未確認', { exact: true });
  const recordPrint = dialog.getByRole('button', { name: '印刷済みを記録' });
  await settings.click();
  await unconfirmed.waitFor();
  await recordPrint.click();
  const cancel = page.getByRole('button', { name: 'キャンセル', exact: true });
  await cancel.click();
  await cancel.waitFor({ state: 'hidden' });
  await settings.click();
  await unconfirmed.waitFor();
  await recordPrint.click();
  await page.getByRole('button', { name: 'OK', exact: true }).waitFor();
  assert.equal(confirmed, 0, '取消後の印刷確認API呼び出し');
  assert.equal(queued, 1, '取消後の自動印刷依頼');
  console.log('F-701 印刷確認を取消後も未確認、初回の印刷依頼のみ1件、再操作可能 OK');
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText('印刷済みを記録しました。').waitFor();
  assert.equal(confirmed, 1);
  await page.getByRole('button', { name: '戻る', exact: true }).click();
  await page.waitForURL(editURL);
  await toolbar.getByRole('button', { name: '再発行', exact: true }).waitFor();
  assert.equal(await page.locator('.form-buttons').getByRole('button', {name: '印刷', exact: true}).count(), 0);
  await page.getByRole('button', { name: '一覧に戻る' }).click();
  await page.locator('tbody').getByText(/^印刷済み /).waitFor();
  await page.getByRole('link', { name: '領収書を整理' }).click();
  await page.getByText(/^印刷済み /).waitFor();
  await toolbar.getByRole('button', { name: '再発行', exact: true }).click();
  await page.getByRole('button', { name: '印刷設定' }).click();
  await page.getByText(/^印刷済み /).waitFor();
  assert.equal(queued, 1);
  console.log('F文書内容: 認証付き原本・手動印刷・F文書印刷と共通の印刷確認 OK');
  const entryURL = origin + '/Fファイリング/F文書内容/編集?文書ID=' + record.文書ID;
  for (const oldAmount of [-5, 9007199254740992]) {
    // 大きな整数はJSON受信時点で丸められる。元の値を確実に残すため変更要求に含めない。
    record.金額 = oldAmount;
    await page.goto(entryURL);
    await page.getByLabel('備考', { exact: true }).fill('備考だけを変更 ' + oldAmount);
    const request = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書内容/変更');
    await page.getByRole('button', { name: '更新', exact: true }).click();
    assert.equal(Object.hasOwn((await request).postDataJSON(), '金額'), false);
    await page.waitForURL(url => decodeURI(url.pathname) === '/Fファイリング/F文書内容/一覧');
    assert.equal(record.金額, oldAmount);
  }
  docClasses.find(row => row.文書分類ID === '領収書').必須項目.金額 = false;
  await page.goto(entryURL);
  await page.getByLabel('金額（円）').fill('');
  const clearRequest = page.waitForRequest(req => decodeURI(new URL(req.url()).pathname) === '/core/F文書内容/変更');
  await page.getByRole('button', { name: '更新', exact: true }).click();
  assert.equal((await clearRequest).postDataJSON().金額, null);
  await page.waitForURL(url => decodeURI(url.pathname) === '/Fファイリング/F文書内容/一覧');
  assert.equal(record.金額, null);
  console.log('F文書内容: 復元金額の再送なし・明示消去を確認');
  await page.goto(entryURL);
  await remove.waitFor();
  assert.equal(await remove.isEnabled(), true);
  const title = page.getByLabel('タイトル', { exact: true });
  await title.fill('未保存の変更');
  await remove.click();
  await cancel.click();
  assert.equal(record.有効, true);
  assert.equal(await title.inputValue(), '未保存の変更');
  await remove.click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByText('文書を削除しました。「無効も表示」で確認できます。').waitFor();
  assert.equal(record.有効, false);
  assert.equal(record.タイトル, '領収書を整理');
  await includeInactive.check();
  await page.getByRole('link', { name: record.タイトル, exact: true }).click();
  await page.getByRole('button', { name: 'ダウンロード' }).waitFor();
  assert.equal(await remove.count(), 0);
  await otherTab.click();
  assert.equal(await categoryState.isChecked(), false);
  console.log('F文書内容: 削除取消・未保存の変更を含めない論理削除・無効文書の再表示 OK');
} finally {
  await browser.close();
}
