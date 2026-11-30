<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
-->
<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { 添付Blob, 添付を保存 } from './添付';
import { エラー表示, 日誌添付取得 } from './日誌API';
import type { 日誌添付対象 } from './日誌API';

const props = defineProps<{ 添付: 日誌添付対象 }>();
const emit = defineEmits<{ 拡大: [日誌添付対象]; エラー: [string] }>();
const 画像ボタン = ref<HTMLButtonElement | null>(null);
const 縮小URL = ref('');
const 失敗 = ref(false);
const 保存中 = ref(false);
let observer: IntersectionObserver | undefined;
let 終了 = false;

async function 縮小取得() {
  try {
    const file = await 日誌添付取得(props.添付, true);
    if (終了) return;
    if (file.MIME !== 'image/png') throw new Error('縮小画像の形式が不正です。');
    縮小URL.value = URL.createObjectURL(添付Blob(file.base64内容, file.MIME));
  } catch {
    if (!終了) 失敗.value = true;
  }
}

onMounted(() => {
  const button = 画像ボタン.value;
  if (!button) return;
  observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer?.disconnect();
    void 縮小取得();
  });
  observer.observe(button);
});
onUnmounted(() => {
  終了 = true;
  observer?.disconnect();
  if (縮小URL.value) URL.revokeObjectURL(縮小URL.value);
});

async function ダウンロード() {
  if (保存中.value) return;
  保存中.value = true;
  try {
    const file = await 日誌添付取得(props.添付);
    添付を保存(file.ファイル名, file.base64内容);
  } catch (error) {
    emit('エラー', エラー表示(error, '添付ファイルをダウンロードできませんでした。'));
  } finally {
    保存中.value = false;
  }
}
</script>

<template>
  <div class="attachment-item" :class="{ 'has-image': 添付.画像 }">
    <button type="button" class="attachment-name" :title="添付.ファイル名"
      :aria-label="`${添付.ファイル名} をダウンロード`" :disabled="保存中" @click.stop="ダウンロード">
      {{ 添付.ファイル名 }}
    </button>
    <button v-if="添付.画像" ref="画像ボタン" type="button" class="attachment-thumb"
      :aria-label="`${添付.ファイル名} を拡大表示`" @click.stop="emit('拡大', 添付)">
      <img v-if="縮小URL && !失敗" :src="縮小URL" alt="" @error="失敗 = true">
      <span v-else>{{ 失敗 ? '画像を開く' : '写真を読込中…' }}</span>
    </button>
  </div>
</template>

<style scoped>
.attachment-item {
  height: var(--diary-file-height);
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.attachment-item.has-image { height: calc(var(--diary-file-height) + var(--diary-thumb-height)); }
.attachment-name {
  flex: none;
  max-width: 100%;
  height: var(--diary-file-height);
  padding: 0 2px;
  border: 0;
  background: none;
  color: #075c9e;
  font: inherit;
  text-decoration: underline;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}
.attachment-thumb {
  flex: none;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: min(100%, 124px);
  height: calc(var(--diary-thumb-height) - 4px);
  padding: 2px;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: #f8fafc;
  color: #334155;
  font-size: 12px;
  cursor: zoom-in;
}
.attachment-thumb img { display: block; width: 100%; height: 100%; min-height: 0; object-fit: contain; }
</style>
