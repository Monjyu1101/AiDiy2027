// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 開発サーバーへ接続し、日誌と外部祝日APIは合成データで模擬する。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const runtime = process.env.AIDIY_DOCUMENT_NODE_MODULES;
const { chromium } = require(runtime ? join(runtime, 'playwright-core') : 'playwright-core');
const browser = await chromium.launch({ channel: 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
const origin = process.env.AIDIY_WEB_TEST_URL || 'http://127.0.0.1:8090';
const user = { 利用者ID: 'guide', 利用者名: '試験利用者', 権限ID: '1' };

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(value => {
    localStorage.setItem('token', 'training-only');
    localStorage.setItem('user', JSON.stringify(value));
  }, user);
  const months = [];
  const searches = [];
  const movements = [];
  const savedVouchers = new Map();
  let 外部障害 = false;
  let 集計障害 = false;
  let 更新後 = false;
  let 全削除 = false;
  let 集計要求 = 0;
  await page.route('https://holidays-jp.github.io/**', async route => {
    assert.equal(route.request().method(), 'GET');
    assert.equal(route.request().headers().authorization, undefined);
    assert.equal(route.request().headers().referer, undefined);
    if (外部障害) await route.abort('failed');
    else await route.fulfill({ json: { '2026-11-23': '勤労感謝の日' }, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.route(url => url.origin === origin && /^\/(core|apps)\//.test(url.pathname), async route => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    let data = {};
    if (path.endsWith('/カレンダ集計')) {
      集計要求++;
      if (集計障害) {
        await route.fulfill({ status: 503, json: {} });
        return;
      }
    }
    if (path.endsWith('/現在利用者')) data = user;
    if (path.endsWith('/トークン更新')) data = { access_token: 'training-only' };
    if (path.endsWith('/一覧候補')) data = { 利用者: [user], プロジェクト: [] };
    if (path.endsWith('/一覧検索')) {
      searches.push(route.request().postDataJSON());
      data = { items: [], total: 0, limit: 1000 };
    }
    if (path === '/apps/M商品/一覧') data = { items: [
      { 商品ID: 'ITEM', 商品名: '試験商品', 単位: '個', 売上単価: '100.25', 入数: 4, 入数単価: '250.24', 換算分子: 1, 換算分母: 20, 換算単位: '袋', 仕入単価: '1000.40' },
      { 商品ID: 'ITEM0', 商品名: '入数単価なし', 単位: '本', 売上単価: 70, 入数: 2, 入数単価: 0, 換算分子: 2, 換算分母: 6, 換算単位: '箱', 仕入単価: 300 },
    ] };
    const stock = path.match(/^\/apps\/V商品(仕入|売上)\/(カレンダ集計|一覧)$/);
    if (stock) {
      const [, kind, action] = stock;
      const body = route.request().postDataJSON();
      movements.push({ kind, action, body });
      data = action === '一覧' ? { items: savedVouchers.has(kind) ? [savedVouchers.get(kind)] : [], total: Number(savedVouchers.has(kind)), limit: 1000 }
        : !全削除 && body.開始日付 === '2026-11-01' ? [
          { 日付: '2026-11-23', 伝票件数: kind === '仕入' ? 2 : 4, 明細件数: 更新後 ? 12 : kind === '仕入' ? 5 : 9 },
        ] : [];
    }
    const voucher = path.match(/^\/apps\/T商品(仕入|売上)\/登録$/);
    if (voucher) {
      const kind = voucher[1];
      const body = route.request().postDataJSON();
      const item = body.明細一覧[0];
      assert.equal(item.単価, '1.25');
      assert.equal(item[kind + '数量'], kind === '仕入' ? 60 : 3);
      if (kind === '仕入') assert.equal(item.換算数量, 3);
      assert.equal(item.金額, '2');
      savedVouchers.set(kind, {
        一覧行ID: 'fixture', [kind + '伝票ID']: 'NEW-0001', [kind + '日']: body[kind + '日'],
        商品ID: 'ITEM', 商品名: '試験商品', [kind + '数量']: item[kind + '数量'],
        ...(kind === '仕入' ? { 単位: '個', 換算数量: 3, 換算単位: '袋', 換算分子: 1, 換算分母: 20 } : {}), 明細SEQ: 1, 単価: '1.25', 金額: item.金額, 有効: true,
      });
    }
    if (path === '/apps/T日誌/カレンダ集計') {
      const body = route.request().postDataJSON();
      months.push(body);
      data = !全削除 && body.開始日付 === '2026-11-01' ? [
        { 日誌日付: '2026-11-23', プロジェクト: 'C:/第一プロジェクト', 明細件数: 更新後 ? 12 : 7 },
        { 日誌日付: '2026-11-23', プロジェクト: '', 明細件数: 0 },
        ...[4, 5].flatMap((rows, week) => Array.from({ length: rows }, (_, i) => ({
          日誌日付: week === 0 ? '2026-11-09' : '2026-11-16',
          プロジェクト: String.fromCharCode(65 + i),
          明細件数: 1,
        }))),
      ] : [];
    }
    await route.fulfill({ json: { status: 'OK', message: '', data } });
  });

  await page.goto(origin + '/Sスケジュール');
  const stockRow = page.locator('.schedule-menu-sections > .menu-row').nth(2);
  await stockRow.getByRole('link', { name: /S商品売上_カレンダ表示/ }).waitFor();
  const stockRowCards = await stockRow.getByRole('link').allTextContents();
  assert.equal(stockRowCards.length, 2);
  assert.match(stockRowCards[0], /S商品仕入_カレンダ表示/);
  assert.match(stockRowCards[1], /S商品売上_カレンダ表示/);
  await page.getByRole('link', { name: /S日誌_カレンダ表示/ }).click();
  await page.getByRole('table').waitFor();
  await page.goto(origin + '/Sスケジュール/S日誌_カレンダ表示?年月=2026-12');
  await page.getByRole('button', { name: '◀前月', exact: true }).click();
  const calendar = page.getByRole('table', { name: '2026年11月の日誌' });
  const day = calendar.getByRole('link', { name: /勤労感謝の日/ });
  await day.getByText('C:/第一プロジェクト').waitFor();
  assert.equal(await day.getByLabel('明細 7件').count(), 1);
  assert.equal(await day.getByText('プロジェクト未指定').count(), 1);
  assert.equal(await day.getByLabel('明細 0件').count(), 1);
  assert.equal(await calendar.locator('tbody .calendar-day').count(), 30);
  assert.deepEqual(months.at(-1), { 開始日付: '2026-11-01', 終了日付: '2026-11-30' });
  const checkDayHeading = async (link, holidayExpected) => {
    const layout = await link.evaluate(el => {
      const heading = el.querySelector('.day-heading').getBoundingClientRect();
      const number = el.querySelector('.day-number').getBoundingClientRect();
      const holidayLabel = el.querySelector('.holiday-name');
      const holiday = holidayLabel?.getBoundingClientRect();
      const row = el.querySelector('.project-row')?.getBoundingClientRect();
      return {
        right: Math.abs(number.right - heading.right) <= 1,
        holidayLeft: holiday ? Math.abs(holiday.left - heading.left) <= 1 : null,
        holidaySameLine: holiday ? holiday.top < number.bottom && holiday.bottom > number.top : null,
        holidayFits: holiday ? holiday.right <= number.left : null,
        contentBelow: row ? row.top >= heading.bottom : null,
        title: holidayLabel?.title ?? null,
      };
    });
    assert.equal(layout.right, true);
    assert.equal(layout.holidayLeft, holidayExpected ? true : null);
    assert.equal(layout.holidaySameLine, holidayExpected ? true : null);
    assert.equal(layout.holidayFits, holidayExpected ? true : null);
    assert.equal(layout.contentBelow, holidayExpected ? true : null);
    assert.equal(layout.title, holidayExpected ? '勤労感謝の日' : null);
  };
  await checkDayHeading(day, true);
  await checkDayHeading(calendar.getByRole('link', { name: '1日', exact: true }), false);
  const checkDayHeight = async (desktop) => {
    const metrics = async date => calendar.locator('.calendar-day').filter({
      has: page.getByText(date, { exact: true }),
    }).evaluate(el => {
      const rect = el.getBoundingClientRect();
      const rows = Array.from(el.querySelectorAll('.project-row'));
      const last = rows.at(-1)?.getBoundingClientRect();
      return { height: rect.height, rows: rows.length, fits: !last || last.bottom <= rect.bottom };
    });
    const empty = await metrics('1日');
    const four = await metrics('9日');
    const five = await metrics('16日');
    assert.deepEqual([empty.rows, four.rows, five.rows], [0, 4, 5]);
    assert.ok(empty.height <= four.height && five.height > four.height);
    assert.ok(four.fits && five.fits);
    if (desktop) assert.equal(empty.height, four.height);
  };
  await checkDayHeight(true);
  const color = selector => calendar.locator(selector).first().evaluate(el => getComputedStyle(el).backgroundColor);
  assert.equal(await color('td.saturday:not(.outside)'), 'rgb(224, 247, 250)');
  assert.equal(await color('td.sunday:not(.outside)'), 'rgb(255, 235, 238)');
  assert.equal(await color('td.holiday'), 'rgb(255, 235, 238)');
  assert.equal(await color('.project-row'), 'rgb(233, 219, 248)');
  assert.equal(await calendar.getByRole('link', { name: '1日', exact: true }).locator('.project-row').count(), 0);
  const heading = () => page.locator('.current-period').textContent();
  assert.equal(await heading(), '2026年11月 (日誌)');
  await day.click();
  await page.getByText('日誌がありません。', { exact: true }).waitFor();
  assert.deepEqual(searches.at(-1), { 開始日付: '2026-11-23', 終了日付: '2026-11-23', 件数制限: true });
  await page.getByRole('link', { name: '戻る', exact: true }).click();
  await calendar.getByText('C:/第一プロジェクト').waitFor();
  const checkLayout = async () => {
    const result = await calendar.evaluate(table => {
      const nav = table.closest('.page-container').querySelector('.navigation');
      const [prev, month, next] = [...nav.children].map(el => el.getBoundingClientRect());
      const frame = table.parentElement.getBoundingClientRect();
      return {
        left: Math.abs(prev.left - frame.left),
        right: Math.abs(next.right - frame.right),
        center: Math.abs((month.left + month.right - frame.left - frame.right) / 2),
        buttons: [...nav.querySelectorAll('button')].map(el => getComputedStyle(el).backgroundColor),
        headings: [...table.querySelectorAll('thead th')].map(el => {
          const { backgroundColor, textAlign } = getComputedStyle(el);
          return [backgroundColor, textAlign];
        }),
      };
    });
    assert.ok(result.left <= 2 && result.right <= 2 && result.center <= 2, JSON.stringify(result));
    assert.deepEqual(result.buttons, ['rgb(0, 123, 255)', 'rgb(0, 123, 255)']);
    assert.deepEqual(result.headings, Array.from({ length: 7 }, () => ['rgb(44, 62, 80)', 'center']));
  };
  await checkLayout();
  await page.getByRole('button', { name: '翌月▶', exact: true }).click();
  await page.getByRole('table', { name: '2026年12月の日誌' }).waitFor();
  assert.equal(await page.getByText('C:/第一プロジェクト').count(), 0);
  await page.getByRole('button', { name: '翌月▶', exact: true }).click();
  await page.getByRole('table', { name: '2027年01月の日誌' }).waitFor();
  assert.equal(await heading(), '2027年01月 (日誌)');
  assert.equal(await page.locator('.calendar-day').count(), 31);

  外部障害 = true;
  await page.setViewportSize({ width: 390, height: 844 });
  const failure = page.waitForEvent('requestfailed', r => r.url().includes('holidays-jp.github.io'));
  await page.goto(origin + '/Sスケジュール/S日誌_カレンダ表示?年月=2026-11');
  await failure;
  await calendar.getByText('C:/第一プロジェクト').waitFor();
  await checkLayout();
  assert.equal(await calendar.locator('.holiday').count(), 0);
  assert.equal(await page.getByRole('alert').count(), 0);
  assert.equal(await page.locator('.calendar-container').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
  await page.setViewportSize({ width: 320, height: 700 });
  await checkLayout();
  await checkDayHeight(false);
  await calendar.getByRole('link', { name: '1日', exact: true }).click();
  await page.getByText('日誌がありません。', { exact: true }).waitFor();
  assert.equal(searches.at(-1).開始日付, '2026-11-01');
  外部障害 = false;
  for (const [kind, tickets, details] of [['仕入', 2, 5], ['売上', 4, 9]]) {
    await page.goto(origin + '/Sスケジュール');
    await page.getByRole('link', { name: new RegExp(`S商品${kind}_カレンダ表示`) }).click();
    await page.getByRole('heading', { name: `【 S商品${kind}_カレンダ表示 】` }).waitFor();
    await page.goto(origin + `/Sスケジュール/S商品${kind}_カレンダ表示?年月=2026-12`);
    await page.getByRole('button', { name: '◀前月', exact: true }).click();
    const stock = page.getByRole('table', { name: `2026年11月の商品${kind}` });
    const entry = stock.getByRole('link').filter({ has: page.getByText('23日', { exact: true }) });
    await entry.getByText(`${tickets}伝票、${details}明細`, { exact: true }).waitFor();
    await entry.getByText('勤労感謝の日', { exact: true }).waitFor();
    await checkDayHeading(entry, true);
    await checkDayHeading(stock.getByRole('link', { name: '1日', exact: true }), false);
    assert.equal(await entry.locator('.project-row').count(), 1);
    assert.equal(await entry.locator('.project-row').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(233, 219, 248)');
    assert.equal(await heading(), `2026年11月 (商品${kind})`);
    assert.equal(await page.locator('.navigation').evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
    assert.equal(await stock.evaluate(el => el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1), true);
    assert.deepEqual(movements.at(-1), { kind, action: 'カレンダ集計', body: { 開始日付: '2026-11-01', 終了日付: '2026-11-30' } });
    const daily = page.waitForRequest(req => {
      const path = decodeURI(new URL(req.url()).pathname);
      return path === `/apps/V商品${kind}/一覧`;
    });
    await entry.click();
    const { 開始日付, 終了日付 } = (await daily).postDataJSON();
    assert.equal(開始日付, '2026-11-23');
    assert.equal(終了日付, 開始日付);
    await page.getByRole('button', { name: '戻る', exact: true }).click();
    await stock.getByText(`${tickets}伝票、${details}明細`, { exact: true }).waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  async function 日誌カードが最下段(menu, title, routePath) {
    await page.goto(origin + '/' + menu);
    const card = page.locator('.menu-row').getByRole('link', { name: title });
    await card.scrollIntoViewIfNeeded();
    const rows = page.locator('.schedule-menu-sections > .menu-row, .transaction-menu-sections > .menu-row');
    assert.equal(await rows.count(), 4);
    assert.equal(await rows.nth(3).getByRole('link').count(), 1);
    assert.equal(await rows.nth(3).getByRole('link', { name: title }).count(), 1);
    const bottoms = await rows.evaluateAll(elements => elements.map(el => el.getBoundingClientRect().top));
    assert.ok(bottoms.every((y, i) => i === 0 || y > bottoms[i - 1]));
    assert.equal(decodeURI(new URL(await card.getAttribute('href'), origin).pathname), routePath);
  }
  await 日誌カードが最下段('Sスケジュール', /S日誌_カレンダ表示/, '/Sスケジュール/S日誌_カレンダ表示');
  await 日誌カードが最下段('Tトラン', /T日誌/, '/Tトラン/T日誌/一覧');
  for (const [kind, short] of [['仕入', 'T入'], ['売上', 'T出']]) {
    await page.goto(origin + '/Tトラン');
    const card = page.getByRole('link', { name: new RegExp(`T商品${kind}`) });
    await card.getByText(short, { exact: true }).waitFor();
    await card.click();
    await page.getByRole('button', { name: '新規', exact: true }).click();
    const detail = page.locator('.composition-table tbody tr').first();
    await detail.locator('select option[value="ITEM"]').waitFor({state: 'attached'});
    const selector = detail.locator('select');
    const quantity = kind === '仕入' ? detail.getByRole('textbox', { name: '数量', exact: true }) : detail.locator('input[inputmode="numeric"]').first();
    const price = detail.getByRole('textbox', { name: kind === '仕入' ? '仕入単価' : '単価', exact: true });
    const amount = detail.getByRole('textbox', { name: kind === '仕入' ? '仕入金額' : '金額', exact: true });
    await selector.selectOption('ITEM');
    if (kind === '売上') {
      assert.equal(await price.inputValue(), '100.25');
      await detail.getByText('個', { exact: true }).waitFor();
      await quantity.fill('3');
      assert.equal(await amount.inputValue(), '300');
      await quantity.fill('4');
      assert.equal(await price.inputValue(), '250.24');
      await page.getByText('単価を入数単価（250.24円）に変更しました。', { exact: true }).waitFor();
      assert.equal(await amount.inputValue(), '1,000');
      await quantity.fill('3');
      assert.equal(await price.inputValue(), '100.25');
      await selector.selectOption('ITEM0');
      assert.equal(await price.inputValue(), '70.00');
      assert.equal(await amount.inputValue(), '210');
      await quantity.fill('4');
      assert.equal(await price.inputValue(), '70.00');
      await selector.selectOption('ITEM');
    }
    let quantityInput = quantity;
    if (kind === '仕入') {
      const converted = detail.getByRole('textbox', { name: '換算数量', exact: true });
      await detail.getByRole('cell', { name: '1/20', exact: true }).waitFor();
      await quantity.fill('40');
      assert.equal(await converted.inputValue(), '2');
      assert.equal(await price.inputValue(), '1,000.40');
      assert.equal(await amount.inputValue(), '2,000');
      await quantity.fill('39');
      assert.equal(await converted.inputValue(), '');
      await detail.getByRole('alert').waitFor();
      await converted.fill('3');
      assert.equal(await quantity.inputValue(), '60');
      await selector.selectOption('ITEM0');
      await detail.getByRole('cell', { name: '2/6', exact: true }).waitFor();
      await quantity.fill('6');
      assert.equal(await converted.inputValue(), '2');
      await quantity.fill('3');
      assert.equal(await converted.inputValue(), '');
      await detail.getByRole('alert').waitFor();
      await converted.fill('1');
      assert.equal(await quantity.inputValue(), '');
      await detail.getByRole('alert').waitFor();
      await converted.fill('2');
      assert.equal(await quantity.inputValue(), '6');
      await selector.selectOption('ITEM');
      quantityInput = converted;
    }
    await quantityInput.fill('2');
    await price.fill('1.50');
    assert.equal(await amount.inputValue(), '3');
    await amount.fill('2.90');
    await quantityInput.fill('3');
    assert.equal(await amount.inputValue(), '4');
    await amount.fill('2.90');
    await price.fill('1.25');
    assert.equal(await amount.inputValue(), '3');
    await amount.fill('2.95');
    await page.locator('.composition-table tfoot').getByText('2', { exact: true }).waitFor();
    await page.getByRole('button', { name: '登録', exact: true }).click();
    await page.waitForURL(url => decodeURI(url.pathname) === `/Tトラン/T商品${kind}/一覧`);
    await page.getByRole('cell', { name: '2', exact: true }).waitFor();
    await page.getByRole('cell', { name: '1.25', exact: true }).waitFor();
  }
  console.log('仕入・売上: 単価切替・金額再計算と手入力・登録後一覧 OK');
  await page.clock.install();
  async function 次回更新確認() {
    const response = page.waitForResponse(res => decodeURI(new URL(res.url()).pathname).endsWith('/カレンダ集計'));
    await page.clock.fastForward(30_000);
    await (await response).finished();
  }
  for (const [name, before, after] of [
    ['日誌', '明細 7件', '明細 12件'],
    ['商品仕入', '2伝票、5明細', '2伝票、12明細'],
    ['商品売上', '4伝票、9明細', '4伝票、12明細'],
  ]) {
    集計障害 = 更新後 = 全削除 = false;
    await page.goto(origin + `/Sスケジュール/S${name}_カレンダ表示?年月=2026-11`);
    const find = text => name === '日誌' ? page.getByLabel(text, { exact: true }) : page.getByText(text, { exact: true });
    await find(before).waitFor();
    const initialURL = page.url();
    // 変更なしのポーリングと、サービス一時停止中も最後の表示を維持。
    await 次回更新確認();
    await find(before).waitFor();
    集計障害 = true;
    await 次回更新確認();
    await find(before).waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
    集計障害 = false;
    更新後 = true;
    await 次回更新確認();
    await find(after).waitFor();
    assert.equal(page.url(), initialURL);
    全削除 = true;
    await 次回更新確認();
    await find(after).waitFor({ state: 'detached' });
    assert.equal(await page.locator('.project-row').count(), 0);
    await page.getByRole('main').getByRole('link', { name: 'メニュー', exact: true }).click();
    await page.getByRole('link', { name: /S日誌_カレンダ表示/ }).waitFor();
    const previous = 集計要求;
    await page.clock.fastForward(60_000);
    assert.equal(集計要求, previous);
  }
  console.log('月別カレンダ3画面: 30秒の変更確認・一時障害・更新・全削除・離脱後停止 OK');
  console.log('商品仕入・売上カレンダ: メニュー・月移動・異なる集計値・日別一覧と復帰 OK');
  console.log('日誌カレンダ: 月移動・集計表示・週末/祝日色・日別一覧と復帰・祝日障害時の継続 OK');
} finally {
  await browser.close();
}
