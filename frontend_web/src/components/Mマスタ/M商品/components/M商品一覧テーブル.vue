<!--
  -*- coding: utf-8 -*-

  -------------------------------------------------------------------------
  COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
  Licensed under "AiDiy 公開利用ライセンス v1.1".
  Commercial use requires prior written consent from all copyright holders.
  See LICENSE for full terms. Thank you for keeping the rules.
  https://github.com/monjyu1101/AiDiy2027
  -------------------------------------------------------------------------
-->

<script setup lang="ts">
import { 単価表示 } from '../../../../utils/伝票金額';
import { ref, reactive, computed, onMounted } from 'vue';
import type { PropType } from 'vue';
import { useListTableSession, type ListTableState } from '../../../../utils/listTableSession';
import { useRouter } from 'vue-router';
import apiClient from '../../../../api/client';
import qTublerFrame from '../../../_share/qTublerFrame.vue';
import qBooleanCheckbox from '../../../_share/qBooleanCheckbox.vue';
import type { Column, V商品 } from '../../../../types';

const emit = defineEmits<{ 'before-edit': [] }>();

const props = defineProps({
  初期一覧表状態: Object as PropType<ListTableState>,
  商品分類ID: { type: String, default: '' },
  件数制限: { type: Boolean, default: true },
  無効も表示: { type: Boolean, default: false },
  有効列表示: { type: Boolean, default: false },
  URLメニュー: { type: String, default: '' },
  URL戻り先: { type: String, default: '' }
});

const router = useRouter();

const 円項目 = ['売上単価', '入数単価', '仕入単価'];
const 数値書式 = new Intl.NumberFormat('ja-JP');
const 商品一覧 = ref<V商品[]>([]);
const serverTotal = ref(0);
const pageSize = ref(100);
const currentPage = ref(1);
const sortKey = ref('商品ID');
const sortOrder = ref('asc');
const filters = reactive({
  商品ID: '',
  商品名: '',
  単位: '',
  税率区分名: '',
  売上単価: '',
  入数: '',
  入数単位: '',
  入数単価: '',
  換算単位: '',
  換算分子: '',
  換算分母: '',
  仕入単価: '',

  商品分類名: '',
  商品備考: '',
  更新日時: '',
  更新利用者名: ''
});
const rowKey = '商品ID';
const 税率区分表示 = (id: number, name: string | null) => name ? `${id} : ${name}` : String(id);
const columns = computed<Column[]>(() => {
  const baseColumns: Column[] = [
    { key: '商品ID', label: '商品ID', width: '120px', sortable: true, align: 'center' },
    { key: '商品名', label: '商品名', width: '200px', sortable: true },
    { key: '単位', label: '単位', width: '100px', sortable: true, align: 'center' },
    { key: '税率区分名', label: '税率区分', width: '160px', sortable: true },
    { key: '売上単価', label: '売上単価', width: '120px', sortable: true, align: 'right' },
    { key: '入数', label: '入数', width: '120px', sortable: true, align: 'right' },
    { key: '入数単位', label: '入数単位', width: '120px', sortable: true, align: 'center' },
    { key: '入数単価', label: '入数単価', width: '120px', sortable: true, align: 'right' },
    { key: '換算単位', label: '換算単位', width: '90px', sortable: true, align: 'center' },
    { key: '換算分子', label: '換算分子', width: '100px', sortable: true, align: 'right' },
    { key: '換算分母', label: '換算分母', width: '100px', sortable: true, align: 'right' },
    { key: '仕入単価', label: '仕入単価', width: '120px', sortable: true, align: 'right' },
    { key: '商品分類名', label: '商品分類名', width: '140px', sortable: true, align: 'center' },
    { key: '商品備考', label: '商品備考', width: '220px', sortable: true },
    { key: '更新日時', label: '更新日時', width: '160px', sortable: true },
    { key: '更新利用者名', label: '更新利用者名', width: '130px', sortable: true }
  ];
  if (props.有効列表示) {
    baseColumns.splice(12, 0, { key: '有効', label: '有効', width: '60px', sortable: true, align: 'center' });
  }
  return baseColumns;
});

const { getTableState, restoreTableState } = useListTableSession(filters, sortKey, sortOrder, currentPage, columns);

const message = ref('');
const messageType = ref('success');

const setMessage = (text, type = 'success') => {
  message.value = text;
  messageType.value = type;
};

