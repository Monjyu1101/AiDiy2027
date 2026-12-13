<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { computed } from 'vue';
import type { 保守情報 } from './F文書内容/文書API';

const props = defineProps<{ row: 保守情報 | null }>();
const rows = computed(() => (['登録', '更新'] as const).flatMap(prefix => {
  const raw = props.row?.[`${prefix}日時`];
  const date = raw ? new Date(raw) : null;
  const id = props.row?.[`${prefix}利用者ID`];
  const name = props.row?.[`${prefix}利用者名`];
  return [
    [`${prefix}日時`, date && !Number.isNaN(date.getTime()) ? date.toLocaleString('ja-JP') : raw ?? ''],
    [`${prefix}利用者`, name && id && name !== id ? `${name} (${id})` : name || id || ''],
    [`${prefix}端末`, props.row?.[`${prefix}端末ID`] ?? ''],
  ];
}));
</script>

<template>
  <label v-for="[label, value] in rows" :key="label" class="detail-row">
    <span class="detail-label">{{ label }}</span>
    <span class="detail-value"><input :value="value" class="detail-input audit-input" readonly></span>
  </label>
</template>

<style scoped src="../../assets/edit-common.css"></style>
<style scoped src="./F編集共通.css"></style>
<style scoped>
.audit-input { flex: 0 1 320px; min-width: 0; text-align: center; }
</style>
