<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { consumeReturnMessage } from '../../../utils/listSessionState';
import QTable from '../../_share/qTublerFrame.vue';
import BooleanMark from '../../_share/qBooleanCheckbox.vue';
import type { Column } from '../../../types/qTubler';
import F列フィルタ入力 from '../F列フィルタ入力.vue';
import { F列フィルタ } from '../F列フィルタ';
import F一覧オプション from '../F一覧オプション.vue';
import F画面見出し from '../F画面見出し.vue';
import { F一覧遷移 } from '../F画面遷移';
import { 変更あり, 文書操作, 文書エラー } from './文書API';
import type { 一覧結果, 文書, 更新情報 } from './文書API';
import { 用紙サイズ表示 } from '../用紙サイズ';

const columns: Column[] = [
  { key: '文書伝票ID', label: '文書伝票ID', width: '125px', sortable: false },
  { key: '文書日付', label: '文書日付', width: '120px', sortable: false },
  { key: '文書分類名', label: '文書分類名', width: '128px', sortable: false },
  { key: 'タイトル', label: 'タイトル', width: '200px', sortable: false },
  { key: '取引先ID', label: '取引先ID', width: '110px', sortable: false },
  { key: '取引先名', label: '取引先名', width: '168px', sortable: false },
  { key: '金額', label: '金額', align: 'right', width: '104px', sortable: false },
  { key: '伝票番号', label: '伝票番号', width: '145px', sortable: false },
  { key: '用紙サイズ', label: '用紙サイズ', width: '110px', sortable: false },
  { key: '印刷状況', label: '印刷状況', width: '148px', sortable: false },
  { key: '登録日時', label: '登録日時', width: '175px', sortable: false },
];
const route = useRoute(), router = useRouter(), auth = useAuthStore();
const 条件 = reactive({ 文書分類ID: '', 開始日付: '', 終了日付: '', キーワード: '', 件数制限: true, 無効も表示: false });
const 表示列 = computed<Column[]>(() => 条件.無効も表示
  ? [...columns, { key: '有効', label: '有効', width: '60px', align: 'center', sortable: false }]
  : columns);
const 列 = F列フィルタ(columns.map(column => column.key), () => void 検索(1, false, false, true));
let 適用列: Record<string, string> = {};
const 結果 = ref<一覧結果>({ items: [], total: 0, limit: 30, ページ: 1 });
const ページ数 = computed(() => Math.max(1, Math.ceil(結果.value.total / 結果.value.limit)));
const エラー = ref(''), 通知 = ref(''), 読込中 = ref(false);
let 初回ページ = 1, 読込: AbortController | undefined;
let 適用条件: typeof 条件, 確認中 = false, timer: number | undefined;
const 離脱 = new AbortController();
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } =
  F一覧遷移({
    getState: () => ({ 認証利用者ID: auth.user?.利用者ID, ...条件, 列フィルタ: 列.snapshot(), ページ: 結果.value.ページ }),
    applyState: state => {
      if (!auth.user?.利用者ID || auth.user.利用者ID !== state.認証利用者ID) return;
      条件.文書分類ID = typeof state.文書分類ID === 'string' ? state.文書分類ID : '';
      for (const key of ['開始日付', '終了日付', 'キーワード'] as const) {
        if (typeof state[key] === 'string') 条件[key] = state[key];
      }
      列.restore(state.列フィルタ);
      条件.件数制限 = state.件数制限 !== false;
      条件.無効も表示 = state.無効も表示 === true;
      if (Number.isSafeInteger(state.ページ) && state.ページ > 0) 初回ページ = state.ページ;
    },
  });
const fmt = new Intl.NumberFormat('ja-JP');
const 日時書式 = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