const hasFilter = computed(() => {
  return Object.values(filters).some((value) => String(value || '').trim() !== '');
});
const filteredRows = computed(() => {
  return 商品一覧.value.filter((row) => {
    return columns.value.every((column) => {
      const filterValue = (filters[column.key] || '').trim();
      if (!filterValue) return true;
      const cellValue = column.key === '税率区分名' ? 税率区分表示(row.税率区分ID, row.税率区分名) : row?.[column.key] ?? '';
      return String(cellValue).toLowerCase().includes(filterValue.toLowerCase());
    });
  });
});
const totalCount = computed(() => filteredRows.value.length);
const totalAll = computed(() => serverTotal.value);
const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / pageSize.value)));
const sortedRows = computed(() => {
  const rows = [...filteredRows.value];
  if (!sortKey.value) return rows;
  rows.sort((a, b) => {
    const aValue = a?.[sortKey.value] ?? '';
    const bValue = b?.[sortKey.value] ?? '';
    const aNum = Number(aValue);
    const bNum = Number(bValue);
    const isNumeric = !Number.isNaN(aNum) && !Number.isNaN(bNum);
    let result = 0;
    if (isNumeric) {
      result = aNum - bNum;
    } else {
      result = String(aValue).localeCompare(String(bValue), 'ja');
    }
    return sortOrder.value === 'desc' ? -result : result;
  });
  return rows;
});
const pagedRows = computed(() => {
  const startIndex = (currentPage.value - 1) * pageSize.value;
  return sortedRows.value.slice(startIndex, startIndex + pageSize.value);
});

const handleSort = (column) => {
  if (!column.sortable) return;
  if (sortKey.value === column.key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortKey.value = column.key;
    sortOrder.value = 'asc';
  }
};

const goToPage = (page) => {
  if (page < 1 || page > totalPages.value) return;
  currentPage.value = page;
};

const openDetail = (row) => {
  emit('before-edit');
  const query: Record<string, string> = { モード: '編集', 商品ID: row.商品ID };
  if (props.URLメニュー) {
    query.URLメニュー = props.URLメニュー;
  }
  if (props.URL戻り先) {
    query.URL戻り先 = props.URL戻り先;
  }
  router.push({ path: '/Mマスタ/M商品/編集', query });
};

// ==================================================
// 一覧データ取得
// ==================================================
const loadData = async (表示ページ = 1) => {
  message.value = '';
  try {
    const res = await apiClient.post('/apps/V商品/一覧', {
      商品分類ID: props.商品分類ID || null,
      件数制限: props.件数制限,
      無効も表示: props.無効も表示
    });
    if (res.data.status === 'OK') {
      const data = res.data.data;
      const items = Array.isArray(data) ? data : data?.items ?? [];
      商品一覧.value = items;
      serverTotal.value = Array.isArray(data) ? items.length : Number(data?.total ?? items.length);
      currentPage.value = Math.min(表示ページ, totalPages.value);
    } else {
      setMessage(res.data.message || 'M商品一覧の取得に失敗しました。', 'error');
    }
  } catch (e) {
    setMessage('M商品一覧の取得でエラーが発生しました。', 'error');
  }
};

// ==================================================
// 初期化
// ==================================================
onMounted(async () => {
  await loadData(restoreTableState(props.初期一覧表状態));
});

defineExpose({
  getTableState,
  loadData
});
</script>

<template>
  <qTublerFrame
    :columns="columns"
    :rows="pagedRows"
    :rowKey="rowKey"
    :sortKey="sortKey"
    :sortOrder="sortOrder"
    :message="message"
    :messageType="messageType"
    :hasFilter="hasFilter"
    :totalCount="totalCount"
    :totalAll="totalAll"
    :currentPage="currentPage"
    :totalPages="totalPages"
    @sort="handleSort"
    @page="goToPage"
  >
    <template #filter="{ column }">
      <input
        v-if="filters[column.key] !== undefined"
        v-model="filters[column.key]"
        class="filter-input"
        type="text"
      />
    </template>
    <template #cell="{ row, column, value }">
      <template v-if="column.key === '商品ID' || column.key === '商品名'">
        <a href="#" class="id-link" @click.prevent="openDetail(row)">{{ value ?? '' }}</a>
      </template>
      <template v-else-if="円項目.includes(column.key)">
        {{ value == null ? '' : 単価表示(value) + '円' }}
      </template>
      <template v-else-if="column.key === '税率区分名'">{{ 税率区分表示(row.税率区分ID, row.税率区分名) }}</template>
      <template v-else-if="column.key === '入数'">
        {{ value == null ? '' : 数値書式.format(Number(value)) }}
      </template>
      <template v-else-if="column.key === '有効'">
        <qBooleanCheckbox :checked="Boolean(row.有効)" ariaLabel="有効状態" />
      </template>
      <template v-else>
        {{ value ?? '' }}
      </template>
    </template>
  </qTublerFrame>
</template>

<style scoped>
</style>


