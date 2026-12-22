// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import assert from 'node:assert/strict';
import {codexCatalog, claudeCatalog, googleCatalog, openrouterCatalog} from '../runtime/model_catalog.mjs';
import {safeDetails} from '../runtime/model_probe.mjs';
import {modelCapability} from '../diag/モデル情報/model_capabilities.mjs';
import {hermesModelsInfo} from '../diag/モデル情報/hermes_info.mjs';
import {piModelsInfo} from '../diag/モデル情報/pi_info.mjs';
import {testKey} from '../diag/モデル情報/key_status.mjs';
import {modelsInfo} from '../diag/モデル情報/models_info.mjs';
import {codexModelsInfo, codexCodeModels} from '../diag/モデル情報/codex_info.mjs';

test('capabilities survive validation and follow the exact provider and model', () => {
  const openaiOauth = safeDetails(codexCatalog({models:[{
    slug:'gpt-6.2-sol', context_window:272000, max_context_window:872000,
    supported_reasoning_levels:[{effort:'low'},{effort:'max'},{effort:'ultra'}],
  }, {slug:'gpt-6.2-sol-unlisted', context_window:480000,max_context_window:872000}]}), []);
  const anthropic = safeDetails(claudeCatalog({data:[{
    id:'claude-sonnet-5-5', max_tokens:128000, max_input_tokens:1000000,
    capabilities:{effort:{supported:false}},
  }]}), []);
  const gemini = safeDetails(googleCatalog([{name:'models/gemini-helium',supported_actions:['generateContent'],input_token_limit:700000}]), []);
  const info = (プロバイダ, モデル) => ({プロバイダ, 状態:'OK', chat:{モデル}});
  const input = {
    chatModels:{
      openai_chat:{models:{'gpt-6.2-sol':'Sol','gpt-6.2-sol-new':'Unknown'}},
      google_chat:{models:{'gemini-helium':'Helium'}},
    },
    codeModels:{aidiy_hermes:{models:{'openai_oauth/gpt-6.2-sol':'OAuth Sol','openai_oauth/gpt-6.2-sol-unlisted':'Unknown OAuth'}},agy_cli:{models:{'gemini-helium':'AGY'}}},
    providerInfos:[info('openai_oauth',openaiOauth),info('claude',anthropic),info('google',gemini)],
  };
  const h = hermesModelsInfo(input);
  assert.deepEqual(h.openai_oauth.models['gpt-6.2-sol'],{label:'OAuth Sol',max_tokens:1050000,effort_list:['low','max']});
  assert.equal(h.openai_chat.models['gpt-6.2-sol'].max_tokens,1050000);
  assert.deepEqual(h.openai_oauth.models['gpt-6.2-sol-unlisted'], {label:'Unknown OAuth',max_tokens:480000});
  assert.equal(h.openai_chat.models['gpt-6.2-sol-new'],'Unknown');
  assert.equal(h.claude_chat.models['claude-sonnet-5-5'].max_tokens,1000000);
  assert.deepEqual(h.claude_chat.models['claude-sonnet-5-5'].effort_list,[]);
  assert.equal(h.google_chat.models['gemini-helium'].max_tokens,700000);
  assert.equal(h.google_chat.models['gemini-helium'].effort_list.at(-1),'xhigh');
  assert.deepEqual(modelCapability('google_chat','gemini-helium'),{max_tokens:1048576,effort_list:['minimal','low','medium','high','xhigh']});
  assert.deepEqual(h.agy_cli.models['gemini-helium'],{label:'AGY',effort_list:['low','medium','high','xhigh']});
  const p = piModelsInfo(input), c = codexModelsInfo(input);
  assert.deepEqual(p,c);
  assert.equal(p.openai_oauth.models['gpt-6.2-sol'],'OAuth Sol');
  assert.deepEqual(p.openai_oauth.model_info['gpt-6.2-sol'],h.openai_oauth.models['gpt-6.2-sol']);
  assert.equal(codexCodeModels(c)['openai_oauth/gpt-6.2-sol'],'OAuth Sol');
});

