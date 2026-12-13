import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {aidiyGeminiModelsInfo,AIDIY_GEMINI_MODELS_FILE} from '../diag/モデル情報/aidiy_gemini_info.mjs';
import {writeModelsInfo} from '../diag/モデル情報/models_info.mjs';

const GOOGLE_OAUTH_MODELS_FILE='google_oauth_models_info.json';
const save = (file,value) => writeFile(file,JSON.stringify(value),'utf8');
async function fixture(t) {
  const projectRoot=await mkdtemp(path.join(os.tmpdir(),'diag-gemini-models-'));
  t.after(()=>rm(projectRoot,{recursive:true,force:true}));
  return {projectRoot};
}
test('old Google OAuth output is removed and Gemini candidates are replaced',async t=>{
 const {projectRoot:directory}=await fixture(t);
 const model='gemini-fixture-exclusive';
 const info={プロバイダ:'google_oauth',専用:'aidiy_gemini',状態:'OK',models:{[model]:model}};
 await save(path.join(directory,GOOGLE_OAUTH_MODELS_FILE),info);
 await save(path.join(directory,AIDIY_GEMINI_MODELS_FILE),{models:{['google_oauth/'+model]:model},model_info:{['google_oauth/'+model]:{max_tokens:100}}});
 const rows = [
   {id:'google',名前:'Gemini (API)'},
   {id:'freeai',名前:'FreeAI (Gemini)'},
 ];
 const api = model_id => ({状態:'OK',モデル:[model_id],モデル詳細:[{model_id,モダリティ:'text->text'}]});
 const names=await writeModelsInfo(rows,{google:api('gemini-paid'),freeai:api('gemini-free')}, {directory,installedClis:{aidiy_gemini:true},configReader:()=> '{}',googleOAuthInfoFn:async()=>assert.fail('Google OAuth must not be queried')});
 assert.ok(!names.includes(GOOGLE_OAUTH_MODELS_FILE));
 assert.ok(names.includes(AIDIY_GEMINI_MODELS_FILE));
 const combined=JSON.parse(await readFile(path.join(directory,AIDIY_GEMINI_MODELS_FILE),'utf8'));
 assert.equal(combined.専用,'aidiy_gemini');
 assert.deepEqual(Object.keys(combined.models),['google_chat/gemini-paid','freeai_chat/gemini-free']);
 assert.ok(!(await readdir(directory)).includes(GOOGLE_OAUTH_MODELS_FILE));
 for (const name of (await readdir(directory)).filter(x=>x.endsWith('.json'))) {
   assert.doesNotMatch(await readFile(path.join(directory,name),'utf8'), /google_oauth|gemini-fixture-exclusive/);
 }
 await writeModelsInfo([],{}, {directory,installedClis:{aidiy_gemini:true},configReader:()=> '{}'});
 assert.ok(!(await readdir(directory)).includes(GOOGLE_OAUTH_MODELS_FILE));
 assert.doesNotMatch(await readFile(path.join(directory,AIDIY_GEMINI_MODELS_FILE),'utf8'),/google_oauth/);
});

test('Gemini catalog ignores the retired Google OAuth source',()=>{
 const info=aidiyGeminiModelsInfo({oauthInfo:{プロバイダ:'google_oauth',専用:'aidiy_gemini',状態:'OK',models:{'gemini-stale':'Stale'}},
   chatModels:{google_chat:{models:{'gemini-valid':'Valid'}},freeai_chat:{models:{'gemini-free':'Free'}}}});
 assert.deepEqual(info.models,{'google_chat/gemini-valid':'Valid','freeai_chat/gemini-free':'Free'});
});

test('installed Gemini feeds only its scoped Code, Navi and prediction routes with model capabilities',async t=>{
 const {projectRoot:directory}=await fixture(t);
 const id='gemini-4-hydrogen';
 const qualified='google_chat/'+id;
 await writeModelsInfo([{id:'google',名前:'Gemini (API)'}],{google:{状態:'OK',モデル:[id],モデル詳細:[{model_id:id,モダリティ:'text->text'}]}}, {directory,installedClis:{aidiy_gemini:true},configReader:()=> '{}',googleOAuthInfoFn:async()=>assert.fail('Google OAuth must not be queried')});
 const load=async name=>JSON.parse(await readFile(path.join(directory,name+'_models_info.json'),'utf8'));
 const dedicated=await load('aidiy_gemini');
 assert.equal(dedicated.model_info[qualified].max_tokens,1048576);
 assert.deepEqual(dedicated.model_info[qualified].effort_list,['low','medium','high','xhigh']);
 for(const consumer of ['code','navi','prediction']){
   const sections=await load(consumer);
   assert.ok(sections.aidiy_gemini.models[qualified],consumer);
   assert.doesNotMatch(JSON.stringify(Object.entries(sections).filter(([key])=>key!=='aidiy_gemini')),/google_oauth/);
 }
 for(const other of ['chat','live','aidiy_hermes','aidiy_pi','aidiy_codex']) assert.doesNotMatch(JSON.stringify(await load(other)),/google_oauth/);
});

// 専用JSONはGemini形式、候補・表示名・能力はPiと完全一致する。
test('Gemini shares Pi candidates including OpenAI OAuth and external CLI routes',async t=>{
 const {projectRoot:directory}=await fixture(t);
 const providers=[{id:'openai_oauth',名前:'OAuth'},{id:'google',名前:'Google'}];
 const results={openai_oauth:{状態:'OK',モデル:['gpt-6.2-sol'],モデル詳細:[{model_id:'gpt-6.2-sol',モダリティ:'text->text'}]},
   google:{状態:'OK',モデル:['gemini-4-hydrogen'],モデル詳細:[{model_id:'gemini-4-hydrogen',モダリティ:'text->text'}]}};
 await writeModelsInfo(providers,results,{directory,installedClis:{aidiy_gemini:true,codex_cli:true},configReader:()=> '{}'});
 const load=async name=>JSON.parse(await readFile(path.join(directory,name+'_models_info.json'),'utf8'));
 const pi=await load('aidiy_pi'),gemini=await load('aidiy_gemini');
 const models={},metadata={};
 for(const [provider,entry] of Object.entries(pi))for(const [id,label] of Object.entries(entry.models)){
   models[provider+'/'+id]=label;
   if(entry.model_info?.[id])metadata[provider+'/'+id]=entry.model_info[id];
 }
 assert.deepEqual(gemini.models,models);assert.deepEqual(gemini.model_info,metadata);
 assert.ok(gemini.models['openai_oauth/gpt-6.2-sol']);assert.ok(gemini.models['codex_cli/same']);
 for(const name of ['navi','prediction']){
   const candidates=(await load(name)).aidiy_gemini.models;
   assert.ok(candidates['openai_oauth/gpt-6.2-sol']);
   assert.ok(!Object.keys(candidates).some(id=>id.startsWith('codex_cli/')));
 }
});
