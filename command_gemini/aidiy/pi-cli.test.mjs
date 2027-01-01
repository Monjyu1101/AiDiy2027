// 配布バンドルを合成OAuth・合成SSEで起動し、Gemini自身のread_fileループを検証する。
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';

test('通常起動と OAuth モデル一覧は同じホームを使い、作業ツリーへの保存先変更を継承しない', async t => {
  const root = await mkdtemp(join(tmpdir(), 'gemini-home-'));
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }));
  const entry = 'command_gemini/aidiy/aidiy_gemini.mjs';
  for (const file of [entry, 'scripts/aidiy-cli-environment.mjs']) {
    await mkdir(dirname(join(root, file)), { recursive: true });
    await writeFile(join(root, file), await readFile(resolve(import.meta.dirname, '../..', file)));
  }
  await mkdir(join(root, 'command_gemini/bundle'), { recursive: true });
  await writeFile(join(root, 'command_gemini/bundle/gemini.js'), `
    const env = process.env;
    if ('GEMINI_CLI_HOME' in env || 'AIDIY_GEMINI_PROVIDER' in env || 'GOOGLE_APPLICATION_CREDENTIALS' in env) process.exit(21);
    if (env.HOME !== env.USERPROFILE || env.HOME !== process.cwd()) process.exit(22);
    if (process.argv.includes('--list-models') !== (env.AIDIY_GEMINI_OAUTH_CATALOG === '1')) process.exit(23);
  `);
  for (const arg of ['--version', '--list-oauth-models']) {
    const env = { HOME: root, USERPROFILE: root, GEMINI_CLI_HOME: join(root, 'project'),
      GOOGLE_APPLICATION_CREDENTIALS: join(root, 'project/other.json'), AIDIY_GEMINI_PROVIDER: 'unused' };
    const child = spawn(process.execPath, [join(root, entry), arg], { env, cwd: root, stdio: 'ignore' });
    const code = await new Promise((resolve, reject) => child.on('error', reject).on('close', resolve));
    assert.equal(code, 0, arg);
  }
});

