<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import qTublerFrame from '@/components/_share/qTublerFrame.vue';
import { useAuthStore } from '@/stores/auth';
import type { Column } from '@/types/qTubler';
import { consumeReturnMessage, useListSessionState } from '@/utils/listSessionState';
import { qMessage } from '@/utils/qAlert';
import { エラー表示, 半角URL, 税率API, 表示日付 } from './税率API';
import type { 一覧結果, 税率区分行, 税率設定行 } from './税率API';

const props = defineProps<{ 設定?: boolean }>();
const master = props.設定 ? 'M税率設定' : 'M税率区分';
const key = props.設定 ? '税率適用日付' : '税率区分ID';
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const filters = reactive<Record<string, string>>({});
const sortKey = ref(key as string);
const sortOrder = ref(props.設定 ? 'desc' : 'asc');
const currentPage = ref(1);
const busy = ref(false);
const error = ref('');
const rows = ref<Record<string, string | number>[]>([]);
const categories = ref<税率区分行[]>([]);
const columns = computed<Column[]>(() => props.設定
  ? [{ key, label: key, width: '160px', align: 'center' },
     ...categories.value.map(item => ({ key: `率${item.税率区分ID}`, label: `${item.税率区分ID} : ${item.税率区分名}`, width: '190px', align: 'center' as const }))]
  : [{ key, label: key, width: '160px', align: 'center' }, { key: '税率区分名', label: '税率区分名' }]);
const filtered = computed(() => rows.value.filter(row => columns.value.every(col =>
  String(row[col.key] ?? '').toLowerCase().includes((filters[col.key] || '').trim().toLowerCase())
)));
const collator = new Intl.Collator('ja', { numeric: true });
const sorted = computed(() => [...filtered.value].sort((a, b) => {
  const result = sortKey.value.startsWith('率')
    ? Number(a[sortKey.value] ?? -1) - Number(b[sortKey.value] ?? -1)
    : collator.compare(String(a[sortKey.value] ?? ''), String(b[sortKey.value] ?? ''));
  return sortOrder.value === 'asc' ? result : -result;
}));
const pageSize = 100;
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)));
const visible = computed(() => sorted.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize));
const { URLメニュー, URL戻り先, 現在URL戻り先, saveListSession, resetOrRestoreListSession } =
  useListSessionState(route, router, {
    getState: () => ({ filters: { ...filters }, sortKey: sortKey.value, sortOrder: sortOrder.value, page: currentPage.value }),
    applyState: (state) => {
      Object.assign(filters, state.filters ?? {});
      sortKey.value = state.sortKey ?? key;
      sortOrder.value = state.sortOrder ?? (props.設定 ? 'desc' : 'asc');
      currentPage.value = state.page ?? 1;
    }
  });
resetOrRestoreListSession();
watch([filters, sortKey, sortOrder, currentPage], saveListSession);

async function reload() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const kinds = 税率API<一覧結果<税率区分行>>('M税率区分', '一覧');
    if (props.設定) {
      const [kindResult, rateResult] = await Promise.all([kinds, 税率API<一覧結果<税率設定行>>(master, '一覧')]);
      categories.value = kindResult.data.items;
      rows.value = rateResult.data.items.map(item => ({
        税率適用日付: 表示日付(item.税率適用日付),
        ...Object.fromEntries(item.明細.map(line => [`率${line.税率区分ID}`, line.税率]))
      }));
    } else {
      rows.value = (await kinds).data.items.map(item => ({ ...item }));
    }
    currentPage.value = Math.min(currentPage.value, pages.value);
  } catch (e) {
    error.value = エラー表示(e);
  } finally {
    busy.value = false;
  }
}

function openDetail(row?: Record<string, string | number>) {
  saveListSession();
  void router.push({
    path: `/Mマスタ/${master}/編集`,
    query: {
      モード: row ? (auth.isAdmin ? '編集' : '照会') : '新規',
      ...(row ? { [key]: String(row[key]) } : {}),
      URLメニュー: URLメニュー.value || undefined,
      URL戻り先: 現在URL戻り先.value
    }
  });
}

function sort(column: Column) {
  sortOrder.value = sortKey.value === column.key && sortOrder.value === 'asc' ? 'desc' : 'asc';
  sortKey.value = column.key;
  currentPage.value = 1;
}

onMounted(() => {
  const message = consumeReturnMessage(route);
  if (message) void qMessage(message.message, message.type ?? 'success');
  void reload();
});
</script>

<template>
  <div class="page-container">
    <h2 class="page-title">
      <span class="title-text">【 {{ master }} 】</span>
      <div class="header-actions">
        <button class="btn-menu" @click="router.push(半角URL(URLメニュー || '/Mマスタ'))">メニュー</button>
        <button v-if="URL戻り先 && URL戻り先 !== URLメニュー" class="btn-return" @click="router.push(半角URL(URL戻り先))">戻る</button>
      </div>
    </h2>
    <div class="content">
      <div class="section">
        <div class="toolbar">
          <button class="btn btn-primary" :disabled="busy" @click="reload">再検索</button>
          <button v-if="auth.isAdmin" class="btn btn-success" @click="openDetail()">新規</button>
          <span v-if="設定">税率は小数表示（例：0.10 = 10%）</span>
        </div>
        <p v-if="error" class="message-error" role="alert">{{ error }}</p>
        <qTublerFrame :columns="columns" :rows="visible" :row-key="key" :sort-key="sortKey" :sort-order="sortOrder"
          :has-filter="Object.values(filters).some(value => value.trim())" :total-count="filtered.length" :total-all="rows.length"
          :current-page="currentPage" :total-pages="pages" :empty-text="busy ? '取得中です。' : 'データがありません。'"
          @sort="sort" @page="currentPage = $event" @row-dblclick="openDetail">
          <template #filter="{ column }">
            <input v-model="filters[column.key]" class="detail-input filter" :aria-label="`${column.label}で絞り込む`" @input="currentPage = 1" />
          </template>
          <template #cell="{ row, column, value }">
            <a v-if="column.key === key" href="#" @click.prevent="openDetail(row)">{{ value }}</a>
            <template v-else>{{ value }}</template>
          </template>
        </qTublerFrame>
      </div>
    </div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped>.filter { width: 100%; }</style>
