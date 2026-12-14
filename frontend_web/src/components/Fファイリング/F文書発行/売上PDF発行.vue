<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { ref } from 'vue';
import apiClient from '../../../api/client';
import { 文書エラー } from '../F文書内容/文書API';

const props = defineProps<{ 伝票ID?: string; 無効?: boolean }>();
const emit = defineEmits<{ 完了: [] }>();
const 伝票 = ref(''), 処理中 = ref(false), エラー = ref('');

async function 発行() {
  const id = (props.伝票ID || 伝票.value).trim();
  if (処理中.value || props.無効 || !id) return;
  処理中.value = true;
  エラー.value = '';
  try {
    const { data } = await apiClient.post('/core/F文書発行/売上登録', { 売上伝票ID: id });
    if (data.status !== 'OK') throw new Error(data.message || '発行依頼を登録できませんでした。');
    emit('完了');
  } catch (error) {
    エラー.value = 文書エラー(error, 'PDF文書発行依頼を登録できませんでした。');
  } finally {
    処理中.value = false;
  }
}
</script>

<template>
  <form class="sales-issue-form" @submit.prevent="発行">
    <label v-if="!伝票ID" class="sales-issue-id">
      <span>売上伝票ID</span>
      <input v-model="伝票" class="detail-input" :disabled="無効 || 処理中" maxlength="100" required>
    </label>
    <button type="submit" class="btn btn-primary" :disabled="無効 || 処理中 || !(伝票ID || 伝票.trim())">PDF文書発行</button>
    <p v-if="エラー" class="message-error" role="alert">{{ エラー }}</p>
  </form>
</template>

<style scoped>
.sales-issue-form, .sales-issue-id { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; }
.sales-issue-id input { width: 12rem; max-width: 100%; }
</style>
