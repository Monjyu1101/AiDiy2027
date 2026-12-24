// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';
const { text: source } = buildSync({
  entryPoints: [fileURLToPath(new URL('../host/src/arrival-effect.ts', import.meta.url))],
  format: 'esm', write: false,
}).outputFiles[0];
const { 演出初期化 } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

function terminal({ stream = true, seed = '' } = {}) {
  let clock = 0, id = 0, completed = 0, updates = 0;
  const timers = new Map(), intervals = new Set();
  const doc = {
    defaultView: {
      setTimeout(fn, delay) { timers.set(++id, { fn, at: clock + delay }); return id; },
      clearTimeout(key) { timers.delete(key); },
      setInterval() { intervals.add(++id); return id; },
      clearInterval(key) { intervals.delete(key); },
    },
    createElement() {
      return {
        style: {}, children: [], textContent: '',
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
      timers.delete(key); clock = next.at; next.fn();
    }
    clock = deadline;
  }
  const textOf = node => node.textContent + (node.children || []).map(textOf).join('');
  return {
    effect, until, rows: () => output.children[0].children.map(textOf), text: () => textOf(output.children[0]),
    updates: () => updates, done: () => completed,
    idle: () => output.children.length === 1 && !timers.size && !intervals.size,
  };
}

test('Code: 後続の短い行は長い先行行と同じ周期に始まり、表示位置は受信順', () => {
  const s = terminal();
  const first = '長'.repeat(300);
  s.effect.追加(first + '\n短い行\n');
  s.until(29); assert.deepEqual(s.rows(), []);
  s.until(30);
  assert.deepEqual(s.rows(), [first.slice(0, 27) + '\n', '短い行\n']);
  assert.equal(s.updates(), 2); // 初期表示と、2行を進めた1回。
  s.effect.追加('', true);
  s.until(100);
  assert.equal(s.text(), first + '\n短い行\n');
  assert.equal(s.done(), 1);
  assert.ok(s.idle());
});

test('Liveの通常回答も改行単位で並行表示し、従来の500ms待ちと色カーソルの終了を維持', () => {
  const s = terminal({ stream: false });
  const body = '前'.repeat(80) + '\n後ろ';
  s.effect.追加(body, true);
  s.until(499); assert.equal(s.text(), '');
  s.until(500); assert.deepEqual(s.rows(), ['前前\n', '後']);
  s.until(510); assert.equal(s.rows()[1], '後ろ'); assert.equal(s.done(), 0);
  s.until(1000); assert.equal(s.text(), body); assert.ok(s.idle());
});

test('末尾の未改行チャンクは同じアンカーへ追記し、空行と絵文字を落とさない', () => {
  const s = terminal({ seed: '既存\n' });
  s.effect.追加('1234567😀');
  s.until(30); assert.deepEqual(s.rows(), ['1234567😀']);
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
  s.until(30); assert.equal(s.rows().length, 64); assert.equal(s.done(), 0);
  s.until(160);
  assert.deepEqual(s.rows(), rows); assert.equal(s.done(), 1); assert.ok(s.idle());
});

test('会話切り替えで待機・並行描画・カーソルを止め、古い追加は無視する', () => {
  const s = terminal();
  s.effect.追加('一'.repeat(100) + '\n' + '二'.repeat(200), true);
  s.until(30); const visible = s.text();
  s.effect.停止();
  s.effect.追加('旧会話の続き\n');
  s.until(1000);
  assert.equal(s.text(), visible); assert.equal(s.done(), 0); assert.ok(s.idle());
});
