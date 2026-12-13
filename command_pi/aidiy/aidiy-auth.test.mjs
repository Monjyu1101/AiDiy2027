// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import '../packages/coding-agent/src/experimental/source-resolver.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const {aidiyProviders} = await import('./aidiy-providers.ts');
const {registerCliProviders} = await import('./aidiy-cli.ts');
import {enableAidiyAuthPolicy} from '../packages/coding-agent/src/core/aidiy-auth-policy.ts';
const {ModelRuntime} = await import('../packages/coding-agent/src/core/model-runtime.ts');

test('AiDiy uses JSON credentials, ignores ambient/stored keys and keeps CLI delegation', async()=>{
 const root=await mkdtemp(join(tmpdir(),'aidiy-pi-auth-'));
 const previous=process.env.OPENAI_API_KEY;
 process.env.OPENAI_API_KEY='env-only-fixture';
 try {
  enableAidiyAuthPolicy();
  await writeFile(join(root,'auth.json'),JSON.stringify({openai_chat:{type:'api_key',key:'stored-fixture'}}));
  await writeFile(join(root,'models.json'),JSON.stringify({providers:{openai_chat:{apiKey:'OPENAI_API_KEY'}}}));
  const runtime=await ModelRuntime.create({authPath:join(root,'auth.json'),modelsPath:join(root,'models.json'),refreshOnCreate:false});
  assert.equal(runtime.getProvider('openai'),undefined);
  assert.equal(runtime.getProvider('anthropic'),undefined);
  let keys={openai_key_id:'json-fixture'};
  const provider=aidiyProviders({openai_chat:{'fixture-model':'Fixture'}},{},()=>keys)[0];
  runtime.registerNativeProvider(provider);
  assert.equal((await runtime.getAuth('openai_chat')).auth.apiKey,'json-fixture');
  assert.equal((await runtime.getAuth('openai_chat',{apiKey:'override-fixture'})).auth.apiKey,'json-fixture');
  keys={openai_key_id:'rotated-fixture'};
  assert.equal((await runtime.getAuth('openai_chat')).auth.apiKey,'rotated-fixture');
  keys={};
  assert.equal(await runtime.getAuth('openai_chat'),undefined);
  registerCliProviders({on(){},registerProvider:(id,config)=>runtime.registerProvider(id,config)},root,{codex_cli:{same:'same'}});
  assert.ok(runtime.getModel('codex_cli','same'));
  assert.equal((await runtime.getAuth('codex_cli')).auth.apiKey,'local-cli');
  assert.equal(process.env.OPENAI_API_KEY,'env-only-fixture');
 } finally {
  if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous;
  await rm(root,{recursive:true,force:true});
 }
});


test('explicit --no-mcp prevents AiDiy MCP registration',async()=>{
 const {aidiyExtension}=await import('./aidiy-providers.ts');
 const {parseArgs}=await import('../packages/coding-agent/src/cli/args.ts');
 let registrations=0;
 const pi={registerMcpServer(){registrations++;},registerProvider(){},on(){}};
 aidiyExtension(pi,{noMcp:parseArgs(['--no-mcp']).noMcp});
 assert.equal(registrations,0);
});
