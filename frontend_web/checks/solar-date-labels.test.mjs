// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/X太陽系/index.js', import.meta.url), 'utf8')
const section = (start, end) => {
  const left = source.indexOf(start)
  const right = source.indexOf(end, left + start.length)
  assert.ok(left >= 0 && right > left, `${start} から ${end} まで`)
  return source.slice(left, right)
}

// 本体の初期日付・日付表示・軌道時刻の式を使用し、WebGLの初期化だけを避ける。
function dateFixture(iso, timezone, offsets) {
  const previousTz = process.env.TZ
  process.env.TZ = timezone
  try {
    class FixedDate extends Date {
      constructor(...args) {
        super(...(args.length ? args : [iso]))
      }
    }
    const context = { Date: FixedDate, dateLabel: {}, offsetLabel: {} }
    const update = runInNewContext(`
      ${section('const DAY_MS', 'const speedSteps')}
      ${section('const formatDate', 'const planetState')}
      ${section('const updateDateLabels', 'const setSpeedFromSlider')}
      let dayOffset = 0;
      (offset) => {
        dayOffset = offset;
        updateDateLabels();
        return [dateLabel.textContent, offsetLabel.textContent, daysFromJ2000()];
      };
    `, context)
    return offsets.map(value => Array.from(update(value)))
  } finally {
    if (previousTz === undefined) delete process.env.TZ
    else process.env.TZ = previousTz
  }
}

const labels = results => results.map(([date, offset]) => [date, offset])

test('同じ開始時刻でも今日を各ブラウザーの暦日で表示する', () => {
  const now = '2026-12-18T22:19:00Z'
  assert.deepEqual(labels(dateFixture(now, 'Asia/Tokyo', [0])), [
    ['2026年12月19日 (土)', '今日'],
  ])
  assert.deepEqual(labels(dateFixture(now, 'America/Los_Angeles', [0])), [
    ['2026年12月18日 (金)', '今日'],
  ])
})

test('半日の前後で日付と今日／前／後が同じ日を指す', () => {
  const now = '2026-12-18T22:19:00Z'
  const offsets = [-0.51, -0.5, -0.4, 0.49, 0.5, 0.51]
  assert.deepEqual(labels(dateFixture(now, 'Asia/Tokyo', offsets)), [
    ['2026年12月18日 (金)', '1日前'],
    ['2026年12月19日 (土)', '今日'],
    ['2026年12月19日 (土)', '今日'],
    ['2026年12月19日 (土)', '今日'],
    ['2026年12月20日 (日)', '1日後'],
    ['2026年12月20日 (日)', '1日後'],
  ])
  assert.deepEqual(labels(dateFixture(now, 'America/Los_Angeles', offsets)), [
    ['2026年12月17日 (木)', '1日前'],
    ['2026年12月18日 (金)', '今日'],
    ['2026年12月18日 (金)', '今日'],
    ['2026年12月18日 (金)', '今日'],
    ['2026年12月19日 (土)', '1日後'],
    ['2026年12月19日 (土)', '1日後'],
  ])
})

test('年またぎと米国の夏時間切替で暦日をずらさない', () => {
  assert.deepEqual(labels(dateFixture('2026-12-31T09:00:00Z', 'Asia/Tokyo', [0.5, 1.5])), [
    ['2027年01月01日 (金)', '1日後'],
    ['2027年01月02日 (土)', '2日後'],
  ])
  assert.deepEqual(labels(dateFixture('2026-03-08T09:00:00Z', 'America/Los_Angeles', [-1, 0, 1])), [
    ['2026年03月07日 (土)', '1日前'],
    ['2026年03月08日 (日)', '今日'],
    ['2026年03月09日 (月)', '1日後'],
  ])
})

test('表示を同日に丸めても軌道時刻は元の連続値を使う', () => {
  const [before, today, after] = dateFixture('2026-12-18T22:19:00Z', 'Asia/Tokyo', [-0.25, 0, 0.25])
  assert.deepEqual(labels([before, after]), labels([today, today]))
  assert.equal(today[2] - before[2], 0.25)
  assert.equal(after[2] - today[2], 0.25)
})
