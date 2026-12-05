// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {startDevelopment} from '../server.mjs';
import {startGit} from '../aidiy_git/serve.mjs';
import {electronExecutable} from '../viewer/launch-options.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),output=join(root,'../temp/electron-idle-all');mkdirSync(output,{recursive:true});
let failures=0;
for(const kind of (process.env.AIDIY_IDLE_KINDS?.split(',')||['aide','navi','task','team','git','cpu'])){
 const project=mkdtempSync(join(output,kind+'-'));writeFileSync(join(project,'sample.txt'),'静止表示の確認\n');
 if(kind==='git')execFileSync('git',['init',project],{windowsHide:true,stdio:'ignore'});
 const server=await (kind==='git'?startGit(project):startDevelopment(project,{kind,offline:true}));
 try{
  const env={...process.env,AIDIY_DEVELOPMENT_URL:server.url,AIDIY_DEVELOPMENT_KIND:kind,AIDIY_DEVELOPMENT_PROJECT:project,AIDIY_DEVELOPMENT_NEW_WINDOW:'1',AIDIY_TEST_ELECTRON_IDLE_OUTPUT:output};delete env.ELECTRON_RUN_AS_NODE;
  const child=spawn(electronExecutable(),[join(root,'checks/electron-idle-desktop.cjs')],{env,windowsHide:true,stdio:['ignore','inherit','inherit','ipc']});
  const [code]=await once(child,'exit');if(code)failures++;
 }finally{await server.close();}
}
process.exitCode=failures?1:0;
