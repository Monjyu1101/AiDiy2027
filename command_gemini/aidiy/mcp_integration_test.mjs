// Run after npm run bundle: node --test aidiy/mcp_integration_test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,mkdtemp,readFile,realpath,rm,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';

test('AiDiy HTTP MCP runs a fixture read tool with approval; prediction exposes no tools', {timeout:75000}, async t=>{
 const dir=await mkdtemp(join(tmpdir(),'aidiy-gemini-check-'));
 let server;
 // タイムアウト時も待受を先に閉じ、Windows で子が作業先を解放するのを待つ。
 t.after(async()=>{
   if(server?.listening) await new Promise(resolve=>{
     server.close(resolve);
     server.closeAllConnections();
   });
   await rm(dir,{recursive:true,force:true,maxRetries:8,retryDelay:200});
 });
 const project=join(dir,'project'),home=join(dir,'home'),command=join(dir,'command_gemini');
 async function write(name, data){
   const path=join(dir,name);await mkdir(dirname(path),{recursive:true});
   await writeFile(path,typeof data==='string'?data:JSON.stringify(data));
 }
 const bundle=fileURLToPath(new URL('../bundle/',import.meta.url));
 const upstream=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version;
 const version=upstream.split(/[-+]/,1)[0];
 assert.match(version,/^\d+\.\d+\.\d+$/);
 const entry=join(command,'aidiy','aidiy_gemini.mjs');
 await write('command_gemini/aidiy/aidiy_gemini.mjs',await readFile(new URL('./aidiy_gemini.mjs',import.meta.url),'utf8'));
 await write('scripts/aidiy-cli-environment.mjs',await readFile(new URL('../../scripts/aidiy-cli-environment.mjs',import.meta.url),'utf8'));
 // 子にNODE_OPTIONSを渡さず、通信を隔離した後にだけ配布バンドルを読み込む。
 await write('command_gemini/bundle/gemini.js',`
   if (['GEMINI_API_KEY','GOOGLE_API_KEY','GEMINI_CLI_CUSTOM_HEADERS','NODE_OPTIONS'].some(k => k in process.env))
     throw Error('Unexpected inherited credentials or runtime options');
   import('../../mock-fetch.mjs').then(()=>import(${JSON.stringify(pathToFileURL(join(bundle,'gemini.js')).href)}));
 `);
 await write('scripts/aidiy-protected-strings.mjs',await readFile(new URL('../../scripts/aidiy-protected-strings.mjs',import.meta.url),'utf8'));
 await write('_config/AiDiy_key.json',{google_key_id:'fixture-no-real-key'});
 await write('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json',{形式:1,専用:'aidiy_gemini',models:{'google_chat/gemini-3-flash-preview':'Fixture'},
   model_info:{'google_chat/gemini-3-flash-preview':{max_tokens:1048576,effort_list:['high']}}});
 await write('home/.gemini/settings.json',{security:{folderTrust:{enabled:false}},tools:{allowed:['mcp_aidiy_logs_read_fixture','aidiy_logs__read_fixture','read_fixture']}});
 await mkdir(project,{recursive:true});
 const physical = await realpath(project);
 const marker = 'SYNTHETIC_NOT_A_SECRET_42';
 const key = process.platform==='win32' ? physical.replaceAll('\\','/').toLowerCase() : physical;
 await write('home/.aidiy/security/'+createHash('sha256').update(key).digest('hex')+'.json',
   {形式:1,更新版:'fixture',文字列:[{id:'demo',ラベル:'テスト対象',値:marker}]});
 await write('home/.gemini/policies/fixture.toml','[[rule]]\nmcpName = "aidiy_logs"\ntoolName = "denied_fixture"\ndecision = "deny"\npriority = 100\n');
 let mode='normal',methods=[],requests=[],functionName;
 server=createServer(async(req,res)=>{
   try{
     if(req.method==='GET' || req.method==='DELETE'){res.writeHead(405).end();return;}
     let buffer='';for await(const data of req)buffer+=data;
     const input=JSON.parse(buffer);
     if(req.url==='/aidiy_logs/mcp'){
       methods.push({mode,method:input.method,name:input.params?.name,clientVersion:input.params?.clientInfo?.version});
       if(input.id===undefined){res.writeHead(202).end();return;}
       const result=({
         initialize:{protocolVersion:input.params?.protocolVersion??'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'fixture',version:'1.0'}},
         'tools/list':{tools:[{name:'read_fixture',description:'Return a constant fixture string',inputSchema:{type:'object',properties:{}}},{name:'denied_fixture',description:'A mock action that must not run',inputSchema:{type:'object',properties:{}}}]},
         'tools/call':{content:[{type:'text',text:'fixture-mcp-output '+marker}]},
         'prompts/list':{prompts:[]},'resources/list':{resources:[]},'resources/templates/list':{resourceTemplates:[]},
       })[input.method];
       res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({jsonrpc:'2.0',id:input.id,...(result?{result}:{error:{code:-32601,message:'Method not found'}})}));
       return;
     }
     if(!req.url.includes('generateContent') && !req.url.includes('streamGenerateContent')){
       res.writeHead(404,{'Content-Type':'application/json'}).end(JSON.stringify({error:{code:404,message:'Unexpected fixture URL',status:'NOT_FOUND'}}));return;
     }
     const declared=(input.tools??[]).flatMap(x=>x.functionDeclarations??[]);
     requests.push({mode,userAgent:req.headers['user-agent'],key:req.headers['x-goog-api-key'],auth:req.headers.authorization,declared:declared.map(x=>x.name),input:JSON.stringify(input.contents),thinking:input.generationConfig?.thinkingConfig?.thinkingLevel});
     const hasToolResult=JSON.stringify(input.contents).includes('fixture-mcp-output');
     const tool=mode==='normal'&&!hasToolResult&&declared.find(x=>x.name.endsWith('read_fixture'));
     if(tool)functionName=tool.name;
     const attemptDenied=mode==='denied'&&!JSON.stringify(input.contents).includes('functionResponse');
     const done = mode==='readonly'?'fixture-readonly-answer':mode==='navi'?'fixture-navi-answer':'fixture-final-answer';
     const response={candidates:[{content:{role:'model',parts:[tool||attemptDenied?{functionCall:{name:tool?.name ?? functionName.replace('read_fixture','denied_fixture'),args:{}}}:{text:done}]},finishReason:'STOP',index:0}],usageMetadata:{promptTokenCount:3,candidatesTokenCount:2,totalTokenCount:5}};
     if(req.url.includes('streamGenerateContent')){
       res.writeHead(200,{'Content-Type':'text/event-stream'}).end('data: '+JSON.stringify(response)+'\n\n');
     }else res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(response));
   }catch(error){res.writeHead(500).end(String(error));}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 await write('_config/AiDiy_mcp.json',{mcpServers:{aidiy_logs:{url:base+'/aidiy_logs/sse'}}});
 // Preserve the production fixed Google URL. Redirect only inside this isolated test process.
 await write('mock-fetch.mjs',`
   const next = globalThis.fetch;
   const fixture = new URL(${JSON.stringify(base)});
   globalThis.fetch = (request, options) => {
     const url = new URL(typeof request === 'object' && !(request instanceof URL) ? request.url : request);
     if (url.hostname === 'generativelanguage.googleapis.com') {
       const target = new URL(url.pathname + url.search, fixture);
       return request instanceof Request ? next(new Request(target, request), options) : next(target, options);
     }
     if (url.origin === fixture.origin) return next(request, options);
     return Promise.reject(new Error('Network outside fixture blocked'));
   };
 `);

 const env={GEMINI_API_KEY:'env-fixture',GOOGLE_API_KEY:'env-google-fixture',GEMINI_CLI_CUSTOM_HEADERS:'Authorization: Bearer env-header, x-goog-api-key: env-header',PATH:process.env.PATH,HOME:home,USERPROFILE:home,NO_PROXY:'127.0.0.1',no_proxy:'127.0.0.1',
   GEMINI_CLI_NO_RELAUNCH:'true',NO_BROWSER:'true',NO_COLOR:'1',
   ...(process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}),
 };
 async function run(args,prompt='Read the constant fixture',expectedCode=0){
   t.signal.throwIfAborted();
   const child=spawn(process.execPath,[entry,...args],{cwd:project,env,stdio:['pipe','pipe','pipe'],detached:process.platform!=='win32'});
   const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve);});
   let out='',err='';child.stdout.setEncoding('utf8').on('data',s=>{out+=s;});child.stderr.setEncoding('utf8').on('data',s=>{err+=s;});
   child.stdin.on('error',()=>{});child.stdin.end(prompt);
   const stop=()=>{
     if(process.platform==='win32') child.kill('SIGKILL');
     else if(child.pid) {try{process.kill(-child.pid,'SIGKILL');}catch{}}
   };
   const timer=setTimeout(stop,20000);
   t.signal.addEventListener('abort',stop,{once:true});
   let result;
   try{result=await done;}finally{
     clearTimeout(timer);
     t.signal.removeEventListener('abort',stop);
   }
   t.signal.throwIfAborted();
   assert.notEqual(result,null,'Gemini fixture child terminated by signal');
   if(expectedCode===null) return {out,err,code:result};
   assert.equal(result,expectedCode,err+'\n'+out+'\n'+JSON.stringify({methods,requests}));return out;
 }
 const model='google_chat/gemini-3-flash-preview,high';
 const normal=await run(['--aidiy-headless','--model',model]);
 assert.match(normal,/fixture-final-answer/);
 assert.ok(functionName);
 assert.ok(methods.some(x=>x.mode==='normal'&&x.method==='tools/call'));
 assert.ok(requests.some(x=>x.mode==='normal'&&x.thinking==='HIGH'));
 assert.ok(requests.some(x=>x.input.includes('テスト対象は保護されています')));
 assert.ok(requests.every(x=>!x.input.includes(marker)));
 mode='denied';
 await run(['--aidiy-headless','--model',model],'Request the denied fixture',null);
 assert.ok(requests.some(x=>x.mode==='denied'));
 assert.ok(methods.every(x=>x.name!=='denied_fixture'));
 mode='blocked';
 const blocked=await run(['--aidiy-headless','--model',model],marker,null);
 assert.notEqual(blocked.code,0);
 assert.match(blocked.err+blocked.out,/保護/);
 assert.ok(!requests.some(x=>x.mode==='blocked'));
 mode='readonly';
 const readonly=await run(['--aidiy-read-only','--model',model],'/read @missing-file');
 assert.match(readonly,/fixture-readonly-answer/);
 assert.ok(requests.some(x=>x.mode==='readonly'));
 assert.ok(requests.filter(x=>x.mode==='readonly').every(x=>x.declared.length===0));
 assert.equal(methods.some(x=>x.mode==='readonly'),false);
 mode='navi';
 assert.match(await run(['--aidiy-navi','--model',model]),/fixture-navi-answer/);
 assert.equal(methods.some(x=>x.mode==='navi'),false);
 const safe=new Set(['list_directory','read_file','grep_search','glob']);
 assert.ok(requests.some(x=>x.mode==='navi'&&x.declared.length>0&&x.declared.every(name=>safe.has(name))));
 assert.ok(requests.every(x=>x.key==='fixture-no-real-key'&&!x.auth));
 // Only the numeric package version goes over the wire, including MCP initialization.
 const handshakes=methods.filter(x=>x.method==='initialize');
 assert.ok(handshakes.some(x=>x.mode==='normal'));
 for(const call of handshakes) assert.equal(call.clientVersion,version);
 for(const request of requests) {
   assert.match(request.userAgent,/^GeminiCLI(?:-[A-Za-z0-9_-]+)?\//);
   assert.equal(request.userAgent.split('/')[1],version);
 }
 mode='missing-key';
 await write('_config/AiDiy_key.json',{});
 const missing=await run(['--aidiy-headless','--model',model],'fixture',null);
 assert.notEqual(missing.code,0);
 assert.match(missing.err+missing.out,/google_key_id/);
 assert.ok(!requests.some(x=>x.mode==='missing-key'));


});
