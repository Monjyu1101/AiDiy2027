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
const { 演出初期化, 速度設定, メッセージ演出管理 } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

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
      requestAnimationFrame(fn) { return this.setTimeout(fn, 16); },
      cancelAnimationFrame(key) { this.clearTimeout(key); },
    },
    createElement() {
      return {
        style: {}, children: [], textContent: '', setAttribute(key,value) { this[key]=value; },
        append(...nodes) { this.children.push(...nodes); for (const node of nodes) node.parent = this; },
        replaceChildren(...nodes) { this.children.length = 0; this.append(...nodes); },
        remove() { this.parent.children.splice(this.parent.children.indexOf(this), 1); },
      };
    },
    createTextNode(data) { return { textContent: data, get length() { return this.textContent.length; }, appendData(part) { this.textContent += part; } }; },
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
  function nodes() { return output.children[0]?.children || []; }
  function anchors() { return nodes().filter(row => row.className === 'terminal-effect-line'); }
  return {
    output, effect, until, rows: () => [
      ...(textOf(nodes()[0]).slice(seed.length).match(/[^\n]*\n|[^\n]+$/g) || []),
      ...anchors().map(textOf),
    ], text: () => textOf(output.children[0]),
    updates: () => updates, done: () => completed,
    anchorNumbers: () => anchors().map(row => +row["data-anchor-number"]),
    animatedAnchors: () => anchors().filter(row =>
      row.children.some(node => node.className === 'terminal-cursor')).map(row => +row["data-anchor-number"]),
    cursors: () => anchors().flatMap(row =>
      row.children.filter(node => node.className === 'terminal-cursor').map(node => node.style.backgroundColor)),
    timerCount: () => timers.size,
    idle: () => output.children.length === 1 && !timers.size && !intervals.size,
  };
}

const webPace = (length, stream) => stream
  ? {interval:2,batch:Math.max(8,Math.floor(length/12)+2)}
  : {interval:10,batch:Math.floor(length/50)+1};

