// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {端末貼り付け文字列, ドロップしたフルパス} from '../src/components/ターミナル/貼り付け.js';

test('右クリック貼り付け: Enter用制御文字は端末モードに従って扱う', () => {
  assert.equal(端末貼り付け文字列(null, false), '');
  const text = '日本語\r\n二行\t三列\n\x03\x1b\x7f\u009b';
  assert.equal(端末貼り付け文字列(text, false), '日本語 二行 三列');
  assert.equal(端末貼り付け文字列(text, true), '日本語\r\n二行\t三列\n');
});

test('ドロップ: フルパスだけをシェルに合わせて引用する', () => {
  const raw = ['C:\\資料\\名前.txt', "C:\\資料\\A B's.txt", '\\\\server\\share\\A B.txt',
    'fake.txt', 'C:\\資料\\Enter\r.txt', null];
  const resolver = x => { if (x === null) throw Error('no path'); return x; };
  assert.equal(ドロップしたフルパス(raw, resolver, 'powershell.exe'),
    "C:\\資料\\名前.txt 'C:\\資料\\A B''s.txt' '\\\\server\\share\\A B.txt'");
  assert.equal(ドロップしたフルパス(raw, resolver, 'cmd.exe'),
    "C:\\資料\\名前.txt \"C:\\資料\\A B's.txt\" \"\\\\server\\share\\A B.txt\"");
  assert.equal(ドロップしたフルパス(["/home/user/A B's.txt"], resolver, 'bash'),
    "'/home/user/A B'\\''s.txt'");
});

test('Term clipboard IPC: 他の窓や非前面を拒否し、許可時だけプレーンテキストを読む', () => {
  const script = readFileSync(new URL('../desktop.cjs', import.meta.url), 'utf8');
  const handler = script.match(/ipcMain\.handle\('development:term-clipboard-text',event=>\{[\s\S]*?\n \}\);/)?.[0];
  assert.ok(handler);
  let callback, reads=0;
  const context={quitting:false, ipcMain:{handle:(name, fn)=>{callback=fn;}},
    clipboard:{readText:()=>{++reads;return '貼り付け';}},trustedEvent:event=>event.record};
  vm.runInNewContext(handler, context);
  const record = (kind, focused) => ({record:{kind,window:{isFocused:()=>focused}}});
  for (const event of [{},record('term',false),record('aide',false),record('browser',true),record('viewer',true)]) {
    assert.equal(callback(event),'');
  }
  assert.equal(reads,0);
  assert.equal(callback(record('term',true)),'貼り付け');
  assert.equal(callback(record('aide',true)),'貼り付け');
  context.quitting=true;
  assert.equal(callback(record('term',true)),'');
  assert.equal(reads,2);
});
