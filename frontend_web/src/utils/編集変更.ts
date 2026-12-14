// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import { computed, ref } from 'vue';

/** 初期値の投入ではなく、最初の編集操作を記録する。元に戻しても再判定しない。 */
export function use編集変更() {
  const 変更済み = ref(false);
  const 初期化中 = ref(false);
  const 保存中 = ref(false);
  const 保存不可 = computed(() => !変更済み.value || 初期化中.value || 保存中.value);
  let 初期化番号 = 0;

  function 変更した() {
    if (!初期化中.value && !保存中.value) 変更済み.value = true;
  }

  function 入力変更(event: Event) {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      if (target.readOnly || target.type === 'file' || target.type === 'hidden') return;
    } else if (target instanceof HTMLTextAreaElement) {
      if (target.readOnly) return;
    } else if (!(target instanceof HTMLSelectElement)) return;
    if (!target.matches(':disabled')) 変更した();
  }

  function 変更リセット() {
    変更済み.value = false;
  }

  async function 編集初期化(load: () => Promise<void>) {
    const 番号 = ++初期化番号;
    初期化中.value = true;
    変更リセット();
    try { await load(); }
    finally { if (番号 === 初期化番号) 初期化中.value = false; }
  }

  async function 編集保存(save: () => Promise<void>) {
    if (保存不可.value) return;
    保存中.value = true;
    try { await save(); }
    finally { 保存中.value = false; }
  }

  return { 保存不可, 保存中, 変更した, 入力変更, 変更リセット, 編集初期化, 編集保存 };
}