test('Web版から引き継いだ間隔・受信サイズ別の文字送りを維持する', () => {
  for (const stream of [true, false]) for (const length of [1, 8, 49, 50, 80, 200, 1000]) {
    assert.deepEqual(速度設定(length, stream), webPace(length,stream));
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
  for (let i = 0; i < 20; i++) s.effect.追加(line);
  s.effect.追加('', true);
  s.until(30);
  assert.equal(s.rows().length, 4);
  assert.equal(s.text().length, webPace(line.length, true).batch);
  assert.equal(s.cursors().length, 4);
  s.until(600); assert.equal(s.text(), line.repeat(20)); assert.ok(s.idle());
});

test('50行なら30番まで全文表示し、31〜50番ちょうど20行だけ演出する', () => {
  const s = terminal();
  const rows = Array.from({ length: 50 }, (_, i) => `${String(i + 1).padStart(2, '0')} ${'文'.repeat(36)}\n`);
  for (const row of rows) s.effect.追加(row);
  s.effect.追加('', true);
  const { interval, batch } = webPace(rows[0].length, true);
  const doneAt = 30 + (Math.ceil(rows[0].length / batch) * 20 - 1) * interval;
  s.until(30); assert.deepEqual(s.rows().slice(0, 30), rows.slice(0, 30));
  assert.ok(s.animatedAnchors().every(id => id >= 31));
  s.until(65); assert.deepEqual(s.animatedAnchors(), Array.from({ length: 20 }, (_, i) => i + 31));
  assert.deepEqual(s.anchorNumbers(), Array.from({ length: 20 }, (_, i) => i + 31));
  s.until(doneAt - 1); assert.equal(s.done(), 0); assert.notEqual(s.rows().at(-1), rows.at(-1));
  s.until(doneAt); assert.deepEqual(s.rows(), rows); assert.equal(s.done(), 1); assert.ok(s.idle());
});

test('51番が追加されると31番は全文を出して退場し、32〜51番に入れ替わる', () => {
  const s = terminal();
  const body = '行'.repeat(80) + '\n';
  for (let i=1; i<=50; i++) s.effect.追加(body);
  s.until(65);
  assert.deepEqual(s.animatedAnchors(), Array.from({ length: 20 }, (_, i) => i+31));
  assert.notEqual(s.rows()[30], body);
  s.effect.追加(body);
  s.until(68);
  assert.equal(s.rows()[30], body);
  assert.deepEqual(s.animatedAnchors(), Array.from({ length: 20 }, (_, i) => i+32));
  assert.notEqual(s.rows()[50], body);
  s.effect.追加('', true); s.until(1000);
  assert.equal(s.text(), body.repeat(51)); assert.equal(s.done(), 1);
});

test('最新番号との差19では継続、差20で即時に残りを表示してカーソルを解除', () => {
  const s = terminal();
  const long = '旧😀'.repeat(200);
  s.effect.追加(long + '\n');
  for (let i = 2; i <= 20; i++) s.effect.追加('行'.repeat(40) + '\n');
  s.until(70);
  assert.ok(s.animatedAnchors().includes(1)); assert.notEqual(s.rows()[0], long + '\n');
  s.effect.追加('最新'.repeat(60) + '\n');
  s.until(72);
  assert.equal(s.rows()[0], long + '\n');
  assert.ok(!s.animatedAnchors().includes(1)); assert.ok(s.animatedAnchors().length <= 20);
  s.effect.追加('', true); s.until(4000);
  assert.equal(s.text(), long + '\n' + ('行'.repeat(40) + '\n').repeat(19) + '最新'.repeat(60) + '\n');
  assert.ok(s.idle());
});

test('巨大な1チャンクでも最新20行には旧行の文字数に比例した加速を残さない', () => {
  const s = terminal(), early = ('古'.repeat(200) + '\n').repeat(90), recent = ('新'.repeat(24) + '\n').repeat(20);
  s.effect.追加(early + recent, true); s.until(30);
  assert.equal(s.rows().slice(0,90).join(''), early);
  assert.equal(s.rows().slice(90).join('').length, webPace(recent.length,true).batch);
  assert.ok(s.animatedAnchors().every(id=>id>90));
  s.until(600); assert.equal(s.text(),early+recent); assert.ok(s.idle());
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

test('2,300行の一括受信でも古い行の順序を保ち、最新20行だけが進む', () => {
  const s = terminal();
  const rows = Array.from({ length: 2300 }, (_, i) => `行 ${i} ${'文'.repeat(80)}\n`);
  rows.forEach(row => s.effect.追加(row));
  s.effect.追加('', true);
  s.until(30); assert.deepEqual(s.rows().slice(0,2280), rows.slice(0,2280));
  assert.ok(s.anchorNumbers().length <= 20); assert.ok(s.animatedAnchors().every(id=>id>2280)); assert.equal(s.done(), 0);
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

test('細切れの1行と終端欠落でも描画と点滅が止まり、遅れて来た次の本文を表示できる', () => {
  const s = terminal();
  for (let i = 0; i < 1500; i++) s.effect.追加('文');
  s.until(250);
  assert.equal(s.text(), '文'.repeat(1500));
  assert.equal(s.done(), 0);
  assert.equal(s.timerCount(), 0);
  s.effect.追加('😀の次\n', true);
  s.until(500);
  assert.equal(s.text(), '文'.repeat(1500) + '😀の次\n');
  assert.equal(s.done(), 1);
  assert.ok(s.idle());
});

test('描画前に届いた本文と終端を保ち、停止した発言は遅れても再生成しない', () => {
  const s = terminal();
  s.effect.停止();
  let updates = 0;
  const mounts = [];
  const display = メッセージ演出管理({
    描画後: fn => mounts.push(fn), 表示先: () => s.output, 表示更新: () => updates++,
  });
  display.準備('取消', '#fff', true);
  display.追加('取消', '出してはいけない', false);
  display.停止();
  mounts.shift()();
  assert.equal(s.timerCount(), 0);
  display.準備('新規', '#fff', true);
  display.追加('新規', '最初\n', false);
  display.追加('新規', '最後', true);
  mounts.shift()();
  s.until(120);
  assert.equal(s.text(), '最初\n最後');
  assert.ok(updates > 0);
  assert.ok(s.idle());
});