async function 検索(ページ = 1, 自動 = false, 条件適用 = !自動, 列適用 = 条件適用) {
  if (条件適用 || !適用条件) 適用条件 = { ...条件 };
  if (列適用) 適用列 = 列.snapshot();
  const 条件値 = 適用条件;
  読込?.abort();
  const controller = new AbortController(); 読込 = controller;
  読込中.value = true;
  if (!自動) エラー.value = '';
  try {
    const data = await 文書操作<一覧結果>('一覧', { ...条件値, 列フィルタ: 適用列, ページ, 文書分類ID: 条件値.文書分類ID || null,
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
function 行を開く(row: 文書) {
  saveListSession();
  void router.push(編集先(row.文書ID));
}
onMounted(() => {
  通知.value = consumeReturnMessage(route)?.message ?? ''; resetOrRestoreListSession();
  void 検索(初回ページ); timer = window.setInterval(() => void 確認(), 15000);
});
onBeforeUnmount(() => { if (timer !== undefined) clearInterval(timer); 読込?.abort(); 離脱.abort(); });
</script>
<template>
  <div class="page-container">
    <F画面見出し title="【 F文書内容 】ファイリング" :menu="メニュー" :back="戻り先" />
    <div class="content editor-content"><section class="section">
      <p class="filing-note">ログイン中の利用者が登録した文書だけを表示します。</p>
      <form class="toolbar filing-list-toolbar" aria-label="検索条件" @submit.prevent="検索()">
        <div class="filing-search-panel">
          <div class="detail-row"><span class="detail-label">日付範囲</span>
            <span class="detail-value date-range"><input v-model="条件.開始日付" aria-label="開始日" class="detail-input" type="date">
              <span class="date-separator">〜</span><input v-model="条件.終了日付" aria-label="終了日" class="detail-input" type="date"></span>
          </div>
          <label class="detail-row"><span class="detail-label">文書分類</span>
            <span class="detail-value"><select aria-label="文書分類" v-model="条件.文書分類ID" class="detail-input"><option value="">すべて</option>
              <option v-for="value in (結果.文書分類候補 ?? [])" :key="value.文書分類ID" :value="value.文書分類ID">{{ value.文書分類名 }}{{ value.有効 ? '' : '（無効）' }}</option>
            </select></span>
          </label>
          <label class="detail-row"><span class="detail-label">キーワード</span>
            <span class="detail-value"><input aria-label="キーワード" v-model="条件.キーワード" class="detail-input" maxlength="160" placeholder="文書伝票ID・タイトル・ファイル名・取引先名・備考・伝票番号"></span>
          </label>
        </div>
        <button type="submit" class="btn btn-primary filing-search-submit" :disabled="読込中">再検索</button>
        <RouterLink class="btn btn-success filing-new" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
      </form>
      <F一覧オプション v-model:limit="条件.件数制限" v-model:inactive="条件.無効も表示" @change="検索()" />
      <p v-if="通知" role="status">{{ 通知 }}</p><p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <QTable class="filing-list" :columns="表示列" :rows="結果.items" row-key="文書ID"
        :current-page="結果.ページ" :total-pages="ページ数" :total-count="結果.total" :total-all="結果.total_all ?? 結果.total" :has-filter="結果.total_all !== undefined && 結果.total !== 結果.total_all"
        :empty-text="読込中 ? '読み込み中…' : '文書がありません。'" @page="検索($event, false, false)" @row-dblclick="行を開く">
        <template #filter="{ column }">
          <F列フィルタ入力 v-if="column.key in 列.values" :label="column.label" :value="列.values[column.key]" :options="column.key === '印刷状況' ? ['印刷済み', '印刷未確認'] : undefined"
            @change="列.change(column.key, $event)" />
        </template>
        <template #cell="{ row, column, value }">
          <RouterLink v-if="column.key === '文書伝票ID' || column.key === 'タイトル'" class="filing-record-link" :to="編集先(row.文書ID)" @click="saveListSession">{{ value || "（タイトルなし）" }}</RouterLink>
          <span v-else-if="column.key === '登録日時'">{{ value ? 日時書式.format(new Date(value)) : '' }}</span>
          <span v-else-if="column.key === '伝票番号'">{{ row.伝票キー ? '' : value }}</span>
          <span v-else-if="column.key === '金額'">{{ value == null ? '' : fmt.format(value) + '円' }}</span>
          <span v-else-if="column.key === '用紙サイズ'">{{ row.用紙サイズ ? 用紙サイズ表示(row.用紙サイズ) : '未設定' }}</span>
          <template v-else-if="column.key === '印刷状況'">
            <span v-if="row.印刷確認日時">印刷済み <small>{{ new Date(row.印刷確認日時).toLocaleString('ja-JP') }}</small></span>
            <span v-else>印刷未確認</span>
          </template>
          <BooleanMark v-else-if="column.key === '有効'" :checked="Boolean(value)" aria-label="有効状態" />
          <span v-else>{{ value }}</span>
        </template>
      </QTable>
    </section></div>
  </div>
</template>
<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F一覧共通.css"></style>
