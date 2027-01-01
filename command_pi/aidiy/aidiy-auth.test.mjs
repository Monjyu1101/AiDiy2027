// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import '../packages/coding-agent/src/experimental/source-resolver.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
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
  await assert.rejects(runtime.setRuntimeApiKey('openai_chat','runtime-fixture'), /AiDiy_key\.json/);
  await assert.rejects(runtime.login('openai_chat','api_key',{}), /AiDiy_key\.json/);
  await assert.rejects(runtime.logout('openai_chat'), /AiDiy_key\.json/);
  keys={openai_key_id:'rotated-fixture'};
  assert.equal((await runtime.getAuth('openai_chat')).auth.apiKey,'rotated-fixture');
  keys={};
  assert.equal(await runtime.getAuth('openai_chat'),undefined);
  registerCliProviders({on(){},registerProvider:(id,config)=>runtime.registerProvider(id,config)},root,{codex_cli:{same:'same'}});
  assert.ok(runtime.getModel('codex_cli','same'));
  assert.equal((await runtime.getAuth('codex_cli')).auth.apiKey,'local-cli');
  assert.equal(process.env.OPENAI_API_KEY,'env-only-fixture');
  await runtime.dispose();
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

test("auth check detects shared Codex settings without refreshing or exporting credentials", async (t) => {
 const { checkProviderAuth, createAuthCheckModelRuntime } = await import("../packages/coding-agent/src/cli/auth-check.ts");
 const { AuthStorage } = await import("../packages/coding-agent/src/core/auth-storage.ts");
 const { parseArgs } = await import("../packages/coding-agent/src/cli/args.ts");
 const { runAidiyAuth } = await import("./aidiy-auth.ts");
 const dir = await mkdtemp(join(tmpdir(), "aidiy-pi-shared-"));
 const previous = process.env.CODEX_HOME;
 const file = join(dir, "auth.json");
 const request = t.mock.method(globalThis, "fetch", () => { throw new Error("Network forbidden"); });
 process.env.CODEX_HOME = dir;
 enableAidiyAuthPolicy();
 try {
  const runtime = await createAuthCheckModelRuntime(AuthStorage.inMemory());
  try {
   const [provider] = aidiyProviders({openai_oauth: {"gpt-6.2-sol": "Test"}}, {}, () => ({}));
   runtime.registerNativeProvider(provider);
   const args = parseArgs(["--provider", "openai_oauth"]);
   assert.equal((await checkProviderAuth(args, runtime)).status, "not_ready");
   const expired = JSON.stringify({tokens: {access_token: "fixture.eyJleHAiOjF9.mock", refresh_token: "fixture-refresh"}});
   await writeFile(file, expired);
   assert.equal((await checkProviderAuth(args, runtime)).status, "ready");
   const output = t.mock.method(console, "log", () => {});
   t.mock.method(console, "error", () => {});
   for (const command of [["check", "--credentials"], ["print-api-key"], ["print-bearer-token"], ["login"], ["logout"]]) {
    assert.equal(await runAidiyAuth(["auth", ...command, "--provider", "openai_oauth"]), 2);
   }
   assert.equal(output.mock.callCount(), 0);
   assert.equal(request.mock.callCount(), 0);
   assert.equal(await readFile(file, "utf8"), expired);
  } finally {
   await runtime.dispose();
  }
 } finally {
  if (previous === undefined) delete process.env.CODEX_HOME;
  else process.env.CODEX_HOME = previous;
  await rm(dir, {recursive: true, force: true});
 }
});
