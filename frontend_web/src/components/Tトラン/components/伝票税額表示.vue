<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
-->
<script setup lang="ts">
import type { 伝票税額 } from '../../../types';
import { 金額表示 } from '../../../utils/伝票金額';

defineProps<{ summary: 伝票税額 | null; status: string; invoiceId: string }>();
const 税率書式 = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 2 });
const 税率表示 = (value: string) => 税率書式.format(Number(value));
</script>

<template>
  <section class="tax-summary" aria-label="伝票税額">
    <p class="tax-note" role="status">{{ status }}</p>
    <dl v-if="summary" class="tax-header">
      <div><dt>伝票ID</dt><dd>{{ invoiceId || '未採番' }}</dd></div>
      <div><dt>日付</dt><dd>{{ summary.日付 }}</dd></div>
      <div><dt>取引先ID</dt><dd>{{ summary.取引先ID || '指定なし' }}</dd></div>
      <div><dt>非課税取引先</dt><dd>{{ summary.非課税取引先 ? 'はい' : 'いいえ' }}</dd></div>
    </dl>
    <table v-if="summary">
      <tbody>
        <tr class="tax-total tax-net"><th scope="row" colspan="3">伝票税抜金額</th><td>{{ 金額表示(summary.伝票税抜金額) }}</td></tr>
      </tbody>
      <tbody>
        <tr class="tax-breakdown-title"><th colspan="4" scope="rowgroup">税の内訳</th></tr>
        <tr><th scope="col">税率区分</th><th scope="col">金額計（円）</th><th scope="col">税率</th><th scope="col">税額（円）</th></tr>
        <tr><th scope="row">標準</th><td>{{ 金額表示(summary.明細標準金額計) }}</td><td>{{ 税率表示(summary.標準税率) }}</td><td>{{ 金額表示(summary.伝票標準税額) }}</td></tr>
        <tr><th scope="row">軽減</th><td>{{ 金額表示(summary.明細軽減金額計) }}</td><td>{{ 税率表示(summary.軽減税率) }}</td><td>{{ 金額表示(summary.伝票軽減税額) }}</td></tr>
        <tr><th scope="row">非課税</th><td>{{ 金額表示(summary.非課税金計) }}</td><td></td><td></td></tr>
      </tbody>
      <tfoot>
        <tr class="tax-total tax-gross"><th scope="row" colspan="3">伝票税込金額</th><td>{{ 金額表示(summary.伝票税込金額) }}</td></tr>
      </tfoot>
    </table>
  </section>
</template>

<style scoped>
.tax-summary { padding: 10px 0 0; max-width: 100%; }
.tax-header { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 8px 0; }
.tax-header div { display: flex; gap: 6px; }
.tax-header dt { font-weight: 600; }
.tax-header dd { margin: 0; }
.tax-note { margin: 4px 0; color: #4b5563; }
table { border-collapse: collapse; width: min(100%, 38rem); margin-top: 4px; font-variant-numeric: tabular-nums; }
th, td { padding: 4px 8px; border: 1px solid #d1d5db; }
th { background: #e5f3fa; text-align: start; }
td { text-align: end; white-space: nowrap; }
.tax-total > * { padding-block: 8px; font-weight: 700; }
.tax-net > * { background: #f3f7fa; }
.tax-breakdown-title > *, .tax-gross > * { border-top: 2px solid #91a7b6; }
.tax-breakdown-title > th { padding-block: 6px; background: #f3f7fa; }
.tax-gross > * { background: #e5f3fa; font-size: 1.08em; }
</style>
