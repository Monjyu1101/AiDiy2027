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
import { ref, reactive, computed, onMounted } from 'vue';
import type { PropType } from 'vue';
import { useListTableSession, type ListTableState } from '../../../../utils/listTableSession';
import { useRouter } from 'vue-router';
import apiClient from '../../../../api/client';
import qTublerFrame from '../../../_share/qTublerFrame.vue';
import qBooleanCheckbox from '../../../_share/qBooleanCheckbox.vue';
import type { Column } from '../../../../types/qTubler';

import { 税率区分表示 } from '../../../Mマスタ/M税率/税率API';
import { 金額表示, 円金額入力, 単価表示, 単価最小単位 } from '../../../../utils/伝票金額';

const router = useRouter();

const emit = defineEmits<{ 'before-edit': [] }>();

const props = defineProps({
  初期一覧表状態: Object as PropType<ListTableState>,
  開始日付: {
    type: String,
    default: ''
  },
  終了日付: {
    type: String,
    default: ''
  },
  商品ID: {
    type: String,
    default: ''
  },
  件数制限: {
    type: Boolean,
    default: true
  },
  無効も表示: {
    type: Boolean,
    default: false
  },
  有効列表示: {
    type: Boolean,
    default: false
  },
  URLメニュー: {
    type: String,
    default: ''
  },
  URL戻り先: {
    type: String,
    default: ''
  }
});

const 商品仕入一覧 = ref([]);
const serverTotal = ref(0);
const pageSize = ref(100);
const currentPage = ref(1);
const sortKey = ref('仕入日');
const sortOrder = ref('desc');
const filters = reactive({
  仕入伝票ID: '',
  明細SEQ: '',
  仕入日: '',
  取引先ID: '',
  商品ID: '',
  商品名: '',
  仕入数量: '',
  単位: '',
  換算係数: '',
  換算数量: '',
  単価: '',
  金額: '',
  税率区分ID: '',
  仕入備考: '',
  更新日時: '',
  更新利用者名: ''
});
const rowKey = '一覧行ID';
const columns = computed<Column[]>(() => {
  const baseColumns: Column[] = [
    { key: '仕入伝票ID', label: '仕入伝票ID', width: '120px', sortable: true, align: 'center' },
    { key: '明細SEQ', label: '行', width: '48px', sortable: true, align: 'center' },
    { key: '仕入日', label: '仕入日', width: '120px', sortable: true, align: 'center' },
    { key: '取引先ID', label: '取引先ID', width: '110px', sortable: true, align: 'center' },
    { key: '非課税取引先', label: '非課税取引先', width: '115px', sortable: true, align: 'center' },
    { key: '商品ID', label: '商品ID', width: '100px', sortable: true, align: 'center' },
    { key: '商品名', label: '商品名', width: '150px', sortable: true },
    { key: '仕入数量', label: '数量', width: '100px', sortable: true, align: 'right' },
    { key: '単位', label: '単位', width: '65px', sortable: true, align: 'center' },
    { key: '換算係数', label: '換算係数', width: '90px', sortable: true, align: 'right' },
    { key: '換算数量', label: '換算数量', width: '110px', sortable: true, align: 'right' },
    { key: '単価', label: '仕入単価', width: '145px', sortable: true, align: 'right' },
    { key: '金額', label: '仕入金額', width: '155px', sortable: true, align: 'right' },
    { key: '税率区分ID', label: '税率区分', width: '145px', sortable: true },
    { key: '仕入備考', label: '仕入備考', width: '220px', sortable: true },
    { key: '更新日時', label: '更新日時', width: '160px', sortable: true },
    { key: '更新利用者名', label: '更新利用者名', width: '130px', sortable: true }
  ];
  if (props.有効列表示) {
    baseColumns.splice(14, 0, { key: '有効', label: '有効', width: '60px', sortable: true, align: 'center' });
  }
  return baseColumns;
});

const { getTableState, restoreTableState } = useListTableSession(filters, sortKey, sortOrder, currentPage, columns);

const message = ref('');
const messageType = ref('success');
const numberFormatter = new Intl.NumberFormat('ja-JP');

const setMessage = (text, type = 'success') => {
  message.value = text;
  messageType.value = type;
};

