// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import assert from 'node:assert/strict';
import {codexCatalog, claudeCatalog, googleCatalog} from '../runtime/model_catalog.mjs';
import {safeDetails} from '../runtime/model_probe.mjs';
import {hermesModelsInfo} from '../diag/モデル情報/hermes_info.mjs';
import {piModelsInfo} from '../diag/モデル情報/pi_info.mjs';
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
  const gemini = safeDetails(googleCatalog([{name:'models/gemini-4-hydrogen',supported_actions:['generateContent'],input_token_limit:700000}]), []);
  const info = (プロバイダ, モデル) => ({プロバイダ, 状態:'OK', chat:{モデル}});
  const input = {
    chatModels:{
      openai_chat:{models:{'gpt-6.2-sol':'Sol','gpt-6.2-sol-new':'Unknown'}},
      gemini_chat:{models:{'gemini-4-hydrogen':'Hydrogen'}},
    },
    codeModels:{aidiy_hermes:{models:{'openai_oauth/gpt-6.2-sol':'OAuth Sol','openai_oauth/gpt-6.2-sol-unlisted':'Unknown OAuth'}},agy_cli:{models:{'gemini-4-hydrogen':'AGY'}}},
    providerInfos:[info('openai_oauth',openaiOauth),info('claude',anthropic),info('gemini',gemini)],
  };
  const h = hermesModelsInfo(input);
  assert.deepEqual(h.openai_oauth.models['gpt-6.2-sol'],{label:'OAuth Sol',max_tokens:1050000,effort_list:['low','max']});
  assert.equal(h.openai_chat.models['gpt-6.2-sol'].max_tokens,1050000);
  assert.deepEqual(h.openai_oauth.models['gpt-6.2-sol-unlisted'], {label:'Unknown OAuth',max_tokens:480000});
  assert.equal(h.openai_chat.models['gpt-6.2-sol-new'],'Unknown');
  assert.equal(h.claude_chat.models['claude-sonnet-5-5'].max_tokens,1000000);
  assert.equal(h.claude_chat.models['claude-sonnet-5-5'].effort_list,undefined);
  assert.equal(h.gemini_chat.models['gemini-4-hydrogen'].max_tokens,700000);
  assert.equal(h.gemini_chat.models['gemini-4-hydrogen'].effort_list.at(-1),'xhigh');
  assert.equal(h.agy_cli.models['gemini-4-hydrogen'],'AGY');
  const p = piModelsInfo(input), c = codexModelsInfo(input);
  assert.deepEqual(p,c);
  assert.equal(p.openai_oauth.models['gpt-6.2-sol'],'OAuth Sol');
  assert.deepEqual(p.openai_oauth.model_info['gpt-6.2-sol'],h.openai_oauth.models['gpt-6.2-sol']);
  assert.equal(codexCodeModels(c)['openai_oauth/gpt-6.2-sol'],'OAuth Sol');
});
