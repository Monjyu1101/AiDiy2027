import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {zstdDecompressSync} from 'node:zlib';
import {createPiRuntime,loadPiRuntime,geminiContext,geminiResponse} from './pi-runtime.mjs';

const root=resolve(import.meta.dirname,'../..');
const wireModel={id:'gpt-6.2-sol',provider:'openai_oauth',api:'openai-codex-responses'};
const request={model:wireModel.id,contents:[{role:'user',parts:[{text:'fixture'}]}],config:{temperature:1,
  systemInstruction:{parts:[{text:'system fixture'}]},tools:[{functionDeclarations:[{
    name:'read_file',description:'Read fixture',parameters:{type:'OBJECT',properties:{path:{type:'STRING'}},required:['path']},
  }]}],
}};
test('tool calls, results, images, structured schemas and provider signatures round-trip',()=>{
 const response=geminiResponse({...wireModel,model:wireModel.id,stopReason:'toolUse',content:[
   {type:'thinking',thinking:'summary',thinkingSignature:'opaque-fixture'},
   {type:'toolCall',id:'call1|item1',name:'read_file',arguments:{path:'fixture.txt'}},
 ]});
 const context=geminiContext({...request,contents:[...request.contents,response.candidates[0].content,
   {role:'user',parts:[{functionResponse:{id:'call1|item1',name:'read_file',response:{output:'file contents'}}},
     {inlineData:{data:'YWJj',mimeType:'image/png'}}]}]},wireModel);
 assert.equal(context.tools[0].parameters.properties.path.type,'string');
 assert.equal(context.messages[1].content[0].thinkingSignature,'opaque-fixture');
 assert.equal(context.messages[2].toolCallId,'call1|item1');
 assert.equal(context.messages[3].content[0].type,'image');
 assert.throws(()=>geminiContext({...request,contents:[{parts:[{fileData:{fileUri:'x'}}]}]},wireModel),/テキスト/);
 assert.throws(()=>geminiContext({...request,contents:[{parts:[{functionResponse:{name:'wrong'}}]}]},wireModel),/対応する/);
});

test('real Pi OAuth adapter sends to Codex with shared auth and returns tool results without Google traffic',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'gemini-pi-'));
 const previous=process.env.CODEX_HOME,previousFetch=globalThis.fetch;
 t.after(async()=>{globalThis.fetch=previousFetch;if(previous===undefined)delete process.env.CODEX_HOME;else process.env.CODEX_HOME=previous;await rm(directory,{recursive:true,force:true});});
 process.env.CODEX_HOME=directory;
 const token=['fixture',Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,
   'https://api.openai.com/auth':{chatgpt_account_id:'fixture-account'}})).toString('base64url'),'fixture'].join('.');
 await writeFile(join(directory,'auth.json'),JSON.stringify({tokens:{access_token:token}}));
 await mkdir(join(directory,'_AIDIY/aidiy_diag'),{recursive:true});
 await writeFile(join(directory,'_AIDIY/aidiy_diag/aidiy_gemini_models_info.json'),JSON.stringify({形式:1,専用:'aidiy_gemini',
   models:{'openai_oauth/gpt-6.2-sol':'OAuth','codex_cli/same':'CLI'},
   model_info:{'openai_oauth/gpt-6.2-sol':{max_tokens:400000,effort_list:['high']}}}));
 let calls=0;
 globalThis.fetch=async(url,options)=>{
   assert.match(String(url),/^https:\/\/chatgpt.com\/backend-api\/codex\/responses$/);
   const headers=new Headers(options.headers);
   assert.equal(headers.get('authorization'),'Bearer '+token);
   assert.equal(headers.get('chatgpt-account-id'),'fixture-account');
   const body=JSON.parse(headers.get('content-encoding')==='zstd'?zstdDecompressSync(options.body).toString():options.body);
   assert.equal(body.model,'gpt-6.2-sol');assert.equal(body.reasoning.effort,'high');
   assert.equal(Object.hasOwn(body,'temperature'),false);
   // Pi の Responses 変換はモデルに応じて先頭の additional_tools にも宣言を置く。
   const tools=[...(body.tools??[]),...body.input.flatMap(item=>item.type==='additional_tools'?item.tools:[])];
   assert.deepEqual(tools.map(tool=>tool.name),['read_file']);
   assert.equal(tools[0].parameters.properties.path.type,'string');
   calls++;
   if(calls===2)assert.ok(body.input.some(item=>item.type==='function_call_output'&&item.output.includes('fixture output')));
   const item=calls===1?{type:'function_call',id:'fc_fixture',call_id:'call_fixture',name:'read_file',arguments:'{"path":"fixture.txt"}',status:'completed'}:
     {type:'message',id:'msg_fixture',role:'assistant',status:'completed',content:[{type:'output_text',text:'fixture answer',annotations:[]}]};
   const events=[{type:'response.output_item.added',output_index:0,item},
     {type:'response.output_item.done',output_index:0,item},
     {type:'response.completed',response:{id:'resp_fixture',status:'completed',output:[item],usage:{input_tokens:20,output_tokens:5,total_tokens:25,input_tokens_details:{cached_tokens:0}}}}];
   return new Response(events.map(event=>'data: '+JSON.stringify(event)+'\n\n').join(''),{headers:{'content-type':'text/event-stream'}});
 };
 const runtime=await createPiRuntime(directory,{runtime:await loadPiRuntime(root)});
 const settings={provider:'openai_oauth',model:'gpt-6.2-sol',project:directory,reasoning:'high'};
 const first=await runtime.generate(request,settings);
 const call=first.candidates[0].content.parts.find(part=>part.functionCall).functionCall;
 assert.equal(call.name,'read_file');assert.deepEqual(call.args,{path:'fixture.txt'});
 const second=await runtime.generate({...request,contents:[...request.contents,first.candidates[0].content,
   {role:'user',parts:[{functionResponse:{id:call.id,name:call.name,response:{output:'fixture output'}}}]}]},settings);
 assert.equal(second.candidates[0].content.parts[0].text,'fixture answer');
 assert.equal(calls,2);
 await assert.rejects(runtime.generate(request,{...settings,provider:'codex_cli',model:'same'}),/YOLO/);
 const aborted=new AbortController();aborted.abort();
 await assert.rejects(runtime.generate({...request,config:{abortSignal:aborted.signal}},settings),{name:'AbortError'});
 assert.equal(calls,2);
 // Missing OAuth never substitutes a Google/API credential or performs network traffic.
 await writeFile(join(directory,'auth.json'),'{}');
 await assert.rejects(runtime.generate(request,settings),/auth|認証|credential|API key/i);
 assert.equal(calls,2);
});