const hasFilter = computed((): boolean => {
  return Boolean(Object.values(filters).some((value) => String(value || '').trim() !== '') ||
    props.開始日付 ||
    props.終了日付 ||
    props.商品ID);
});
const filteredRows = computed(() => {
  return 商品仕入一覧.value.filter((row) => {
    // 列フィルタのチェック
    const columnMatch = columns.value.every((column) => {
      const filterValue = (filters[column.key] || '').trim();
      if (!filterValue) return true;
      const cellValue = column.key === '税率区分ID'
        ? 税率区分表示(row.税率区分ID, row.税率区分名) : row?.[column.key] ?? '';
      return String(cellValue).toLowerCase().includes(filterValue.toLowerCase());
    });

    if (!columnMatch) return false;

    // 日付条件のチェック
    const rowDate = String(row?.['仕入日'] ?? '').slice(0, 10);

    if (props.開始日付) {
      if (!rowDate || rowDate < props.開始日付) return false;
    }

    if (props.終了日付) {
      if (!rowDate || rowDate > props.終了日付) return false;
    }

    if (props.商品ID) {
      const rowProductId = String(row?.商品ID ?? '');
      if (rowProductId !== String(props.商品ID)) return false;
    }

    return true;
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
    if (sortKey.value === '換算係数') {
      const diff = BigInt(a.換算分子) * BigInt(b.換算分母) - BigInt(b.換算分子) * BigInt(a.換算分母);
      const order = diff > 0n ? 1 : diff < 0n ? -1 : 0;
      return sortOrder.value === 'desc' ? -order : order;
    }
    if (sortKey.value === '単価' || sortKey.value === '金額') {
      const 解析 = sortKey.value === '単価' ? 単価最小単位 : 円金額入力;
      const aMoney = 解析(aValue) ?? 0n;
      const bMoney = 解析(bValue) ?? 0n;
      const result = aMoney < bMoney ? -1 : aMoney > bMoney ? 1 : 0;
      return sortOrder.value === 'desc' ? -result : result;
    }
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
  const query: Record<string, any> = { モード: '編集', 仕入伝票ID: row.仕入伝票ID };
  if (props.URLメニュー) {
    query.URLメニュー = props.URLメニュー;
  }
  if (props.URL戻り先) {
    query.URL戻り先 = props.URL戻り先;
  }
  router.push({ path: '/Tトラン/T商品仕入/編集', query });
};

// ==================================================
// 一覧データ取得
// ==================================================
const loadData = async (表示ページ = 1) => {
  message.value = '';
  try {
    const payload: Record<string, string | boolean> = {
      件数制限: props.件数制限,
      無効も表示: props.無効も表示
    };
    if (props.開始日付) payload.開始日付 = String(props.開始日付);
    if (props.終了日付) payload.終了日付 = String(props.終了日付);
    if (props.商品ID) payload.商品ID = String(props.商品ID);
    const res = await apiClient.post(
      '/apps/V商品仕入/一覧',
      Object.keys(payload).length ? payload : undefined
    );
    if (res.data.status === 'OK') {
      const data = res.data.data;
      const items = Array.isArray(data) ? data : data?.items ?? [];
      商品仕入一覧.value = items.map((row) => ({ ...row, 換算係数: `${row.換算分子}/${row.換算分母}` }));
      serverTotal.value = Array.isArray(data) ? items.length : Number(data?.total ?? items.length);
      currentPage.value = Math.min(表示ページ, totalPages.value);
    } else {
      setMessage(res.data.message || 'T商品仕入一覧の取得に失敗しました。', 'error');
    }
  } catch (e) {
    setMessage('T商品仕入一覧の取得でエラーが発生しました。', 'error');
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
      <template v-if="column.key === '仕入伝票ID'">
        <a href="#" class="id-link" @click.prevent="openDetail(row)">{{ row.仕入伝票ID }}</a>
      </template>
      <template v-else-if="column.key === '仕入数量'">
        {{ value === null || value === undefined || value === '' ? '' : numberFormatter.format(Number(value)) }}
      </template>
      <template v-else-if="column.key === '換算数量'">
        {{ value == null ? '' : numberFormatter.format(Number(value)) + ' ' + (row.換算単位 || '') }}
      </template>
      <template v-else-if="column.key === '非課税取引先'">
        <qBooleanCheckbox :checked="Boolean(value)" ariaLabel="非課税取引先" />
      </template>
      <template v-else-if="column.key === '税率区分ID'">
        {{ 税率区分表示(value, row.税率区分名) }}
      </template>
      <template v-else-if="column.key === '単価' || column.key === '金額'">
        {{ column.key === '単価' ? 単価表示(value) : 金額表示(value) }}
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

