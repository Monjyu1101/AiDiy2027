// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
const { text: source } = buildSync({
  entryPoints: [fileURLToPath(new URL('../host/src/arrival-effect.ts', import.meta.url))],
  format: 'esm', write: false,
}).outputFiles[0];
const { 演出初期化, 速度設定 } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

function terminal({ stream = true, seed = '' } = {}) {
  let clock = 0, id = 0, completed = 0, updates = 0;
  const timers = new Map(), intervals = new Set();
  const doc = {
    defaultView: {
      setTimeout(fn, delay) { timers.set(++id, { fn, at: clock + delay }); return id; },
      clearTimeout(key) { timers.delete(key); },
      setInterval(fn, delay) {
        timers.set(++id, { fn, at: clock + delay, period: delay }); intervals.add(id); return id;
      },
      clearInterval(key) { intervals.delete(key); timers.delete(key); },
    },
    createElement() {
      return {
        style: {}, children: [], textContent: '', setAttribute() {},
        append(...nodes) { this.children.push(...nodes); for (const node of nodes) node.parent = this; },
        replaceChildren(...nodes) { this.children.length = 0; this.append(...nodes); },
        remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); },
      };
    },
    createTextNode(data) { return { textContent: data, appendData(part) { this.textContent += part; } }; },
  };
  const output = doc.createElement(); output.ownerDocument = doc;
  const effect = 演出初期化(output, { カーソル色: '#00ffff', isStream: stream, 初期文字列: seed,
    完了: () => completed++, 表示更新: () => updates++ });
  function until(deadline) {
    while (timers.size) {
      const [key, next] = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (next.at > deadline) break;
      timers.delete(key); clock = next.at;
      if (next.period) timers.set(key, { ...next, at: clock + next.period });
      next.fn();
    }
    clock = deadline;
  }
  const textOf = node => node.textContent + (node.children || []).map(textOf).join('');
  return {
    effect, until, rows: () => output.children[0].children.map(textOf), text: () => textOf(output.children[0]),
    updates: () => updates, done: () => completed,
    cursors: () => output.children[0].children.flatMap(row =>
      row.children.filter(node => node.className === 'terminal-cursor').map(node => node.style.backgroundColor)),
    idle: () => output.children.length === 1 && !timers.size && !intervals.size,
  };
}

const web = readFileSync(new URL('../../frontend_web/src/components/AiDiy/compornents/AIコード.vue', import.meta.url), 'utf8');
const webPace = runInNewContext(web.match(/const 速度設定 = [\s\S]*?^};/m)[0]
  .replaceAll(': number', '').replaceAll(': boolean', '') + '\n速度設定;');

test('Web版 AIコード.vue と同じ間隔・受信サイズ別の文字送り', () => {
  for (const stream of [true, false]) for (const length of [1, 8, 49, 50, 80, 200, 1000]) {
    const { interval, batch } = webPace(length, stream);
    assert.deepEqual(速度設定(length, stream), { interval, batch });
  }
});

test('ストリームの長い1行は120文字なら12文字ずつ進む', () => {
  const s = terminal(), body = '字'.repeat(120);
  s.effect.追加(body, true);
  s.until(30); assert.equal(s.text(), body.slice(0, 12));
  s.until(32); assert.equal(s.text(), body.slice(0, 24));
  s.until(47); assert.equal(s.text(), body.slice(0, 108)); assert.equal(s.done(), 0);
  s.until(48); assert.equal(s.text(), body); assert.equal(s.done(), 1);
});

test('Code: 同じ周期に複数行とカーソルが出て、全体の完了時刻はWeb版と同じ', () => {
  const s = terminal(), long = '長'.repeat(300), short = '短'.repeat(20);
  const body = long + '\n' + short + '\n';
  const { interval, batch } = webPace(body.length, true);
  const doneAt = 30 + (Math.ceil(body.length / batch) - 1) * interval;
  s.effect.追加(body, true);
  s.until(29); assert.deepEqual(s.rows(), []);
  s.until(30);
  assert.equal(s.rows().join('').length, batch);
  assert.match(s.rows()[0], /^長+\n$/); assert.match(s.rows()[1], /^短+\n$/);
  assert.deepEqual(s.cursors(), ['#00ffff', '#00ffff']);
  assert.equal(s.updates(), 2);
  s.until(34); assert.equal(s.rows()[1], short + '\n'); assert.deepEqual(s.cursors(), ['#00ffff']);
  s.until(doneAt - 1); assert.equal(s.done(), 0);
  s.until(doneAt); assert.equal(s.text(), body); assert.equal(s.done(), 1); assert.ok(s.idle());
});

