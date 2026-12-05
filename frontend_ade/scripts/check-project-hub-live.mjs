// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// 実Core / Tools / Claude / Codexを使う明示実行専用の調査。CLIの利用料金が発生する。
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {startDevelopment} from '../server.mjs';
import {electronExecutable} from '../viewer/launch-options.mjs';
if(!process.argv.includes('--execute'))throw Error('実CLIの読み取り調査を実行するには --execute を指定してください。');
const soakAt=process.argv.indexOf('--soak-ms');
const soakMs=soakAt<0?0:Number(process.argv[soakAt+1]);
if(!Number.isInteger(soakMs)||soakMs<0||soakMs>600000)throw Error('--soak-ms は0〜600000で指定してください。');
const project=fileURLToPath(new URL('../../',import.meta.url));
const evidence=fileURLToPath(new URL(`../../temp/project-hub-live/${new Date().toISOString().replace(/[:.]/g,'-')}/`,import.meta.url));
mkdirSync(evidence,{recursive:true});
const server=await startDevelopment(project,{kind:'ade'});
console.log('EVIDENCE '+evidence);
try{
 const env={...process.env,AIDIY_DEVELOPMENT_URL:server.url,AIDIY_DEVELOPMENT_KIND:'ade',AIDIY_DEVELOPMENT_PROJECT:project,AIDIY_DEVELOPMENT_NEW_WINDOW:'1',AIDIY_HUB_LIVE_EVIDENCE:evidence,AIDIY_HUB_SOAK_MS:String(soakMs)};delete env.ELECTRON_RUN_AS_NODE;
 const child=spawn(electronExecutable(),[fileURLToPath(new URL('../checks/project-hub-live-probe.cjs',import.meta.url))],{env,windowsHide:false,stdio:['ignore','pipe','pipe','ipc']});
 let monitorErrors=0;
 for(const [stream,output] of [[child.stdout,process.stdout],[child.stderr,process.stderr]]){let pending='';stream.on('data',chunk=>{output.write(chunk);pending+=chunk.toString();let at;while((at=pending.indexOf('\n'))>=0){const line=pending.slice(0,at);pending=pending.slice(at+1);if(line.includes("Error occurred in handler for 'development:child-windows'"))monitorErrors++;}});}
 let passed=false;child.on('message',value=>{if(value?.liveHubFinished){passed=value.passed&&monitorErrors===0;writeFileSync(evidence+'runner-status.json',JSON.stringify({passed,monitorErrors,soakMs},null,2));console.log(`実CLI確認 ${passed?'成功':'未達'}: ${value.evidence}`);}});
 const [code]=await once(child,'exit');if(code||!passed)throw Error(`実CLI連携確認未達: ${code}`);
}finally{await server.close();}
