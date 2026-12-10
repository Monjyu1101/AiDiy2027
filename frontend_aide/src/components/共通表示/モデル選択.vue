<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup>
import {computed,useSlots} from 'vue';
import './モデル選択.css';
import {splitModelEffort, modelEfforts, modelWithEffort, defaultModelEffort} from '../../../../scripts/aidiy-model-effort.mjs';
defineOptions({inheritAttrs: false});
const props=defineProps({modelValue: {type:String, default:''}, provider: String, detail: Object, catalog: Object});
const emit=defineEmits(['update:modelValue','change']);
const slots=useSlots();
function selectionValue() {
  const values=[];
  const visit=nodes=>{for(const node of nodes||[]) {if(node.type==='option')values.push(node.props?.value);if(Array.isArray(node.children))visit(node.children);}};
  visit(slots.default?.());
  return values.includes(parsed.value.model)?parsed.value.model:props.modelValue;
}
const parsed=computed(()=>splitModelEffort(props.modelValue));
function modelDetail(value) {return props.detail || (props.catalog?.[props.provider]?.[splitModelEffort(value).model] ? {effort_list:props.catalog[props.provider][splitModelEffort(value).model]} : undefined);}
const choices=computed(()=>modelEfforts(props.provider,props.modelValue,modelDetail(props.modelValue)));
const effort=computed(()=>choices.value.includes(parsed.value.effort)?parsed.value.effort:defaultModelEffort(choices.value));
function choose(value,level) {emit('update:modelValue',modelWithEffort(props.provider,value,level,modelDetail(value)));emit('change');}
</script>
<template>
  <div class="model-effort-picker">
    <select v-bind="$attrs" :value="selectionValue()" @change="choose($event.target.value, '')"><slot /></select>
    <label class="model-effort-row" :style="{ visibility: choices.length ? undefined : 'hidden' }">エフォート
      <select :value="effort" :disabled="!choices.length || $attrs.disabled" aria-label="エフォート" @change="choose(parsed.model,$event.target.value)"><option v-for="level in choices" :key="level" :value="level">{{level}}</option></select>
    </label>
  </div>
</template>
