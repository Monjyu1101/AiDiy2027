<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { ref } from 'vue';
import apiClient from '../../../api/client';
import { 文書エラー } from '../F文書内容/文書API';
import { 既定用紙サイズ, 用紙サイズ一覧, 用紙サイズ表示, type 用紙サイズ } from '../用紙サイズ';

const props = defineProps<{ 伝票ID?: string; 無効?: boolean }>();
const emit = defineEmits<{ 完了: [] }>();
const dialog = ref<HTMLDialogElement>();
const 伝票 = ref(''), 用紙 = ref<用紙サイズ>(既定用紙サイズ), 処理中 = ref(false), エラー = ref('');

function 開く() {
  伝票.value = props.伝票ID || '';
  用紙.value = 既定用紙サイズ;
  エラー.value = '';
  dialog.value?.showModal();
}

async function 発行() {
  if (処理中.value || !伝票.value.trim()) return;
  処理中.value = true;
  エラー.value = '';
  try {
    const { data } = await apiClient.post('/core/F文書発行/売上登録', { 売上伝票ID: 伝票.value.trim(), 用紙サイズ: 用紙.value });
    if (data.status !== 'OK') throw new Error(data.message || '発行依頼を登録できませんでした。');
    dialog.value?.close();
    emit('完了');
  } catch (error) {
    エラー.value = 文書エラー(error, 'PDF文書発行依頼を登録できませんでした。');
  } finally {
    処理中.value = false;
  }
}
</script>

<template>
  <button type="button" class="btn btn-primary" :disabled="無効 || 処理中" @click="開く">PDF文書発行</button>
  <dialog ref="dialog" class="issue-dialog" aria-labelledby="sale-issue-title" @cancel="処理中 && $event.preventDefault()">
    <form @submit.prevent="発行">
      <h3 id="sale-issue-title">売上伝票のPDF文書発行</h3>
      <p>保存済みの伝票を発行します。未保存の入力は含まれません。</p>
      <label>売上伝票ID
        <input v-model="伝票" class="detail-input" :readonly="!!伝票ID" :disabled="処理中" maxlength="100" required>
      </label>
      <label>用紙サイズ
        <select v-model="用紙" class="detail-input" :disabled="処理中">
          <option v-for="size in 用紙サイズ一覧" :key="size" :value="size">{{ 用紙サイズ表示(size) }}</option>
        </select>
      </label>
      <p v-if="エラー" class="message-error" role="alert">{{ エラー }}</p>
      <div class="dialog-actions">
        <button type="button" class="btn btn-secondary" :disabled="処理中" @click="dialog?.close()">取消</button>
        <button type="submit" class="btn btn-primary" :disabled="処理中">発行依頼</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.issue-dialog { width: min(30rem, calc(100% - 2rem)); border: 1px solid #bac7d4; border-radius: 10px; padding: 1.2rem; }
.issue-dialog::backdrop { background: #13223877; }
form, label { display: grid; gap: .35rem; }
form { gap: .8rem; }
h3, p { margin: 0; }
.dialog-actions { display: flex; justify-content: flex-end; gap: .5rem; }
</style>
