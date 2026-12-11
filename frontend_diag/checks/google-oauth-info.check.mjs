import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {googleOAuthModelsInfo,GOOGLE_OAUTH_MODELS_FILE,writeGoogleOAuthInfo} from '../diag/モデル情報/google_oauth_info.mjs';
import {aidiyGeminiModelsInfo,AIDIY_GEMINI_MODELS_FILE} from '../diag/モデル情報/aidiy_gemini_info.mjs';
import {writeModelsInfo} from '../diag/モデル情報/models_info.mjs';

const mockRow = models => ({provider:'google_oauth',consumer:'aidiy_gemini',models});
const save = (file,value) => writeFile(file,JSON.stringify(value),'utf8');
async function fixture(t) {
  const projectRoot=await mkdtemp(path.join(os.tmpdir(),'diag-gemini-oauth-'));
  t.after(()=>rm(projectRoot,{recursive:true,force:true}));
  const entry=path.join(projectRoot,'command_gemini','aidiy','aidiy_gemini.mjs');
  for(const file of [entry,path.join(projectRoot,'command_gemini','bundle','gemini.js')]) {
    await mkdir(path.dirname(file),{recursive:true});await writeFile(file,'// fixture');
  }
  return {projectRoot,entry};
}
test('OAuth catalog is requested through the built AiDiy Gemini launcher only',async t=>{
 const {projectRoot,entry}=await fixture(t);
 const info=await googleOAuthModelsInfo({projectRoot,env:{GEMINI_API_KEY:'fixture',google_api_key:'fixture',GOOGLE_CLOUD_ACCESS_TOKEN:'fixture',GOOGLE_APPLICATION_CREDENTIALS:'fixture',PATH:'/fixture'},run:async (exe,args,options)=>{
   assert.equal(exe,process.execPath);assert.deepEqual(args,[entry,'--list-oauth-models']);
   assert.equal(options.shell,false);assert.deepEqual(options.env,{PATH:'/fixture',NO_BROWSER:'true'});
   return {stdout:JSON.stringify(mockRow(['gemini-4-neon','gemini-4-neon','unsafe/fixture','auto']))};
 }});
 assert.equal(info.専用,'aidiy_gemini');assert.equal(info.状態,'OK');assert.deepEqual(info.models,{'gemini-4-neon':'gemini-4-neon'});
});
test('failed, empty and uninstalled probes never substitute another catalog',async t=>{
 const {projectRoot}=await fixture(t);
 const call = run => googleOAuthModelsInfo({projectRoot,run});
 const wrong=await call(async()=>({stdout:JSON.stringify({...mockRow(['gemini-wrong']),consumer:'aidiy_pi'})}));
 assert.equal(wrong.状態,'NG');assert.deepEqual(wrong.models,{});
 const failed=await call(async()=>{throw Error('credential-value-never-returned')});
 assert.equal(failed.状態,'NG');assert.doesNotMatch(JSON.stringify(failed),/credential-value/);
 assert.equal((await call(async()=>({stdout:JSON.stringify(mockRow([]))}))).状態,'未取得');
 await rm(path.join(projectRoot,'command_gemini','bundle','gemini.js'));
 assert.equal((await call(async()=>assert.fail('no subprocess for an uninstalled CLI'))).状態,'未導入');
});
test('dedicated files are written but OAuth never merges into the general catalogs',async t=>{
 const {projectRoot:directory}=await fixture(t);
 const model='gemini-fixture-exclusive';
 const info={プロバイダ:'google_oauth',専用:'aidiy_gemini',状態:'OK',models:{[model]:model}};
 const rows = [
   {id:'gemini',名前:'Gemini (API)'},
   {id:'freeai',名前:'FreeAI (Gemini)'},
 ];
 const api = model_id => ({状態:'OK',モデル:[model_id],モデル詳細:[{model_id,モダリティ:'text->text'}]});
 const names=await writeModelsInfo(rows,{gemini:api('gemini-paid'),freeai:api('gemini-free')}, {directory,installedClis:{},configReader:()=> '{}',googleOAuthInfoFn:async()=>info});
 assert.ok(names.includes(GOOGLE_OAUTH_MODELS_FILE));
 assert.ok(names.includes(AIDIY_GEMINI_MODELS_FILE));
 const combined=JSON.parse(await readFile(path.join(directory,AIDIY_GEMINI_MODELS_FILE),'utf8'));
 assert.equal(combined.専用,'aidiy_gemini');
 assert.deepEqual(Object.keys(combined.models),[`google_oauth/${model}`,'google_chat/gemini-paid','freeai_chat/gemini-free']);
 assert.deepEqual(JSON.parse(await readFile(path.join(directory,GOOGLE_OAUTH_MODELS_FILE),'utf8')),info);
 for (const name of (await readdir(directory)).filter(x=>x.endsWith('.json')&&![GOOGLE_OAUTH_MODELS_FILE,AIDIY_GEMINI_MODELS_FILE].includes(x))) {
   assert.doesNotMatch(await readFile(path.join(directory,name),'utf8'), /google_oauth|gemini-fixture-exclusive/);
 }
 await writeGoogleOAuthInfo(directory,save,{readInfo:async()=>({状態:'未導入',models:{}})});
 const prior=JSON.parse(await readFile(path.join(directory,GOOGLE_OAUTH_MODELS_FILE),'utf8'));
 assert.deepEqual(prior.models,{});
});

test('an unsuccessful OAuth fetch never repopulates its section from API or old data',()=>{
 const info=aidiyGeminiModelsInfo({oauthInfo:{プロバイダ:'google_oauth',専用:'aidiy_gemini',状態:'NG',models:{'gemini-stale':'Stale'}},
   googleChat:{models:{'gemini-valid':'Valid','agy_cli/wrong':'Wrong',auto:'Auto'}}, freeaiChat:{models:{'gemini-free':'Free'}}});
 assert.deepEqual(info.models,{'google_chat/gemini-valid':'Valid','freeai_chat/gemini-free':'Free'});
});

test('installed Gemini feeds only its scoped Code, Navi and prediction routes with model capabilities',async t=>{
 const {projectRoot:directory}=await fixture(t);
 const id='gemini-4-hydrogen';
 const qualified='google_oauth/'+id;
 const info={プロバイダ:'google_oauth',専用:'aidiy_gemini',状態:'OK',models:{[id]:id}};
 await writeModelsInfo([],{}, {directory,installedClis:{aidiy_gemini:true},configReader:()=> '{}',googleOAuthInfoFn:async()=>info});
 const load=async name=>JSON.parse(await readFile(path.join(directory,name+'_models_info.json'),'utf8'));
 const dedicated=await load('aidiy_gemini');
 assert.equal(dedicated.model_info[qualified].max_tokens,1048576);
 assert.deepEqual(dedicated.model_info[qualified].effort_list,['low','medium','high']);
 for(const consumer of ['code','navi','prediction']){
   const sections=await load(consumer);
   assert.ok(sections.aidiy_gemini.models[qualified],consumer);
   assert.doesNotMatch(JSON.stringify(Object.entries(sections).filter(([key])=>key!=='aidiy_gemini')),/google_oauth/);
 }
 for(const other of ['chat','live','aidiy_hermes','aidiy_pi','aidiy_codex']) assert.doesNotMatch(JSON.stringify(await load(other)),/google_oauth/);
});
