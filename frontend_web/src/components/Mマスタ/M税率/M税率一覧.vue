<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import qTublerFrame from '@/components/_share/qTublerFrame.vue';
import qBooleanCheckbox from '@/components/_share/qBooleanCheckbox.vue';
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
type 一覧行 = Record<string, string | number | boolean | null>;
const rows = ref<一覧行[]>([]);
const 件数制限 = ref(true);
const 無効も表示 = ref(false);
const serverTotal = ref(0);
const categories = ref<税率区分行[]>([]);
const columns = computed<Column[]>(() => {
  const base: Column[] = [{ key, label: key, width: props.設定 ? '160px' : '120px', align: 'center', sortable: true }];
  if (props.設定) {
    const used = new Set(rows.value.flatMap(row => Object.keys(row).filter(field => field.startsWith('率'))));
    for (const item of categories.value) {
      const rateKey = `率${item.税率区分ID}`;
      if (item.有効 || used.has(rateKey)) base.push({
        key: rateKey, label: `${item.税率区分ID} : ${item.税率区分名}`,
        width: '190px', align: 'center', sortable: true
      });
    }
  } else {
    base.push(
      { key: '税率区分名', label: '税率区分名', width: '160px', sortable: true },
      { key: '税率区分備考', label: '税率区分備考', width: '220px', sortable: true }
    );
  }
  if (無効も表示.value) base.push({ key: '有効', label: '有効', width: '60px', align: 'center', sortable: true });
  base.push(
    { key: '更新日時', label: '更新日時', width: '160px', sortable: true },
    { key: '更新利用者名', label: '更新利用者名', width: '130px', sortable: true }
  );
  return base;
});
const hasFilter = computed(() => columns.value.some(col => (filters[col.key] || '').trim()));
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
    getState: () => ({
      件数制限: 件数制限.value, 無効も表示: 無効も表示.value,
      filters: { ...filters }, sortKey: sortKey.value, sortOrder: sortOrder.value, page: currentPage.value
    }),
    applyState: (state) => {
      件数制限.value = state.件数制限 ?? true;
      無効も表示.value = state.無効も表示 ?? false;
      Object.assign(filters, state.filters ?? {});
      sortKey.value = state.sortKey ?? key;
      sortOrder.value = state.sortOrder ?? (props.設定 ? 'desc' : 'asc');
      currentPage.value = state.page ?? 1;
    }
  });
resetOrRestoreListSession();
watch([filters, sortKey, sortOrder, currentPage, 件数制限, 無効も表示], saveListSession);

async function reload() {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const options = { 件数制限: 件数制限.value, 無効も表示: 無効も表示.value };
    if (props.設定) {
      const [kindResult, rateResult] = await Promise.all([
        税率API<一覧結果<税率区分行>>('M税率区分', '一覧', { 件数制限: false, 無効も表示: true }),
        税率API<一覧結果<税率設定行>>(master, '一覧', options)
      ]);
      categories.value = kindResult.data.items;
      rows.value = rateResult.data.items.map(({ 明細, ...item }) => ({
        ...item,
        税率適用日付: 表示日付(item.税率適用日付),
        ...Object.fromEntries(明細.map(line => [`率${line.税率区分ID}`, line.税率]))
      }));
      serverTotal.value = rateResult.data.total;
    } else {
      const result = await 税率API<一覧結果<税率区分行>>(master, '一覧', options);
      rows.value = result.data.items.map(item => ({ ...item }));
      serverTotal.value = result.data.total;
    }
    if (!columns.value.some(column => column.key === sortKey.value)) sortKey.value = key;
    currentPage.value = Math.min(currentPage.value, pages.value);
  } catch (e) {
    error.value = エラー表示(e);
  } finally {
    busy.value = false;
  }
}

function changeOptions() {
  currentPage.value = 1;
  void reload();
}

function openDetail(row?: 一覧行) {
  saveListSession();
  void router.push({
    path: `/Mマスタ/${master}/編集`,
    query: {
      モード: row ? (auth.isAdmin ? '編集' : '表示') : '新規',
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
        <button v-if="URLメニュー" class="btn-menu" @click="router.push(半角URL(URLメニュー))">メニュー</button>
        <button v-if="URL戻り先 && URL戻り先 !== URLメニュー" class="btn-return" @click="router.push(半角URL(URL戻り先))">戻る</button>
      </div>
    </h2>
    <div class="content">
      <div class="section">
        <div class="toolbar">
          <button class="btn btn-primary" :disabled="busy" @click="reload">再検索</button>
          <button v-if="auth.isAdmin" class="btn btn-success" @click="openDetail()">新規</button>
        </div>
        <div class="table-options">
          <label class="checkbox-label"><input v-model="件数制限" type="checkbox" :disabled="busy" @change="changeOptions" />件数制限</label>
          <label class="checkbox-label"><input v-model="無効も表示" type="checkbox" :disabled="busy" @change="changeOptions" />無効も表示</label>
        </div>
        <p v-if="error" class="message-error" role="alert">{{ error }}</p>
        <qTublerFrame :columns="columns" :rows="visible" :row-key="key" :sort-key="sortKey" :sort-order="sortOrder"
          :has-filter="hasFilter" :total-count="filtered.length" :total-all="serverTotal"
          :current-page="currentPage" :total-pages="pages" :empty-text="busy ? '取得中です。' : 'データがありません。'"
          @sort="sort" @page="currentPage = $event" @row-dblclick="openDetail">
          <template #filter="{ column }">
            <input v-if="column.key !== '有効'" v-model="filters[column.key]" class="filter-input" :aria-label="`${column.label}で絞り込む`" @input="currentPage = 1" />
          </template>
          <template #cell="{ row, column, value }">
            <a v-if="column.key === key || column.key === '税率区分名'" href="#" class="id-link" @click.prevent="openDetail(row)">{{ value }}</a>
            <qBooleanCheckbox v-else-if="column.key === '有効'" :checked="Boolean(value)" aria-label="有効状態" />
            <template v-else>{{ value }}</template>
          </template>
        </qTublerFrame>
      </div>
    </div>
  </div>
</template>

<style scoped src="../../../assets/edit-common.css"></style>
<style scoped>
.toolbar { justify-content: space-between; }
.table-options { display: flex; align-items: center; gap: 16px; margin-bottom: 8px; }
.checkbox-label { display: flex; align-items: center; gap: 5px; font-size: 14px; color: #5a4a3a; cursor: pointer; user-select: none; }
.checkbox-label input { width: 16px; height: 16px; margin: 0; cursor: pointer; }
</style>
