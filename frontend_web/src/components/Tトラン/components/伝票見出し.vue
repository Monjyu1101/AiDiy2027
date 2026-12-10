<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import type { 伝票税額 } from '../../../types';
import InvoiceTaxSummary from './伝票税額表示.vue';

defineProps<{ summary: 伝票税額 | null; status: string }>();
</script>

<template>
  <div class="voucher-heading">
    <div class="voucher-heading-grid">
      <div class="voucher-heading-fields"><slot /></div>
      <div class="voucher-heading-tax">
        <InvoiceTaxSummary :summary="summary" :status="status" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.voucher-heading { container: voucher-heading / inline-size; padding-top: 8px; }
.voucher-heading-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  column-gap: 16px;
}
.voucher-heading-tax {
  border-inline-start: 1px solid #91a7b6;
  padding-inline-start: 16px;
  min-width: 0;
}
@container voucher-heading (max-width: 760px) {
  .voucher-heading-grid { grid-template-columns: minmax(0, 1fr); row-gap: 10px; }
  .voucher-heading-tax {
    border-inline-start: 0;
    border-block-start: 1px solid #91a7b6;
    padding-inline-start: 0;
    padding-block-start: 10px;
  }
}
</style>
