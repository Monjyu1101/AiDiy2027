<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { consumeReturnMessage, useListSessionState } from '../../../utils/listSessionState';
import { 画面遷移先 } from '../../../utils/画面遷移先';
import { ブラウザーでPDFを開く, 手動印刷可, 印刷済を記録, 変更あり, 文書操作, 文書ダウンロード, 文書エラー } from './文書API';
import type { 一覧結果, 文書, 更新情報 } from './文書API';

const route = useRoute(), router = useRouter(), auth = useAuthStore();
const 条件 = reactive({ 文書分類ID: '', 開始日付: '', 終了日付: '', キーワード: '', 無効も表示: false });
const 結果 = ref<一覧結果>({ items: [], total: 0, limit: 30, ページ: 1 });
const ページ数 = computed(() => Math.max(1, Math.ceil(結果.value.total / 結果.value.limit)));
const エラー = ref(''), 通知 = ref(''), 読込中 = ref(false), ダウンロード中 = ref('');
let 初回ページ = 1, 読込: AbortController | undefined;
let 適用条件: typeof 条件, 確認中 = false, timer: number | undefined;
const 文書操作中 = ref(false);
const 離脱 = new AbortController();
const { URLメニュー, URL戻り先, 現在URL戻り先, saveListSession, resetOrRestoreListSession } =
  useListSessionState(route, router, {
    getState: () => ({ 認証利用者ID: auth.user?.利用者ID, ...条件, ページ: 結果.value.ページ }),
    applyState: state => {
      if (!auth.user?.利用者ID || auth.user.利用者ID !== state.認証利用者ID) return;
      条件.文書分類ID = typeof state.文書分類ID === 'string' ? state.文書分類ID : '';
      for (const key of ['開始日付', '終了日付', 'キーワード'] as const) {
        if (typeof state[key] === 'string') 条件[key] = state[key];
      }
      条件.無効も表示 = state.無効も表示 === true;
      if (Number.isSafeInteger(state.ページ) && state.ページ > 0) 初回ページ = state.ページ;
    },
  });
const メニュー = computed(() => 画面遷移先(router, URLメニュー.value) || '/C管理');
const 戻り先 = computed(() => 画面遷移先(router, URL戻り先.value));
const fmt = new Intl.NumberFormat('ja-JP');

