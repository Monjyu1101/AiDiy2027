<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { consumeReturnMessage } from '../../../utils/listSessionState';
import QTable from '../../_share/qTublerFrame.vue';
import type { Column } from '../../../types/qTubler';
import F画面見出し from '../F画面見出し.vue';
import { F一覧遷移 } from '../F画面遷移';
import { ブラウザーでPDFを開く, 手動印刷可, 印刷済を記録, 変更あり, 文書操作, 文書ダウンロード, 文書エラー } from './文書API';
import type { 一覧結果, 文書, 更新情報 } from './文書API';

const columns: Column[] = [
  { key: '文書日付', label: '文書日付', sortable: false },
  { key: '文書分類名', label: '文書分類', sortable: false },
  { key: 'タイトル', label: 'タイトル', sortable: false },
  { key: '取引先', label: '取引先', sortable: false },
  { key: '金額', label: '金額', align: 'right', sortable: false },
  { key: 'ファイル', label: 'ファイル', sortable: false },
  { key: '印刷状況', label: '印刷状況', sortable: false },
];
const route = useRoute(), auth = useAuthStore();
const 条件 = reactive({ 文書分類ID: '', 開始日付: '', 終了日付: '', キーワード: '', 無効も表示: false });
const 結果 = ref<一覧結果>({ items: [], total: 0, limit: 30, ページ: 1 });
const ページ数 = computed(() => Math.max(1, Math.ceil(結果.value.total / 結果.value.limit)));
const エラー = ref(''), 通知 = ref(''), 読込中 = ref(false), ダウンロード中 = ref('');
let 初回ページ = 1, 読込: AbortController | undefined;
let 適用条件: typeof 条件, 確認中 = false, timer: number | undefined;
const 文書操作中 = ref(false);
const 離脱 = new AbortController();
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } =
  F一覧遷移({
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
function 編集先(id?: string) {
  return 子画面('F文書内容編集', { モード: id ? '編集' : '新規', 文書ID: id });
}
async function ダウンロード(row: Pick<文書, '文書ID' | 'ファイル名'>) {
  if (ダウンロード中.value) return;
  ダウンロード中.value = row.文書ID; エラー.value = '';
  try { await 文書ダウンロード(row, 離脱.signal); }
  catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, 'ファイルを取得できませんでした。'); }
  finally { ダウンロード中.value = ''; }
}
async function 手動印刷(id: string) {
  if (文書操作中.value) return;
  文書操作中.value = true; エラー.value = ''; 通知.value = '';
  try {
    if (await ブラウザーでPDFを開く(id, 離脱.signal)) {
      通知.value = '別タブのPDFから印刷し、完了後に「印刷済みを記録」を押してください。';
    }
  } catch (e) { if (!離脱.signal.aborted) エラー.value = 文書エラー(e, '原本PDFを開けませんでした。'); }
  finally { 文書操作中.value = false; }
}
async function 印刷確認(row: Pick<文書, '文書ID' | 'タイトル'>) {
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
    <F画面見出し title="【 F文書内容 】ファイリング" :menu="メニュー" :back="戻り先" />
    <div class="content editor-content"><section class="section">
      <p>ログイン中の利用者が登録した文書だけを表示します。</p>
      <form class="toolbar filing-list-toolbar" @submit.prevent="検索()">
        <div class="filing-toolbar-fields">
        <label class="filing-search-field"><span class="filing-search-label">文書分類</span> <select v-model="条件.文書分類ID" aria-label="文書分類" class="detail-input"><option value="">すべて</option>
          <option v-for="value in (結果.文書分類候補 ?? [])" :key="value.文書分類ID" :value="value.文書分類ID">{{ value.文書分類名 }}{{ value.有効 ? '' : '（無効）' }}</option></select></label>
        <label class="filing-search-field"><span class="filing-search-label">開始日</span> <input v-model="条件.開始日付" class="detail-input" type="date"></label>
        <label class="filing-search-field"><span class="filing-search-label">終了日</span> <input v-model="条件.終了日付" class="detail-input" type="date"></label>
        <label class="filing-search-field"><span class="filing-search-label">キーワード</span> <input v-model="条件.キーワード" class="detail-input" maxlength="160" placeholder="タイトル・ファイル名・取引先・備考"></label>
        <button class="btn btn-primary" :disabled="読込中">検索</button>
        </div>
        <RouterLink class="btn btn-success filing-new" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
      </form>
      <div class="filing-table-options">
        <label class="filing-checkbox"><input v-model="条件.無効も表示" type="checkbox"> 無効も表示</label>
      </div>
      <p v-if="通知" role="status">{{ 通知 }}</p><p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <QTable class="filing-list" :columns="columns" :rows="結果.items" row-key="文書ID"
        :current-page="結果.ページ" :total-pages="ページ数" :total-count="結果.total" :total-all="結果.total"
        :empty-text="読込中 ? '読み込み中…' : '文書がありません。'" @page="検索($event)">
        <template #cell="{ row, column, value }">
          <template v-if="column.key === 'タイトル'">
            <RouterLink class="filing-record-link" :to="編集先(row.文書ID)" @click="saveListSession">{{ value }}</RouterLink>
            <span v-if="!row.有効">（無効）</span>
          </template>
          <span v-else-if="column.key === '金額'">{{ value == null ? '' : fmt.format(value) + '円' }}</span>
          <div v-else-if="column.key === 'ファイル'" class="filing-cell-actions">
            <button type="button" class="btn btn-secondary" :disabled="!!ダウンロード中" @click="ダウンロード({ 文書ID: row.文書ID, ファイル名: row.ファイル名 })">{{ row.ファイル名 }}</button>
            <template v-if="手動印刷可({ 有効: row.有効, ファイル名: row.ファイル名 })">
              <button type="button" class="btn btn-secondary" :disabled="文書操作中" @click="手動印刷(row.文書ID)">ブラウザーで印刷</button>
              <RouterLink class="btn btn-secondary" :to="子画面('F印刷一覧', { 文書ID: row.文書ID })" @click="saveListSession">F印刷へ</RouterLink>
            </template>
          </div>
          <div v-else-if="column.key === '印刷状況'" class="filing-cell-actions">
            <span v-if="row.印刷確認日時">印刷済み <small>{{ new Date(row.印刷確認日時).toLocaleString('ja-JP') }}</small></span>
            <template v-else><span>印刷未確認</span>
              <button v-if="row.有効" type="button" class="btn btn-secondary" :disabled="文書操作中" @click="印刷確認({ 文書ID: row.文書ID, タイトル: row.タイトル })">印刷済みを記録</button>
            </template>
          </div>
          <span v-else>{{ value }}</span>
        </template>
      </QTable>
    </section></div>
  </div>
</template>
<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F一覧共通.css"></style>
