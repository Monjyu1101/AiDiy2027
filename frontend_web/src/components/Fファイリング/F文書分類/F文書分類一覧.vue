<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '../../../stores/auth';
import { consumeReturnMessage } from '../../../utils/listSessionState';
import F画面見出し from '../F画面見出し.vue';
import { F一覧遷移 } from '../F画面遷移';
import { 文書分類操作, 文書エラー } from '../F文書内容/文書API';
import type { 文書分類 } from '../F文書内容/文書API';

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
function 編集先(row?: 文書分類) {
  return 子画面('F文書分類編集', { モード: row ? '編集' : '新規', 文書分類ID: row?.文書分類ID });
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
      <div class="toolbar">
        <label><input v-model="無効も表示" type="checkbox" @change="読む"> 無効も表示</label>
        <button type="button" class="btn btn-secondary" :disabled="読込中" @click="読む">再読込</button>
        <RouterLink v-if="auth.isAdmin" class="btn btn-primary" :to="編集先()" @click="saveListSession">新規登録</RouterLink>
        <span>{{ 行.length }}件</span>
      </div>
      <p v-if="通知" role="status">{{ 通知 }}</p>
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <table><thead><tr><th>文書分類ID</th><th>文書分類名</th><th>プリンター</th><th>状態</th></tr></thead><tbody>
        <tr v-for="row in 行" :key="row.文書分類ID">
          <td>{{ row.文書分類ID }}</td>
          <td><RouterLink v-if="auth.isAdmin" :to="編集先(row)" @click="saveListSession">{{ row.文書分類名 }}</RouterLink>
            <span v-else>{{ row.文書分類名 }}</span></td>
          <td>{{ row.プリンター || 'F印刷の既定' }}</td><td>{{ row.有効 ? '有効' : '無効' }}</td>
        </tr>
        <tr v-if="読込中 || !行.length"><td colspan="4" class="empty">{{ 読込中 ? '読込中…' : '文書分類がありません。' }}</td></tr>
      </tbody></table>
    </section></div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped>
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #c9d4df; padding: .45rem; text-align: left; overflow-wrap: anywhere; }
th { background: #d8e7f0; }
.empty { height: 120px; text-align: center; }
</style>
