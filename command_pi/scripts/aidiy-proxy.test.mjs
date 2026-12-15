// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createServer} from 'node:http';
import {promisify} from 'node:util';
import {aidiyCliEnvironment,withAidiyLoopbackNoProxy} from '../../scripts/aidiy-cli-environment.mjs';

test('Pi CLI uses inherited HTTP(S) proxy, excludes local MCP and does not send API credentials to CONNECT', {timeout:10000}, async t=>{
 const seen=[];
 const proxy=createServer();
 proxy.on('connect',(request,socket)=>{
  seen.push({target:request.url,authorization:request.headers.authorization});
  socket.end('HTTP/1.1 407 Proxy Authentication Required\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
 });
 const local=createServer((request,response)=>response.end('direct-local'));
 await Promise.all([proxy,local].map(server=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))));
 t.after(()=>Promise.all([proxy,local].map(server=>new Promise(resolve=>server.close(resolve)))));
 const root=new URL('../',import.meta.url);
 const resolver=new URL('packages/coding-agent/src/experimental/source-resolver.ts',root);
 const setup=new URL('packages/coding-agent/src/cli/setup.ts',root);
 const localUrl=`http://127.0.0.1:${local.address().port}`;
 const env=withAidiyLoopbackNoProxy(aidiyCliEnvironment({PATH:process.env.PATH,
  ...(process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{}),HTTPS_PROXY:`http://127.0.0.1:${proxy.address().port}`}));
 env.HTTP_PROXY=env.HTTPS_PROXY;
 const {stdout}=await promisify(execFile)(process.execPath,['--import',resolver.href,'--input-type=module','-e',`
  import assert from 'node:assert/strict';
  import {setupCli} from ${JSON.stringify(setup.href)};
  setupCli();
  await assert.rejects(fetch('https://upstream.invalid/', {headers:{Authorization:'Bearer test-only'},signal:AbortSignal.timeout(2500)}));
  console.log(await (await fetch(${JSON.stringify(localUrl)},{signal:AbortSignal.timeout(2500)})).text());
 `],{cwd:root,env,windowsHide:true,timeout:8000});
 assert.equal(stdout.trim(),'direct-local');
 assert.ok(seen.length>0);
 assert.ok(seen.every(({target, authorization})=>target==='upstream.invalid:443'&&authorization===undefined));
});
