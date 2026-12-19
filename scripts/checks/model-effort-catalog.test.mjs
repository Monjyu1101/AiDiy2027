// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {hermesModelsInfo} from '../../frontend_diag/diag/モデル情報/hermes_info.mjs';
import {piModelsInfo} from '../../frontend_diag/diag/モデル情報/pi_info.mjs';
import {codexModelsInfo} from '../../frontend_diag/diag/モデル情報/codex_info.mjs';
import {withModelEfforts} from '../aidiy-model-catalog.mjs';

test('engine-specific catalogs retain dynamic capabilities, windows and explicit unsupported efforts',()=>{
 const dir=mkdtempSync(join(tmpdir(),'aidiy-efforts-'));
 try {
  const row={label:'Dynamic',max_tokens:200000,effort_list:['low','medium','high']};
  writeFileSync(join(dir,'aidiy_hermes_models_info.json'),JSON.stringify({openrt_chat:{models:{'vendor/new':row}}}));
  writeFileSync(join(dir,'aidiy_pi_models_info.json'),JSON.stringify({openrt_chat:{models:{'vendor/new':'Pi'},model_info:{'vendor/new':{...row,max_tokens:300000}}}}));
  writeFileSync(join(dir,'aidiy_codex_models_info.json'),JSON.stringify({openrt_chat:{models:{'vendor/new':'Codex'},model_info:{'vendor/new':{...row,max_tokens:400000}}},openai_chat:{models:{'gpt-6.2-sol':'Unsupported'},model_info:{'gpt-6.2-sol':{effort_list:[]}}}}));
  for(const [engine,limit] of [['hermes',200000],['pi',300000],['codex',400000]]) {
   const [item]=withModelEfforts(`aidiy_${engine}`,[{id:'openrt_chat/vendor/new',label:'Model'}],dir);
   assert.deepEqual(item.effort_list,['low','medium','high']);assert.equal(item.max_tokens,limit);
  }
  assert.deepEqual(withModelEfforts('aidiy_codex',[{id:'openai_chat/gpt-6.2-sol'}],dir)[0].effort_list,[]);
  assert.deepEqual(withModelEfforts('aidiy_hermes',[{id:'same'}],dir),[{id:'same'}]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test('external CLI capabilities are exact and survive all three Diag model catalog formats', () => {
 const cfg = {codeModels: {
  grok_cli: {models: {same: 'same', 'grok-4.7': 'Grok', unknown: 'Unknown'}},
  copilot_cli: {models: {'gemini-3.8-flash': 'Flash', 'gpt-6.2-sol': 'Sol'}},
  claude_cli: {models: {'claude-opus-5-5': 'Opus', 'claude-haiku-4-5': 'Haiku'}},
  agy_cli: {models: {'gemini-4-neon': 'Neon', 'gemini-4-neon-xhigh': 'Pinned Neon'}},
  opencode_cli: {models: {'gpt-6.2-sol': 'Sol', 'openai/gpt-6.1-sol': 'Verified variant'}},
 }};
 for (const write of [hermesModelsInfo, piModelsInfo, codexModelsInfo]) {
  const info = write(cfg);
  const row = (provider, id) => info[provider].model_info?.[id] ?? info[provider].models[id];
  assert.deepEqual(row('grok_cli', 'grok-4.7').effort_list, ['high','xhigh']);
  assert.ok(row('copilot_cli', 'gpt-6.2-sol').effort_list.includes('high'));
  assert.deepEqual(row('claude_cli', 'claude-opus-5-5').effort_list, ['low','medium','high','xhigh','max']);
  assert.ok(row('agy_cli', 'gemini-4-neon').effort_list.includes('xhigh'));
  assert.deepEqual(row('opencode_cli','openai/gpt-6.1-sol').effort_list, ['high']);
  for (const [provider, id] of [['grok_cli','same'], ['grok_cli','unknown'], ['copilot_cli','gemini-3.8-flash'],
   ['claude_cli','claude-haiku-4-5'], ['agy_cli','gemini-4-neon-xhigh'], ['opencode_cli','gpt-6.2-sol']]) {
   assert.equal(row(provider,id)?.effort_list, undefined, `${provider}/${id}`);
  }
 }
});

test('Code・Navi・DiagでCLI候補とAPI候補のエフォートを混同しない', async () => {
 const {modelEfforts,modelWithEffort} = await import('../aidiy-model-effort.mjs');
 const id='gemini-3.8-flash', stale={effort_list:['low','medium','high']};
 for (const [provider,model] of [['copilot_cli',id], ...['aidiy_hermes','aidiy_pi','aidiy_codex'].map(p=>[p,'copilot_cli/'+id])]) {
  assert.deepEqual(modelEfforts(provider,model,stale),[]);
  assert.equal(modelWithEffort(provider,model+',high','high',stale),model);
 }
 assert.deepEqual(modelEfforts('google_chat',id),['low','medium','high']);
 assert.deepEqual(modelEfforts('copilot_cli','gpt-6.2-sol'),['low','medium','high','xhigh']);
 assert.equal(modelWithEffort('aidiy_codex','grok_cli/grok-4.7','xhigh'),'grok_cli/grok-4.7,xhigh');
 assert.equal(modelWithEffort('grok_cli','grok-4.7','medium'),'grok-4.7,high');
 assert.equal(modelWithEffort('copilot_cli','same','high'),'same');
});

test('Gemini exposes the same provider effort choices as Pi',async()=>{
 const {modelEfforts}=await import('../aidiy-model-effort.mjs');
 for(const model of ['openai_oauth/gpt-6.2-sol','google_chat/gemini-helium','openrt_chat/openai/gpt-6.2-sol','claude_chat/claude-opus-5-5'])
   assert.deepEqual(modelEfforts('aidiy_gemini',model),modelEfforts('aidiy_pi',model));
});