async function 検索(ページ = 1, 自動 = false) {
  if (!自動 || !適用条件) 適用条件 = { ...条件 };
  const 条件値 = 適用条件;
  読込?.abort();
  const controller = new AbortController(); 読込 = controller;
  読込中.value = true;
  if (!自動) エラー.value = '';
  try {
    const data = await 文書操作<一覧結果>('一覧', { ...条件値, ページ, 文書分類ID: 条件値.文書分類ID || null,
      開始日付: 条件値.開始日付 || null, 終了日付: 条件値.終了日付 || null }, controller.signal);
    if (!controller.signal.aborted) 結果.value = data;
  } catch (e) {
    if (!controller.signal.aborted && !自動) エラー.value = 文書エラー(e, '文書を検索できませんでした。');
  } finally { if (!controller.signal.aborted) 読込中.value = false; }
}
async function 確認() {
  if (確認中 || 読込中.value || document.hidden) return;
  確認中 = true;
  const 前回読込 = 読込;
  try {
    const stamp = await 文書操作<更新情報>('更新確認', {}, 離脱.signal);
    if (!離脱.signal.aborted && 前回読込 === 読込 && 変更あり(結果.value.更新情報, stamp)) {
      await 検索(結果.value.ページ, true);
    }
  } catch { /* 一時的な通信エラーでは一覧を消さない */ }
  finally { 確認中 = false; }
}
function 編集先(row?: 文書) {
  return { name: 'F文書内容編集', query: { 文書ID: row?.文書ID, URLメニュー: メニュー.value, URL戻り先: 現在URL戻り先.value } };
}
async function ダウンロード(row: 文書) {
  if (ダウンロード中.value) return;
  ダウンロード中.value = row.文書ID; エラー.value = '';
  try { await 文書ダウンロード(row, 離脱.signal); }
  catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, 'ファイルを取得できませんでした。'); }
  finally { ダウンロード中.value = ''; }
}
async function 手動印刷(row: 文書) {
  if (文書操作中.value) return;
  文書操作中.value = true; エラー.value = ''; 通知.value = '';
  try {
    if (await ブラウザーでPDFを開く(row.文書ID, 離脱.signal)) {
      通知.value = '別タブのPDFから印刷し、完了後に「印刷済みを記録」を押してください。';
    }
  } catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, '原本PDFを開けませんでした。'); }
  finally { 文書操作中.value = false; }
}
async function 印刷確認(row: 文書) {
  if (文書操作中.value) return;
  文書操作中.value = true; エラー.value = '';
  try {
    const data = await 印刷済を記録(row, 離脱.signal);
    if (data) {
      const current = 結果.value.items.find(item => item.文書ID === data.文書ID);
      if (current) current.印刷確認日時 = data.印刷確認日時;
      通知.value = '印刷済みを記録しました。';
    }
  } catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, '印刷確認を登録できませんでした。'); }
  finally { 文書操作中.value = false; }
}
onMounted(() => {
  resetOrRestoreListSession(); 通知.value = consumeReturnMessage(route)?.message ?? '';
  void 検索(初回ページ); timer = window.setInterval(() => void 確認(), 15000);
});
onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer); 読込?.abort(); 離脱.abort(); });
</script>
<template>
  <div class="page-container">
    <h2 class="page-title"><span class="title-text">【 F文書内容 】ファイリング</span>
      <span class="header-actions">
        <RouterLink class="btn-menu" :to="メニュー">メニュー</RouterLink>
        <RouterLink v-if="戻り先 && 戻り先 !== メニュー" class="btn-return" :to="戻り先">戻る</RouterLink>
      </span>
    </h2>
    <div class="content"><section class="section">
      <p>ログイン中の利用者が登録した文書だけを表示します。</p>
      <form class="toolbar file-toolbar" @submit.prevent="検索()">
        <label>文書分類 <select v-model="条件.文書分類ID" aria-label="文書分類" class="detail-input"><option value="">すべて</option>
          <option v-for="value in (結果.文書分類候補 ?? [])" :key="value.文書分類ID" :value="value.文書分類ID">{{ value.文書分類名 }}{{ value.有効 ? '' : '（無効）' }}</option></select></label>
        <label>開始日 <input v-model="条件.開始日付" class="detail-input" type="date"></label>
        <label>終了日 <input v-model="条件.終了日付" class="detail-input" type="date"></label>
        <label>キーワード <input v-model="条件.キーワード" class="detail-input" maxlength="160" placeholder="タイトル・ファイル名・取引先・備考"></label>
        <label><input v-model="条件.無効も表示" type="checkbox">無効も表示</label>
        <button class="btn btn-primary" :disabled="読込中">検索</button>
        <RouterLink class="btn btn-primary" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
      </form>
      <p v-if="通知" role="status">{{ 通知 }}</p><p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <div class="file-table">
        <table>
          <thead><tr><th>文書日付</th><th>文書分類</th><th>タイトル</th><th>取引先</th><th>金額</th><th>ファイル</th><th>印刷状況</th></tr></thead>
          <tbody><tr v-for="row in 結果.items" :key="row.文書ID">
            <td>{{ row.文書日付 }}</td><td>{{ row.文書分類名 }}</td>
            <td><RouterLink :to="編集先(row)" @click="saveListSession">{{ row.タイトル }}</RouterLink> <span v-if="!row.有効">（無効）</span></td>
            <td>{{ row.取引先 }}</td><td class="amount">{{ row.金額 == null ? '' : fmt.format(row.金額) + '円' }}</td>
            <td><button type="button" class="btn btn-secondary" :disabled="!!ダウンロード中" @click="ダウンロード(row)">{{ row.ファイル名 }}</button>
              <template v-if="手動印刷可(row)">
                <button type="button" class="btn btn-secondary" :disabled="文書操作中" @click="手動印刷(row)">ブラウザーで印刷</button>
                <RouterLink class="btn btn-secondary" :to="{name:'F印刷一覧', query:{文書ID:row.文書ID}}">F印刷へ</RouterLink>
              </template>
            </td>
            <td>
              <span v-if="row.印刷確認日時">印刷済み <small>{{ new Date(row.印刷確認日時).toLocaleString('ja-JP') }}</small></span>
              <template v-else><span>印刷未確認</span>
                <button v-if="row.有効" type="button" class="btn btn-secondary" :disabled="文書操作中" @click="印刷確認(row)">印刷済みを記録</button>
              </template>
            </td>
          </tr></tbody>
        </table>
        <p v-if="読込中 || !結果.items.length" class="empty" role="status">{{ 読込中 ? '読込中…' : '文書がありません。' }}</p>
      </div>
      <nav class="toolbar" aria-label="一覧のページ">
        <button type="button" class="btn btn-secondary" :disabled="読込中 || 結果.ページ <= 1" @click="検索(結果.ページ - 1)">前へ</button>
        <span>{{ 結果.ページ }} / {{ ページ数 }}（{{ 結果.total }}件）</span>
        <button type="button" class="btn btn-secondary" :disabled="読込中 || 結果.ページ >= ページ数" @click="検索(結果.ページ + 1)">次へ</button>
      </nav>
    </section></div>
  </div>
</template>
<style scoped>
.file-toolbar { flex-wrap: wrap; }
.file-toolbar label { display: inline-flex; align-items: center; gap: .4rem; }
.file-table { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; border: 1px solid #c9d4df; padding: .45rem; overflow-wrap: anywhere; }
th { background: #d8e7f0; }
.amount { text-align: right; white-space: nowrap; }
.empty { min-height: 10rem; display: grid; place-items: center; }
</style>
