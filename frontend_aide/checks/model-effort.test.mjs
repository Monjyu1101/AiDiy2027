// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import * as effort from '../../scripts/aidiy-model-effort.mjs';
const require=createRequire(import.meta.url),vue=require('vue');
const {parse,compileScript}=require('@vue/compiler-sfc'),{transformSync}=require('esbuild');
const descriptor=parse(readFileSync(new URL('../src/components/共通表示/モデル選択.vue',import.meta.url),'utf8')).descriptor;
const script=transformSync(compileScript(descriptor,{id:'effort'}).content,{format:'cjs'}).code;

test('共通選択: 保存済みhighを表示し、旧モデルだけならmedium、再選択はカンマ付きで通知する',()=>{
  const module={exports:{}},events=[],props=vue.reactive({provider:'openai_chat',modelValue:'gpt-6.1-sol,high'});
  const slots={default:()=>[vue.h('option',{value:'gpt-6.1-sol'},'GPT')]};
  vm.runInNewContext(script,{module,require:id=>id==='vue'?{...vue,useSlots:()=>slots}:id.endsWith('.css')?{}:effort});
  const state=module.exports.default.setup(props,{expose(){},emit(name,value){events.push([name,value]);if(name==='update:modelValue')props.modelValue=value;}});
  assert.equal(state.selectionValue(),'gpt-6.1-sol');
  assert.equal(state.effort.value,'high'); assert.equal(events.length,0);
  props.modelValue='gpt-6.1-sol'; assert.equal(state.effort.value,'medium');
  state.choose('gpt-6.1-sol','low');assert.equal(props.modelValue,'gpt-6.1-sol,low');
  state.choose('auto','');assert.equal(props.modelValue,'auto');assert.equal(state.choices.value.length,0);
  props.modelValue='same';assert.equal(state.choices.value.length,0);
  props.provider='openrt_chat';props.modelValue='vendor/new-model';
  props.catalog={openrt_chat:{'vendor/new-model':['low','medium','high']}};
  assert.equal(state.display.value,'vendor/new-model,medium');
  state.choose('vendor/new-model','high');assert.equal(props.modelValue,'vendor/new-model,high');
});

test('対応経路とモデル能力に従い、未対応・制御値へエフォートを追加しない',()=>{
  assert.equal(effort.modelWithEffort('aidiy_pi','openai_oauth/gpt-6.2-sol'),'openai_oauth/gpt-6.2-sol,medium');
  assert.equal(effort.modelWithEffort('openrt_chat','vendor/model','high',{effort_list:['low','medium','high']}),'vendor/model,high');
  assert.equal(effort.modelWithEffort('openai_decisions','auto'),'auto');
  assert.equal(effort.modelWithEffort('openai_chat','gpt-4.1'),'gpt-4.1');
  assert.deepEqual(effort.modelEfforts('aidiy_codex','gemini_chat/gemini-3.8-flash'),[]);
  assert.deepEqual(effort.modelEfforts('copilot_cli','claude-fable-5.2'),['low','medium','high','xhigh','max']);
  assert.equal(effort.modelWithEffort('gemini_chat','gemini-3-pro-preview'),'gemini-3-pro-preview,high');
});
