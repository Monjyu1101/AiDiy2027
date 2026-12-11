<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
defineProps<{ label: string; value: string; options?: string[]; hint?: string }>();
const emit = defineEmits<{ change: [value: string] }>();
function change(event: Event) {
  if (event instanceof InputEvent && event.isComposing) return;
  emit('change', (event.target as HTMLInputElement | HTMLSelectElement).value);
}
</script>
<template>
  <select v-if="options" class="filter-input" :aria-label="label + 'フィルタ'" :value="value" @change="change">
    <option value="">すべて</option>
    <option v-for="option in options" :key="option">{{ option }}</option>
  </select>
  <input v-else class="filter-input" type="text" :aria-label="label + 'フィルタ'" :title="hint"
    :value="value" maxlength="160" @input="change" @compositionend="change">
</template>