test('bundled Gemini uses OpenAI OAuth, executes its file tool and honors the inherited proxy', {timeout:90000},async t=>{
 const root=resolve(import.meta.dirname,'../..');
 const directory=await mkdtemp(join(tmpdir(),'gemini-oauth-cli-'));
 t.after(()=>rm(directory,{recursive:true,force:true,maxRetries:8,retryDelay:200}));
 const write=async(file,data)=>{const target=join(directory,file);await mkdir(dirname(target),{recursive:true});await writeFile(target,typeof data==='string'?data:JSON.stringify(data));};
 await write('project/fixture.txt','fixture file was read');
 for(const file of ['command_gemini/aidiy/aidiy_gemini.mjs','command_gemini/aidiy/pi-runtime.mjs','scripts/aidiy-protected-strings.mjs','scripts/aidiy-cli-environment.mjs'])
   await write(file,await readFile(join(root,file),'utf8'));
 await write('command_gemini/bundle/gemini.js',`
   (process.env.HTTPS_PROXY ? Promise.resolve() : import('../../mock-fetch.mjs'))
     .then(()=>import(${JSON.stringify(pathToFileURL(join(root,'command_gemini/bundle/gemini.js')).href)}));
 `);
 await symlink(join(root,'command_pi'),join(directory,'command_pi'),process.platform==='win32'?'junction':'dir');
 const token=['fixture',Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,
   'https://api.openai.com/auth':{chatgpt_account_id:'fixture'}})).toString('base64url'),'fixture'].join('.');
 await write('home/.codex/auth.json',{tokens:{access_token:token}});
 await write('home/.gemini/settings.json',{security:{folderTrust:{enabled:false}},telemetry:{enabled:false}});
 await write('_config/AiDiy_mcp.json',{mcpServers:{}});
 await write('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json',{形式:1,専用:'aidiy_gemini',models:{'openai_oauth/gpt-6.2-sol':'Fixture'},
   model_info:{'openai_oauth/gpt-6.2-sol':{max_tokens:400000,effort_list:['high']}}});
 await write('mock-fetch.mjs',`
   import {zstdDecompressSync} from 'node:zlib';
   import {appendFileSync} from 'node:fs';
   globalThis.fetch=async(url,options)=>{
     if(String(url)!=='https://chatgpt.com/backend-api/codex/responses')throw Error('External request blocked');
     const headers=new Headers(options.headers);
     const body=JSON.parse(headers.get('content-encoding')==='zstd'?zstdDecompressSync(options.body).toString():options.body);
     if(body.model!=='gpt-6.2-sol')throw Error('Wrong model');
     if(Object.hasOwn(body,'temperature'))throw Error('Codex OAuth does not accept temperature');
     const hasResult=body.input.some(item=>item.type==='function_call_output'&&item.output.includes('fixture file was read'));
     const tools=[...(body.tools??[]),...body.input.flatMap(item=>item.type==='additional_tools'?item.tools:[])];
     const tool=tools.find(tool=>tool.type==='function'&&tool.name==='read_file');
     appendFileSync(new URL('./requests.jsonl',import.meta.url),JSON.stringify({model:body.model,hasResult,tool:!!tool})+'\\n');
     const item=tool&&!hasResult?{type:'function_call',id:'fc_fixture',call_id:'call_fixture',name:'read_file',arguments:JSON.stringify({file_path:'fixture.txt'}),status:'completed'}:
       {type:'message',id:'msg_fixture',role:'assistant',status:'completed',content:[{type:'output_text',text:'fixture final answer',annotations:[]}]};
     const events=[{type:'response.output_item.added',output_index:0,item},{type:'response.output_item.done',output_index:0,item},
       {type:'response.completed',response:{id:'resp_fixture',status:'completed',output:[item],usage:{input_tokens:20,output_tokens:5,total_tokens:25,input_tokens_details:{cached_tokens:0}}}}];
     return new Response(events.map(event=>'data: '+JSON.stringify(event)+'\\n\\n').join(''),{headers:{'content-type':'text/event-stream'}});
   };
 `);
 const home=join(directory,'home');
 const env={PATH:process.env.PATH,HOME:home,USERPROFILE:home,CODEX_HOME:join(home,'.codex'),
   GEMINI_CLI_NO_RELAUNCH:'true',NO_BROWSER:'true',NO_COLOR:'1',...(process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{})};
 const launch=async (extraEnv={})=>{
   const child=spawn(process.execPath,[join(directory,'command_gemini/aidiy/aidiy_gemini.mjs'),'--aidiy-offline','--model','openai_oauth/gpt-6.2-sol,high'],
     {cwd:join(directory,'project'),env:{...env,...extraEnv},windowsHide:true,stdio:['pipe','pipe','pipe']});
   let stdout='',stderr='';
   child.stdout.setEncoding('utf8').on('data',value=>stdout+=value);
   child.stderr.setEncoding('utf8').on('data',value=>stderr+=value);
   child.stdin.on('error',()=>{});child.stdin.end('Read fixture.txt with read_file and answer.');
   const timeout=setTimeout(()=>child.kill(),30000);
   const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',resolve);}).finally(()=>clearTimeout(timeout));
   return {code,stdout,stderr};
 };
 const {code,stdout,stderr}=await launch();
 assert.equal(code,0,stderr+'\n'+stdout);
 assert.match(stdout,/fixture final answer/);
 const records=(await readFile(join(directory,'requests.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
 assert.ok(records.some(item=>item.tool));assert.ok(records.some(item=>item.hasResult));
 assert.doesNotMatch(stdout+stderr,/Attempting to open authentication|Waiting for authentication/);

 const connections=[];
 const proxy=createServer();
 proxy.on('connect',(req,socket)=>{
   connections.push({url:req.url,authorization:req.headers.authorization});
   socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
 });
 await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>proxy.close(resolve)));
 const result=await launch({HTTPS_PROXY:`http://127.0.0.1:${proxy.address().port}`});
 assert.ok(Number.isInteger(result.code)&&result.code!==0,result.stdout+result.stderr);
 assert.ok(connections.some(attempt=>attempt.url==='chatgpt.com:443'),'OpenAI OAuth SSE must CONNECT through the inherited proxy');
 assert.ok(connections.every(attempt=>attempt.authorization===undefined),'API authorization is not exposed to the CONNECT proxy');
});