test('Live: 500ms待ち、並行したカーソルの点滅、Web版と同じ全体の完了時刻', () => {
  const s = terminal({ stream: false });
  const body = '前'.repeat(80) + '\n' + '後'.repeat(30);
  const { interval, batch } = webPace(body.length, false);
  const doneAt = 500 + (Math.ceil(body.length / batch) - 1) * interval;
  s.effect.追加(body, true);
  s.until(499); assert.equal(s.text(), '');
  s.until(500); assert.deepEqual(s.rows(), ['前\n', '後']);
  assert.deepEqual(s.cursors(), ['transparent', 'transparent']);
  s.until(600); assert.deepEqual(s.cursors(), ['#00ffff', '#00ffff']);
  s.until(doneAt - 1); assert.equal(s.done(), 0);
  s.until(doneAt); assert.equal(s.text(), body); assert.ok(s.idle());
});

test('小さな受信が連続しても、行数を掛けた速度で飛ばさない', () => {
  const s = terminal();
  const line = '短'.repeat(24) + '\n';
  for (let i = 0; i < 30; i++) s.effect.追加(line);
  s.effect.追加('', true);
  s.until(30);
  assert.equal(s.rows().length, 4);
  assert.equal(s.text().length, webPace(line.length, true).batch);
  assert.equal(s.cursors().length, 4);
  s.until(600); assert.equal(s.text(), line.repeat(30)); assert.ok(s.idle());
});

test('同じ長さの50行を順に流し、50行目がそろう周期で完了する', () => {
  const s = terminal();
  const rows = Array.from({ length: 50 }, (_, i) => `${String(i + 1).padStart(2, '0')} ${'文'.repeat(36)}\n`);
  for (const row of rows) s.effect.追加(row);
  s.effect.追加('', true);
  const { interval, batch } = webPace(rows[0].length, true);
  const doneAt = 30 + (Math.ceil(rows[0].length / batch) * rows.length - 1) * interval;
  s.until(30); assert.equal(s.cursors().length, 4);
  s.until(42); assert.ok(s.rows().length > 4 && s.rows().length < 50);
  s.until(100); assert.equal(s.cursors().length, 50); assert.equal(s.done(), 0);
  s.until(doneAt - 1); assert.equal(s.done(), 0); assert.notEqual(s.rows().at(-1), rows.at(-1));
  s.until(doneAt); assert.deepEqual(s.rows(), rows); assert.equal(s.done(), 1); assert.ok(s.idle());
});

test('末尾の未改行チャンクは同じアンカーへ追記し、空行と絵文字を落とさない', () => {
  const s = terminal({ seed: '既存\n' });
  s.effect.追加('1234567😀');
  s.until(30); assert.deepEqual(s.rows(), ['1234567']);
  s.until(32); assert.deepEqual(s.rows(), ['1234567😀']);
  s.effect.追加('続き\n\n終', true);
  s.until(100);
  assert.deepEqual(s.rows(), ['1234567😀続き\n', '\n', '終']);
  assert.equal(s.text(), '既存\n1234567😀続き\n\n終');
  assert.equal(s.done(), 1); assert.ok(s.idle());
});

test('2,300行の同時到着でもアンカーを小分けに確保し、待ち行列の詰め直しで順序を壊さない', () => {
  const s = terminal();
  const rows = Array.from({ length: 2300 }, (_, i) => `行 ${i} ${'文'.repeat(80)}\n`);
  rows.forEach(row => s.effect.追加(row));
  s.effect.追加('', true);
  s.until(30); assert.ok(s.rows().length > 4 && s.rows().length < 2300); assert.equal(s.done(), 0);
  s.until(60000);
  assert.deepEqual(s.rows(), rows); assert.equal(s.done(), 1); assert.ok(s.idle());
});

test('会話切り替えで待機・並行描画・カーソルを止め、古い追加は無視する', () => {
  const s = terminal();
  s.effect.追加('一'.repeat(100) + '\n' + '二'.repeat(200), true);
  s.until(30); const visible = s.text();
  s.effect.停止();
  s.effect.追加('旧会話の続き\n');
  s.until(1000);
  assert.equal(s.text(), visible); assert.equal(s.done(), 0); assert.deepEqual(s.cursors(), []); assert.ok(s.idle());
});
