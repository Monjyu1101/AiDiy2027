// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withModelEfforts} from '../aidiy-model-catalog.mjs';

test('engine-specific catalogs retain dynamic capabilities, windows and explicit unsupported efforts',()=>{
 const dir=mkdtempSync(join(tmpdir(),'aidiy-efforts-'));
 try {
  const row={label:'Dynamic',max_tokens:200000,effort_list:['low','medium','high']};
  writeFileSync(join(dir,'hermes_models_info.json'),JSON.stringify({openrt_chat:{models:{'vendor/new':row}}}));
  writeFileSync(join(dir,'pi_models_info.json'),JSON.stringify({openrt_chat:{models:{'vendor/new':'Pi'},model_info:{'vendor/new':{...row,max_tokens:300000}}}}));
  writeFileSync(join(dir,'aidiy_codex_models_info.json'),JSON.stringify({openrt_chat:{models:{'vendor/new':'Codex'},model_info:{'vendor/new':{...row,max_tokens:400000}}},openai_chat:{models:{'gpt-6.2-sol':'Unsupported'},model_info:{'gpt-6.2-sol':{effort_list:[]}}}}));
  for(const [engine,limit] of [['hermes',200000],['pi',300000],['codex',400000]]) {
   const [item]=withModelEfforts(`aidiy_${engine}`,[{id:'openrt_chat/vendor/new',label:'Model'}],dir);
   assert.deepEqual(item.effort_list,['low','medium','high']);assert.equal(item.max_tokens,limit);
  }
  assert.deepEqual(withModelEfforts('aidiy_codex',[{id:'openai_chat/gpt-6.2-sol'}],dir)[0].effort_list,[]);
  assert.deepEqual(withModelEfforts('aidiy_hermes',[{id:'same'}],dir),[{id:'same'}]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
