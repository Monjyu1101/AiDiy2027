<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { consumeReturnMessage } from '../../../utils/listSessionState';
import QTable from '../../_share/qTublerFrame.vue';
import type { Column } from '../../../types/qTubler';
import F画面見出し from '../F画面見出し.vue';
import { F一覧遷移 } from '../F画面遷移';
import { 文書分類操作, 文書エラー } from '../F文書内容/文書API';
import type { 文書分類 } from '../F文書内容/文書API';

const columns: Column[] = [
  { key: '文書分類ID', label: '文書分類ID', sortable: false },
  { key: '文書分類名', label: '文書分類名', sortable: false },
  { key: 'プリンター', label: 'プリンター', sortable: false },
  { key: '有効', label: '状態', align: 'center', sortable: false },
];
const route = useRoute(), auth = useAuthStore();
const 無効も表示 = ref(false), 行 = ref<文書分類[]>([]);
const 読込中 = ref(false), エラー = ref(''), 通知 = ref('');
let reading: AbortController | undefined;
const { メニュー, 戻り先, 子画面, saveListSession, resetOrRestoreListSession } = F一覧遷移({
  getState: () => ({ 無効も表示: 無効も表示.value }),
  applyState: saved => { 無効も表示.value = saved.無効も表示 === true; },
});

async function 読む() {
  reading?.abort();
  const token = new AbortController(); reading = token;
  エラー.value = ''; 読込中.value = true;
  try {
    const data = await 文書分類操作<文書分類[]>('一覧', { 無効も表示: 無効も表示.value }, token.signal);
    if (!token.signal.aborted) 行.value = data;
  } catch (e) { if (!token.signal.aborted) エラー.value = 文書エラー(e, '文書分類を取得できません。'); }
  finally { if (!token.signal.aborted) 読込中.value = false; }
}
function 編集先(id?: string) {
  return 子画面('F文書分類編集', { モード: id ? '編集' : '新規', 文書分類ID: id });
}

onMounted(() => {
  resetOrRestoreListSession();
  通知.value = consumeReturnMessage(route)?.message ?? '';
  void 読む();
});
onBeforeUnmount(() => reading?.abort());
</script>

<template>
  <div class="page-container">
    <F画面見出し title="【 F文書分類 】一覧" :menu="メニュー" :back="戻り先" />
    <div class="content editor-content"><section class="section">
      <div class="toolbar filing-list-toolbar">
        <button type="button" class="btn btn-primary" :disabled="読込中" @click="読む">再検索</button>
        <RouterLink v-if="auth.isAdmin" class="btn btn-success filing-new" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
      </div>
      <div class="filing-table-options">
        <label class="filing-checkbox"><input v-model="無効も表示" type="checkbox" @change="読む"> 無効も表示</label>
      </div>
      <p v-if="通知" role="status">{{ 通知 }}</p>
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <QTable class="filing-list" :columns="columns" :rows="行" row-key="文書分類ID"
        :total-count="行.length" :total-all="行.length" :empty-text="読込中 ? '読み込み中…' : '文書分類がありません。'">
        <template #cell="{ row, column, value }">
          <template v-if="column.key === '文書分類名'">
            <RouterLink v-if="auth.isAdmin" class="filing-record-link" :to="編集先(row.文書分類ID)" @click="saveListSession">{{ value }}</RouterLink>
            <span v-else>{{ value }}</span>
          </template>
          <span v-else-if="column.key === 'プリンター'">{{ value || 'F印刷の既定' }}</span>
          <span v-else-if="column.key === '有効'">{{ value ? '有効' : '無効' }}</span>
          <span v-else>{{ value }}</span>
        </template>
      </QTable>
    </section></div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped src="../F一覧共通.css"></style>
