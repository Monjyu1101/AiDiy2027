// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import { onBeforeUnmount, reactive } from 'vue';

export function F列フィルタ(keys: string[], reload: () => void) {
  const values = reactive<Record<string, string>>(Object.fromEntries(keys.map(key => [key, ''])));
  let timer: number | undefined;
  function change(key: string, value: string) {
    if (!keys.includes(key)) return;
    values[key] = value;
    window.clearTimeout(timer);
    timer = window.setTimeout(reload, 250);
  }
  function restore(saved: unknown) {
    if (!saved || typeof saved !== 'object') return;
    const entries = saved as Record<string, unknown>;
    for (const key of keys) if (typeof entries[key] === 'string') values[key] = entries[key].slice(0, 160);
  }
  function snapshot() {
    return Object.fromEntries(keys.filter(key => values[key].trim()).map(key => [key, values[key].trim()]));
  }
  onBeforeUnmount(() => window.clearTimeout(timer));
  function clear() {
    window.clearTimeout(timer);
    for (const key of keys) values[key] = '';
  }
  return { values, change, restore, snapshot, clear };
}
