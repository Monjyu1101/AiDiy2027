<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
-->
<script setup lang="ts">
import type { 伝票税額 } from '../../../types';
import { 金額表示 } from '../../../utils/伝票金額';

defineProps<{ summary: 伝票税額 | null; readOnly: boolean }>();
const 税率書式 = new Intl.NumberFormat('ja-JP', { style: 'percent', maximumFractionDigits: 2 });
const 税率表示 = (value: string) => 税率書式.format(Number(value));
</script>

<template>
  <section class="tax-summary" aria-label="伝票税額">
    <div class="tax-title">{{ readOnly ? '伝票税額' : '保存済みの伝票税額' }}</div>
    <p v-if="!readOnly" class="tax-note">税額は保存時に再計算します。</p>
    <table v-if="summary">
      <thead><tr><th scope="col">税率区分</th><th scope="col">金額計（円）</th><th scope="col">税率</th><th scope="col">税額（円）</th></tr></thead>
      <tbody>
        <tr><th scope="row">標準</th><td>{{ 金額表示(summary.明細標準金額計) }}</td><td>{{ 税率表示(summary.標準税率) }}</td><td>{{ 金額表示(summary.伝票標準税額) }}</td></tr>
        <tr><th scope="row">軽減</th><td>{{ 金額表示(summary.明細軽減金額計) }}</td><td>{{ 税率表示(summary.軽減税率) }}</td><td>{{ 金額表示(summary.伝票軽減税額) }}</td></tr>
        <tr><th scope="row">非課税</th><td>{{ 金額表示(summary.非課税金計) }}</td><td></td><td></td></tr>
      </tbody>
      <tfoot>
        <tr><th scope="row" colspan="3">伝票税抜金額</th><td>{{ 金額表示(summary.伝票税抜金額) }}</td></tr>
        <tr><th scope="row" colspan="3">伝票税込金額</th><td>{{ 金額表示(summary.伝票税込金額) }}</td></tr>
      </tfoot>
    </table>
  </section>
</template>

<style scoped>
.tax-summary { padding: 10px 0 0; max-width: 100%; }
.tax-title { font-weight: 700; }
.tax-note { margin: 4px 0; color: #4b5563; }
table { border-collapse: collapse; width: min(100%, 38rem); margin-top: 4px; font-variant-numeric: tabular-nums; }
th, td { padding: 4px 8px; border: 1px solid #d1d5db; }
th { background: #e5f3fa; text-align: start; }
td { text-align: end; white-space: nowrap; }
</style>
