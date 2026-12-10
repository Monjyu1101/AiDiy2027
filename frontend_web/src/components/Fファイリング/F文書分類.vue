<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../../stores/auth';
import { 画面遷移先 } from '../../utils/画面遷移先';
import { 文書分類操作, 文書エラー } from './F文書内容/文書API';
import type { 文書分類 } from './F文書内容/文書API';

const props = defineProps<{ 操作: '一覧' | '編集' }>();
const route = useRoute(), router = useRouter(), auth = useAuthStore();
const root = '/Fファイリング/F文書分類';
const メニュー = computed(() => 画面遷移先(router, route.query.URLメニュー) || '/C管理');
const 戻り先 = computed(() => 画面遷移先(router, route.query.URL戻り先) ||
  router.resolve({ path: root + '/一覧', query: { URLメニュー: メニュー.value } }).fullPath);
const id = computed(() => typeof route.query.文書分類ID === 'string' ? route.query.文書分類ID : '');
const 無効も表示 = ref(false), 行 = ref<文書分類[]>([]), 名称 = ref(''), 有効 = ref(true);
const 読込中 = ref(false), 保存中 = ref(false), 準備済み = ref(false), エラー = ref('');
let reading: AbortController | undefined;
const life = new AbortController();

async function 読む() {
  reading?.abort();
  const token = new AbortController(); reading = token;
  エラー.value = ''; 読込中.value = true; 準備済み.value = false;
  try {
    if (props.操作 === '一覧') {
      const data = await 文書分類操作<文書分類[]>('一覧', { 無効も表示: 無効も表示.value }, token.signal);
      if (!token.signal.aborted) 行.value = data;
    } else if (id.value) {
      const row = await 文書分類操作<文書分類>('取得', { 文書分類ID: id.value }, token.signal);
      if (!token.signal.aborted) { 名称.value = row.文書分類名; 有効.value = row.有効; }
    } else { 名称.value = ''; 有効.value = true; }
    if (!token.signal.aborted) 準備済み.value = true;
  } catch (e) { if (!token.signal.aborted) エラー.value = 文書エラー(e, '文書分類を取得できません。'); }
  finally { if (!token.signal.aborted) 読込中.value = false; }
}
watch(() => [props.操作, id.value, route.query.無効も表示], () => {
  if (props.操作 === '一覧') 無効も表示.value = route.query.無効も表示 === '1';
  void 読む();
}, { immediate: true });
onBeforeUnmount(() => { life.abort(); reading?.abort(); });

function 編集先(row?: 文書分類) {
  return { path: root + '/編集', query: { 文書分類ID: row?.文書分類ID, URLメニュー: メニュー.value,
    URL戻り先: router.resolve({ path: root + '/一覧', query: {
      URLメニュー: メニュー.value, 無効も表示: 無効も表示.value ? '1' : undefined } }).fullPath } };
}
async function 保存() {
  if (!auth.isAdmin || !準備済み.value || 保存中.value || !名称.value.trim()) return;
  保存中.value = true; エラー.value = '';
  try {
    const body = { 文書分類名: 名称.value.trim() };
    if (id.value) await 文書分類操作('変更', { ...body, 文書分類ID: id.value, 有効: 有効.value }, life.signal);
    else await 文書分類操作('登録', body, life.signal);
    await router.push(戻り先.value);
  } catch (e) { if (!life.signal.aborted) エラー.value = 文書エラー(e, '文書分類を保存できません。'); }
  finally { 保存中.value = false; }
}
</script>

<template>
  <div class="page-container">
    <h2 class="page-title"><span class="title-text">【 F文書分類 】{{ 操作 === '一覧' ? '一覧' : id ? '編集' : '新規登録' }}</span>
      <span class="header-actions"><RouterLink class="btn-menu" :to="メニュー">メニュー</RouterLink>
        <RouterLink v-if="操作 === '編集'" class="btn-return" :to="戻り先">戻る</RouterLink></span>
    </h2>
    <div class="content"><section class="section">
      <p v-if="エラー" role="alert" class="message-error">{{ エラー }}</p>
      <template v-if="操作 === '一覧'">
        <div class="toolbar">
          <label><input v-model="無効も表示" type="checkbox" @change="読む"> 無効も表示</label>
          <button type="button" class="btn btn-secondary" :disabled="読込中" @click="読む">再読込</button>
          <RouterLink v-if="auth.isAdmin" class="btn btn-primary" :to="編集先()">新規登録</RouterLink>
          <span>{{ 行.length }}件</span>
        </div>
        <table><thead><tr><th>文書分類ID</th><th>文書分類名</th><th>状態</th></tr></thead><tbody>
          <tr v-for="row in 行" :key="row.文書分類ID"><td>{{ row.文書分類ID }}</td>
            <td><RouterLink v-if="auth.isAdmin" :to="編集先(row)">{{ row.文書分類名 }}</RouterLink>
              <span v-else>{{ row.文書分類名 }}</span></td><td>{{ row.有効 ? '有効' : '無効' }}</td></tr>
          <tr v-if="!行.length && 準備済み"><td colspan="3" class="empty">文書分類がありません。</td></tr>
        </tbody></table>
      </template>
      <form v-else-if="準備済み" class="detail-form" @submit.prevent="保存">
        <div v-if="id" class="detail-row"><span class="detail-label">文書分類ID</span><span>{{ id }}</span></div>
        <label class="detail-row"><span class="detail-label">文書分類名</span>
          <input v-model="名称" type="text" class="detail-input" maxlength="80" :disabled="!auth.isAdmin || 保存中" required></label>
        <label v-if="id" class="detail-row"><span class="detail-label">状態</span>
          <span><input v-model="有効" type="checkbox" :disabled="id === '売上伝票' || !auth.isAdmin || 保存中"> 有効</span></label>
        <button v-if="auth.isAdmin" class="btn btn-primary" :disabled="保存中">{{ id ? '更新' : '登録' }}</button>
      </form>
    </section></div>
  </div>
</template>
<style scoped>
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #c9d4df; padding: .45rem; text-align: left; overflow-wrap: anywhere; }
th { background: #d8e7f0; }
.empty { height: 120px; text-align: center; }
</style>
