<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
const 件数制限 = defineModel<boolean>('limit', { required: true });
const 無効も表示 = defineModel<boolean>('inactive', { required: true });
const emit = defineEmits<{ change: [] }>();
defineProps<{ inactiveHint?: string }>();
</script>
<template>
  <div class="table-options">
    <label class="checkbox-label" title="検索結果を最大10,000件に制限">
      <input v-model="件数制限" type="checkbox" @change="emit('change')"> 件数制限
    </label>
    <label class="checkbox-label" :title="inactiveHint">
      <input v-model="無効も表示" type="checkbox" @change="emit('change')"> 無効も表示
    </label>
  </div>
</template>
<style scoped>
.table-options { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; margin-bottom: 8px; }
.checkbox-label { display: inline-flex; align-items: center; gap: 5px; font-size: 14px; color: #5a4a3a; cursor: pointer; user-select: none; }
.checkbox-label input { width: 16px; height: 16px; margin: 0; cursor: pointer; }
</style>