test('connection timeout identifies the selected route without exposing URL credentials or switching providers', async t => {
 const directory=await mkdtemp(join(tmpdir(),'gemini-pi-timeout-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 await mkdir(join(directory,'_AIDIY/aidiy_diag'),{recursive:true});
 await writeFile(join(directory,'_AIDIY/aidiy_diag/aidiy_gemini_models_info.json'),JSON.stringify({
  形式:1,専用:'aidiy_gemini',models:{'openai_oauth/gpt-6.2-sol':'OAuth','openrt_chat/other':'Other'}
 }));
 let next=async()=>({stopReason:'error',errorMessage:'fetch failed: Connect Timeout Error (attempted addresses: 192.0.2.2:443) (UND_ERR_CONNECT_TIMEOUT)'});
 const calls=[];
 const runtime=await createPiRuntime(directory,{runtime:{
  cli:{CLI_PROVIDERS:[]},providers:{aidiyProviders:()=>[]},
  ai:{createModels:()=>({
   getModel(provider,model){calls.push(provider+'/'+model);return {...wireModel,baseUrl:'https://private:secret@api.example.test/backend?token=private'};},
   streamSimple:()=>({result:()=>next()}),
  })},
 }});
 const settings={provider:'openai_oauth',model:'gpt-6.2-sol',project:directory};
 const isTimeout=error=>/openai_oauth\/gpt-6\.2-sol/.test(error.message)&&
  /api\.example\.test/.test(error.message)&&/HTTP応答を受信していません/.test(error.message)&&
  !/192\.0\.2\.2|private|secret|token=/.test(error.message);
 await assert.rejects(runtime.generate(request,settings),isTimeout);
 next=async()=>{throw new TypeError('fetch failed',{cause:Object.assign(Error('connect failed'),{code:'UND_ERR_CONNECT_TIMEOUT'})});};
 await assert.rejects(runtime.generate(request,settings),isTimeout);
 next=async()=>({stopReason:'error',errorMessage:'HTTP 401'});
 await assert.rejects(runtime.generate(request,settings),{message:'HTTP 401'});
 assert.deepEqual(calls,Array(3).fill('openai_oauth/gpt-6.2-sol'));
});
