<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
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
import { 文書分類操作, 文書エラー } from '../F文書内容/文書API';
import type { 文書分類 } from '../F文書内容/文書API';

const columns: Column[] = [
  { key: '文書分類ID', label: '文書分類ID', width: '140px', sortable: false },
  { key: '文書分類名', label: '文書分類名', width: '200px', sortable: false },
  { key: 'プリンター', label: 'プリンター', width: '240px', sortable: false },
  { key: '有効', label: '有効', width: '60px', align: 'center', sortable: false },
];
const route = useRoute(), router = useRouter(), auth = useAuthStore();
const 件数制限 = ref(true), ページ = ref(1);
const 無効も表示 = ref(false), 行 = ref<文書分類[]>([]);
const 総件数 = ref(0), 絞込件数 = ref(0), ページ件数 = ref(30);
const 表示列 = computed(() => columns.filter(column => 無効も表示.value || column.key !== '有効'));
const ページ数 = computed(() => Math.max(1, Math.ceil(絞込件数.value / ページ件数.value)));
const 列 = F列フィルタ(columns.map(column => column.key), () => void 読む());
function 表示フィルタ() {
  const filters = 列.snapshot();
  if (!無効も表示.value) delete filters.有効;
  return filters;
}
watch(無効も表示, active => { if (!active) 列.values.有効 = ''; }, { flush: 'sync' });
const 初回読込済み = ref(false), 読込中 = ref(false), エラー = ref(''), 通知 = ref('');
let reading: AbortController | undefined;
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } = F一覧遷移({
  getState: () => ({ 件数制限: 件数制限.value, 無効も表示: 無効も表示.value, ページ: ページ.value, 列フィルタ: 表示フィルタ() }),
  applyState: saved => {
    列.restore(saved.列フィルタ);
    件数制限.value = saved.件数制限 !== false; 無効も表示.value = saved.無効も表示 === true;
    if (Number.isSafeInteger(saved.ページ) && saved.ページ > 0) ページ.value = saved.ページ;
  },
});

async function 読む(reset = true) {
  if (reset) ページ.value = 1;
  reading?.abort();
  const token = new AbortController(); reading = token;
  エラー.value = ''; 読込中.value = true;
  try {
    const data = await 文書分類操作<{ items: 文書分類[]; total: number; total_all: number; ページ: number; limit: number }>('一覧',
      { 無効も表示: 無効も表示.value, 件数制限: 件数制限.value, ページ: ページ.value, 列フィルタ: 表示フィルタ() }, token.signal);
    if (!token.signal.aborted) { 行.value = data.items; ページ.value = data.ページ;
      総件数.value = data.total_all; 絞込件数.value = data.total; ページ件数.value = data.limit; 初回読込済み.value = true; }
  } catch (e) { if (!token.signal.aborted) エラー.value = 文書エラー(e, '文書分類を取得できません。'); }
  finally { if (!token.signal.aborted) 読込中.value = false; }
}
function ページ変更(page: number) { ページ.value = page; void 読む(false); }
function 編集先(id?: string) {
  return 子画面('F文書分類編集', { モード: id ? '編集' : '新規', 文書分類ID: id });
}

function 行を開く(row: 文書分類) {
  if (!auth.isAdmin) return;
  saveListSession();
  void router.push(編集先(row.文書分類ID));
}

onMounted(() => {
  resetOrRestoreListSession();
  通知.value = consumeReturnMessage(route)?.message ?? '';
  void 読む(false);
});
onBeforeUnmount(() => reading?.abort());
</script>

<template>
  <div class="page-container">
    <F画面見出し title="【 F文書分類 】一覧" :menu="メニュー" :back="戻り先" />
    <div class="content editor-content"><section class="section">
      <form class="toolbar filing-list-toolbar filing-list-toolbar--options-only" aria-label="検索条件" @submit.prevent="読む()">
        <button type="submit" class="btn btn-primary filing-search-submit" :disabled="読込中">再検索</button>
        <RouterLink v-if="auth.isAdmin" class="btn btn-success filing-new" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
      </form>
      <F一覧オプション v-model:limit="件数制限" v-model:inactive="無効も表示" @change="読む()" />
      <p v-if="通知" role="status">{{ 通知 }}</p>
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <QTable class="filing-list" :columns="表示列" :rows="行" row-key="文書分類ID" :current-page="初回読込済み ? ページ : 1" :total-pages="ページ数" @page="ページ変更" @row-dblclick="行を開く"
        :total-count="絞込件数" :total-all="総件数" :has-filter="絞込件数 !== 総件数" :empty-text="読込中 ? '読み込み中…' : '文書分類がありません。'">
        <template #filter="{ column }">
          <F列フィルタ入力 v-if="column.key in 列.values" :label="column.label" :value="列.values[column.key]" :options="column.key === '有効' ? ['有効', '無効'] : undefined"
            @change="列.change(column.key, $event)" />
        </template>
        <template #cell="{ row, column, value }">
          <template v-if="column.key === '文書分類名' || (column.key === '文書分類ID' && row.文書分類ID !== row.文書分類名)">
            <RouterLink v-if="auth.isAdmin" class="filing-record-link" :to="編集先(row.文書分類ID)" @click="saveListSession">{{ value }}</RouterLink>
            <span v-else>{{ value }}</span>
          </template>
          <span v-else-if="column.key === 'プリンター'">{{ value || 'F文書印刷の既定' }}</span>
          <BooleanMark v-else-if="column.key === '有効'" :checked="Boolean(value)" aria-label="有効状態" />
          <span v-else>{{ value }}</span>
        </template>
      </QTable>
    </section></div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F一覧共通.css"></style>