test('OpenRouter takes the concrete routed window and exact allowed efforts', () => {
  const created = 1_700_000_000;
  const details = safeDetails(openrouterCatalog({data:[
    {id:'vendor/model', created, context_length:500000, top_provider:{context_length:320000,max_completion_tokens:10000},
      reasoning:{supported_efforts:['xhigh','low','none','unknown'],mandatory:true}},
    {id:'vendor/model:free',created,context_length:128000,reasoning:{supported_efforts:null}},
    {id:'vendor/budget',created,context_length:160000,reasoning:{supports_max_tokens:true}},
    {id:'openrouter/auto',created,context_length:1000000},
  ]},new Date(created*1000)), []);
  const input = {
    providerInfos:[{プロバイダ:'openrt_chat',chat:{モデル:details}}],
    chatModels:{
      openrt_chat:{models:{'vendor/model':'Paid','vendor/budget':'Budget','openrouter/auto':'Auto'}},
      openrt_free:{models:{'vendor/model:free':'Free'}},
    },
  };
  const h=hermesModelsInfo(input);
  assert.deepEqual(h.openrt_chat.models['vendor/model'],{label:'Paid',max_tokens:320000,effort_list:['low','xhigh']});
  assert.deepEqual(h.openrt_chat.models['vendor/budget'],{label:'Budget',max_tokens:160000});
  assert.equal(h.openrt_chat.models['openrouter/auto'],'Auto');
  assert.deepEqual(h.openrt_free.models['vendor/model:free'],{label:'Free',max_tokens:128000,effort_list:['none','minimal','low','medium','high','xhigh','max']});
  assert.deepEqual(piModelsInfo(input).openrt_chat.model_info['vendor/model'],h.openrt_chat.models['vendor/model']);
  assert.deepEqual(codexModelsInfo(input).openrt_free.model_info['vendor/model:free'],h.openrt_free.models['vendor/model:free']);
});

test('Grok OAuth preserves an authenticated exact limit without changing the fixed candidates', async () => {
  const provider={id:'grok',名前:'Grok',設定済み:true};
  const modelDetails=[{model_id:'grok-4.7',トークン数:'500000'},{model_id:'not-a-candidate',トークン数:'999999'}];
  const get=async 状態=>modelsInfo(provider,{状態,モデル詳細:modelDetails});
  const ok=await get('OK'), fallback=await get('PASS');
  const h=hermesModelsInfo({providerInfos:[ok]});
  assert.equal(h.grok_oauth.models['grok-4.7'].max_tokens,500000);
  assert.equal(h.grok_oauth.models['grok-4.7'].effort_list,undefined);
  assert.equal(h.grok_oauth.models['not-a-candidate'],undefined);
  assert.equal(typeof hermesModelsInfo({providerInfos:[fallback]}).grok_oauth.models['grok-4.7'],'string');
});

test('advertised Persistent survives OAuth probe and is written only for AiDiy Codex Astra', async () => {
  const id = 'gpt-6.3-astra', sol = 'gpt-6.2-sol';
  const fromProbe = safeDetails(codexCatalog({models:[id, sol].map(slug => ({
    slug,
    context_window:272000,
    supported_reasoning_levels:['high','max','persistent'].map(effort => ({effort})),
  }))}), []);
  const result = await testKey('openai_oauth', {run:async (_action, id)=>({data:{
    id, 状態:'OK', モデル:fromProbe.map(row=>row.model_id), モデル詳細:fromProbe,
  }})});
  assert.equal(result.モデル詳細.find(row=>row.model_id===id).codex_persistent,true);
  assert.equal(result.モデル詳細.find(row=>row.model_id===sol).codex_persistent,undefined);
  const wrong = await testKey('openai', {run:async (_action, id)=>({data:{
    id, 状態:'OK', モデル:fromProbe.map(row=>row.model_id), モデル詳細:fromProbe,
  }})});
  assert.ok(wrong.モデル詳細.every(row=>row.codex_persistent===undefined));
  const oauth = await modelsInfo({id:'openai_oauth', 設定済み:true}, result);
  const input = {
    chatModels:{openai_chat:{models:{[id]:'API Astra'}}},
    codeModels:oauth.code,
    providerInfos:[oauth],
  };
  const codex = codexModelsInfo(input);
  assert.deepEqual(codex.openai_oauth.model_info[id].effort_list, ['high','max','persistent']);
  assert.deepEqual(codex.openai_oauth.model_info[sol].effort_list, ['high','max']);
  assert.ok(!codex.openai_chat.model_info[id].effort_list.includes('persistent'));
  assert.deepEqual(piModelsInfo(input).openai_oauth.model_info[id].effort_list, ['high','max']);
  assert.deepEqual(hermesModelsInfo(input).openai_oauth.models[id].effort_list, ['high','max']);
  assert.ok(!codexModelsInfo({...input,providerInfos:[{...oauth,状態:'NG'}]})
    .openai_oauth.model_info[id].effort_list.includes('persistent'));
  const without = await modelsInfo({id:'openai_oauth', 設定済み:true}, {
    状態:'OK', モデル詳細:fromProbe.map(({codex_persistent, ...row}) => row),
  });
  assert.deepEqual(codexModelsInfo({...input,providerInfos:[without]}).openai_oauth.model_info[id].effort_list, ['high','max']);
});

test('Claude 5.6 annotates the native API IDs without copying limits to Copilot',()=>{
 for (const family of ['opus','sonnet']) {
  const api=modelCapability('claude_chat',`claude-${family}-5-6`);
  assert.deepEqual(api,{max_tokens:1000000,effort_list:['low','medium','high','xhigh','max']});
  assert.deepEqual(modelCapability('copilot_cli',`claude-${family}-5.6`),{effort_list:['low','medium','high','xhigh','max']});
 }
});
