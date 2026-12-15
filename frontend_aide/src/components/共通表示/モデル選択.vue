<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE. -->
<script setup>
import {computed,useSlots} from 'vue';
import './モデル選択.css';
import {splitModelEffort, modelEfforts, modelWithEffort, defaultModelEffort} from '../../../../scripts/aidiy-model-effort.mjs';
defineOptions({inheritAttrs: false});
const props=defineProps({modelValue: {type:String, default:''}, provider: String, detail: Object, catalog: Object, settingsMode: Boolean});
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
const choices=computed(()=>{
  if (!props.settingsMode) return modelEfforts(props.provider,props.modelValue,modelDetail(props.modelValue));
  const levels=props.catalog?.[props.provider]?.[parsed.value.model];
  if (!props.provider || !Array.isArray(levels) || ['', 'auto', 'same', '__custom__'].includes(parsed.value.model)) return [];
  return [...new Set(levels.map(level=>splitModelEffort(','+level).effort))]
    .filter(level=>['none','minimal','low','medium','high','xhigh','max','ultra','persistent'].includes(level));
});
const effort=computed(()=>props.settingsMode?parsed.value.effort:choices.value.includes(parsed.value.effort)?parsed.value.effort:defaultModelEffort(choices.value));
const retainedEffort=computed(()=>props.settingsMode && effort.value && !choices.value.includes(effort.value));
function choose(value,level) {
  if (props.settingsMode) {
    const model=splitModelEffort(value).model;
    emit('update:modelValue',level && choices.value.includes(level)?model+','+level:model);
  } else emit('update:modelValue',modelWithEffort(props.provider,value,level,modelDetail(value)));
  emit('change');
}
</script>
<template>
  <div class="model-effort-picker" :class="{ 'model-effort-picker-settings': settingsMode, 'model-effort-picker-has-effort': choices.length || retainedEffort }">
    <select v-bind="$attrs" :value="selectionValue()" @change="choose($event.target.value, '')"><slot /></select>
    <label v-if="settingsMode && (choices.length || retainedEffort)" class="model-effort-row">エフォート
      <select :value="effort" :disabled="$attrs.disabled" aria-label="エフォート" @change="choose(parsed.model,$event.target.value)">
        <option value="">未指定</option>
        <option v-if="retainedEffort" :value="effort" disabled>{{effort}}（保持値）</option>
        <option v-for="level in choices" :key="level" :value="level">{{level}}</option>
      </select>
    </label>
    <label v-else-if="!settingsMode" class="model-effort-row" :style="{ visibility: choices.length ? undefined : 'hidden' }">エフォート
      <select :value="effort" :disabled="!choices.length || $attrs.disabled" aria-label="エフォート" @change="choose(parsed.model,$event.target.value)"><option v-for="level in choices" :key="level" :value="level">{{level}}</option></select>
    </label>
  </div>
</template>
