// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryHistory, createRouter } from 'vue-router';
import { 画面遷移先 } from '../src/utils/画面遷移先.ts';

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/C管理', name: '管理', component: {} },
    { path: '/C管理/C採番/一覧', name: '採番一覧', component: {} },
  ],
});

test('全角URLと重複クエリを既存画面の形式で解決する', () => {
  assert.equal(画面遷移先(router, ['／C管理', '/']), '/C管理');
  assert.equal(画面遷移先(router, '／C管理／C採番／一覧？probe＝ok'), '/C管理/C採番/一覧?probe=ok');
  const filter = '値？＆＝／';
  const target = '/C管理/C採番/一覧?probe=' + encodeURIComponent(filter);
  assert.equal(画面遷移先(router, target), target);
});

test('アプリ外や登録されていないページへは遷移しない', () => {
  for (const target of [undefined, '', '//invalid.example', 'https://invalid.example', '/\\invalid.example', '/no-such-path']) {
    assert.equal(画面遷移先(router, target), '', String(target));
  }
});
