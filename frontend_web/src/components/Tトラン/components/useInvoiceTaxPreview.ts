// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import { computed, ref, watch } from 'vue';
import apiClient from '../../../api/client';
import type { 伝票税額 } from '../../../types';

export function useInvoiceTaxPreview(
  endpoint: string,
  readInput: () => object | null,
  readSaved: () => 伝票税額 | null,
  readOnly: () => boolean,
) {
  const input = computed(() => {
    const value = readOnly() ? null : readInput();
    return value ? JSON.stringify(value) : null;
  });
  const initial = ref<string | null>(null);
  const saved = computed(() => readOnly() || Boolean(readSaved() && initial.value === input.value));
  const pending = ref(false);
  const error = ref('');
  const preview = ref<伝票税額 | null>(null);

  watch([input, saved], ([body, showSaved], _, cleanup) => {
    pending.value = Boolean(body && !showSaved);
    error.value = '';
    preview.value = null;
    if (!body || showSaved) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await apiClient.post(endpoint, JSON.parse(body), { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data.status !== 'OK') error.value = data.message || '税額を計算できませんでした。';
        else preview.value = data.data;
      } catch {
        if (!controller.signal.aborted) error.value = '税額を計算できませんでした。';
      } finally {
        if (!controller.signal.aborted) pending.value = false;
      }
    }, 180);
    cleanup(() => {
      clearTimeout(timer);
      controller.abort();
    });
  }, { immediate: true });

  return {
    markSaved: () => { initial.value = input.value; },
    summary: computed(() => saved.value ? readSaved() : preview.value),
    status: computed(() => {
      if (saved.value) return readSaved() ? '保存済み' : '保存済みの税額はありません。';
      if (error.value) return error.value;
      if (pending.value) return '計算中…';
      return preview.value ? '試算（未保存）' : '日付と明細を入力すると試算を表示します。';
    }),
  };
}
