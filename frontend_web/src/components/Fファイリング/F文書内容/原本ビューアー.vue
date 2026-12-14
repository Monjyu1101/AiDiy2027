<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
     Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup lang="ts">
import { ref, watch } from 'vue';
import { 原本取得, 解析形式判定, 最大ファイル, type 文書 } from './文書API';

const props = defineProps<{ 原本: 文書 | null; 選択ファイル: File | null }>();
const url = ref(''), 案内 = ref(''), PDF = ref(false), 倍率 = ref(100);
const 本文 = ref<string | null>(null);
const 再試行 = ref(0), 取得失敗 = ref(false);

watch([() => props.原本, () => props.選択ファイル, 再試行], async ([row, file], _, cleanup) => {
  url.value = ''; 本文.value = null;
  倍率.value = 100;
  取得失敗.value = false;
  if (!row && !file) {
    案内.value = 'PDFまたは画像を選択すると、ここに表示されます。';
    return;
  }
  const format = 解析形式判定(file ?? { name: row!.ファイル名, type: '' });
  if (!format) {
    案内.value = 'この形式はプレビューに対応していません。';
    return;
  }
  PDF.value = format === 'pdf';
  if (PDF.value && navigator.pdfViewerEnabled === false) {
    案内.value = 'このブラウザーではPDFを表示できません。';
    return;
  }
  const controller = new AbortController();
  let objectUrl = '';
  cleanup(() => {
    controller.abort();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  });
  案内.value = '原本を読み込んでいます…';
  try {
    const blob = file ?? (await 原本取得(row!.文書ID, controller.signal)).data;
    if (controller.signal.aborted) return;
    if (!(blob instanceof Blob) || !blob.size || blob.size > 最大ファイル) throw new Error();
    // 取得した原本は octet-stream。PDFの先頭を確認してから埋め込み用の型を付ける。
    if (format === 'text') {
      const limit = 64 * 1024;
      const bytes = await blob.slice(0, limit).arrayBuffer();
      if (controller.signal.aborted) return;
      let value: string;
      try { value = new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: blob.size > limit }); }
      catch { value = new TextDecoder('shift_jis').decode(bytes); }
      本文.value = value + (blob.size > limit ? '\n…（先頭64 KiBを表示）' : '');
      案内.value = '';
      return;
    }
    if (format === 'pdf') {
      const header = await blob.slice(0, 5).text();
      if (controller.signal.aborted) return;
      if (header !== '%PDF-') {
        案内.value = 'PDFの内容を確認できませんでした。';
        return;
      }
    }
    objectUrl = URL.createObjectURL(format === 'pdf' ? blob.slice(0, blob.size, 'application/pdf') : blob);
    url.value = objectUrl;
    案内.value = '';
  } catch {
    if (controller.signal.aborted) return;
    案内.value = '原本を読み込めませんでした。';
    取得失敗.value = !!row;
  }
}, { immediate: true });
</script>

<template>
  <section class="viewer" aria-label="原本ビューアー">
    <div v-if="案内" class="notice" role="status">
      {{ 案内 }}
      <button v-if="取得失敗" type="button" @click="再試行++">再読み込み</button>
    </div>
    <pre v-else-if="本文 !== null" class="text-preview" aria-label="原本テキストのプレビュー">{{ 本文 }}</pre>
    <iframe v-else-if="PDF" title="原本PDFのプレビュー" :src="url + '#navpanes=0&view=FitH'" />
    <template v-else>
      <div class="zoom">
        <button type="button" aria-label="画像を縮小" :disabled="倍率 <= 50" @click="倍率 -= 25">−</button>
        <button type="button" aria-label="画像を全体表示" @click="倍率 = 100">{{ 倍率 }}%</button>
        <button type="button" aria-label="画像を拡大" :disabled="倍率 >= 400" @click="倍率 += 25">＋</button>
      </div>
      <div class="image-area">
        <img :key="url" :src="url" :style="{ width: 倍率 + '%', height: 倍率 + '%' }"
          alt="取り込んだ原本のプレビュー" @error="案内 = '画像を表示できませんでした。'">
      </div>
    </template>
  </section>
</template>

<style scoped>
.viewer {
  position: sticky; top: 0; display: flex; flex-direction: column; box-sizing: border-box;
  height: max(380px, calc(100dvh - 208px)); min-width: 0; overflow: hidden;
  background: #eef2f5; border: 1px solid #c3ced6; border-radius: 4px;
}
.text-preview { margin: 0; padding: 1rem; width: 100%; white-space: pre-wrap; overflow: auto; overflow-wrap: anywhere; }
iframe { width: 100%; height: 100%; border: 0; }
.notice { margin: auto; padding: 20px; color: #455a64; text-align: center; }
.zoom { display: flex; justify-content: center; gap: 6px; padding: 6px; background: #37474f; }
button { border: 1px solid #c3ced6; border-radius: 4px; padding: 4px 10px; background: white; cursor: pointer; }
button:disabled { opacity: .6; cursor: default; }
.image-area { flex: 1; min-height: 0; overflow: auto; display: grid; grid-template: 100% / 100%; }
img { object-fit: contain; max-width: none; margin: auto; }
@media (max-width: 900px) {
  .viewer { position: static; height: 65dvh; min-height: 320px; }
}
</style>
