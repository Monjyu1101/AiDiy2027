// AiDiy Gemini: CLI 自身の一覧から選択する。実行時にシェルへモデル名を渡さない。
import {spawn, spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {fileURLToPath} from 'node:url';

const entry=fileURLToPath(new URL('../../command_gemini/aidiy/aidiy_gemini.mjs',import.meta.url));
const catalogFile=new URL('../../_AIDIY/aidiy_diag/aidiy_gemini_models_info.json',import.meta.url);
const valid=id=>typeof id==='string' && /^(google_oauth|google_chat|freeai_chat|openai_oauth|openai_chat|grok_oauth|claude_chat|openrt_chat|openrt_free|ollama_chat|local_chat|claude_cli|antigravity_cli|agy_cli|codex_cli|copilot_cli|opencode_cli|grok_cli|muse_cli)\/[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,299}$/.test(id);
if (!existsSync(entry)) {
  console.error('Run python command_gemini/_setup.py.');
  process.exit(1);
}
const list=spawnSync(process.execPath,[entry,'--list-models','--output-format','json'],{
  encoding:'utf8',timeout:30000,windowsHide:true,
});
if (list.status!==0) {
  console.error(list.stderr?.trim() || 'Could not read the Gemini model list. Check setup.');
  process.exit(1);
}
let modes, detail;
try {
  modes=['same',...new Set(JSON.parse(list.stdout).filter(valid))];
  const data=JSON.parse(readFileSync(catalogFile,'utf8').replace(/^\uFEFF/,''));
  if(data.形式===1 && data.専用==='aidiy_gemini') detail=data.model_info;
} catch { /* The three auto choices remain available without Diag output. */ }
if (!modes) throw Error('Invalid Gemini model list.');
const input=createInterface({input:process.stdin,output:process.stdout});
let chosen='same';
try {
  console.log('  0: Exit');
  modes.forEach((model,i)=>console.log(`  ${i+1}: ${model}`));
  const choice=(await input.question('Model [Enter: same]: ')).trim();
  if (choice==='0') process.exit(0);
  const model=choice===''?'same':/^\d+$/.test(choice)?modes[Number(choice)-1]:undefined;
  if (!model) throw Error('Invalid model number.');
  chosen=model;
  const effortList=[...new Set((Array.isArray(detail?.[model]?.effort_list)?detail[model].effort_list:[])
    .filter(value=>['none','off','minimal','low','medium','high','xhigh','max'].includes(value)))];
  if(effortList.length){
    const effort=(await input.question(`Effort (${effortList.join('/')}) [Enter: default]: `)).trim().toLowerCase();
    if(effort && !effortList.includes(effort))throw Error('Invalid effort.');
    if(effort)chosen+=','+effort;
  }
} finally {input.close();}
const child=spawn(process.execPath,[entry,...(chosen==='same'?[]:['--model',chosen]),...process.argv.slice(2)],{stdio:'inherit',shell:false});
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',(code,signal)=>{process.exitCode=code ?? (signal==='SIGINT'?130:1);});
