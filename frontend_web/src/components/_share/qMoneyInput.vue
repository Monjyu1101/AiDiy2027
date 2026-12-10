<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import { 円金額入力, 単価最小単位, 単価表示, 金額表示 } from '../../utils/伝票金額';

const props = defineProps<{ modelValue: string; kind: 'price' | 'amount'; readonly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; blur: [event: FocusEvent] }>();
const editing = ref(false);

function rawValue(value: string): string {
  const valid = props.kind === 'price' ? 単価最小単位(value) : 円金額入力(value);
  return valid === null ? value : value.normalize('NFKC').trim().replace(/,/g, '');
}

const displayed = computed({
  get: () => {
    const value = props.modelValue;
    if (editing.value && !props.readonly) return rawValue(value);
    return (props.kind === 'price' ? 単価表示(value) : 金額表示(value)) || value;
  },
  set: (value: string) => { if (!props.readonly) emit('update:modelValue', value); },
});

function startEdit(event: FocusEvent) {
  if (props.readonly) return;
  const input = event.currentTarget as HTMLInputElement;
  editing.value = true;
  input.value = displayed.value;
  input.select();
}

function focusByMouse(event: MouseEvent) {
  const input = event.currentTarget as HTMLInputElement;
  if (event.button !== 0 || props.readonly || input.ownerDocument.activeElement === input) return;
  // Prevent the first click from collapsing the selection set in the focus handler.
  event.preventDefault();
  input.focus();
}

function finishEdit(event: FocusEvent) {
  editing.value = false;
  emit('blur', event);
}
</script>

<template>
  <input v-model="displayed" type="text" :inputmode="kind === 'price' ? 'decimal' : 'numeric'"
    :readonly="readonly" @mousedown="focusByMouse" @focus="startEdit" @blur="finishEdit" />
</template>
