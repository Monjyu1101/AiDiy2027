// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {startDevelopment} from '../server.mjs';
import {testConnection} from '../checks/hub-connection.mjs';
import {electronExecutable} from '../viewer/launch-options.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),output=join(root,'../temp/hub-window-check');
mkdirSync(output,{recursive:true});const project=mkdtempSync(join(output,'project-'));writeFileSync(join(project,'sample.txt'),'HUB表示確認\n','utf8');
const server=await startDevelopment(project,{kind:'aide',connection:testConnection(project)});
try{
 const env={...process.env,AIDIY_DEVELOPMENT_URL:server.url,AIDIY_DEVELOPMENT_KIND:'aide',AIDIY_DEVELOPMENT_PROJECT:project,AIDIY_DEVELOPMENT_NEW_WINDOW:'1',AIDIY_HUB_WINDOW_EVIDENCE:output};delete env.ELECTRON_RUN_AS_NODE;
 const child=spawn(electronExecutable(),[join(root,'checks/hub-window-desktop.cjs')],{env,windowsHide:false,stdio:['ignore','inherit','inherit','ipc']});
 const [code]=await once(child,'exit');if(code)throw Error('HUB実窓検証に失敗: '+code);
}finally{await server.close();}
