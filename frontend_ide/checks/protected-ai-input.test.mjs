import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,realpathSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createNavigation} from '../ファイル機能/navigation.mjs';
import {createAISearch} from '../ファイル機能/ai-search.mjs';
import {createFileAnalysis} from '../ファイル機能/file-analysis.mjs';
import {createBrowserAnalysis} from '../ファイル機能/browser-analysis.mjs';
import {createFixedProject} from '../タスクチーム/プロジェクト固定.mjs';

test('Navi・AI検索・解析・固定 Task/Team は保護入力で AI を起動しない', async t => {
 const home=mkdtempSync(join(tmpdir(),'aidiy-protected-input-'));
 const homeKey=process.platform==='win32'?'USERPROFILE':'HOME';
 const original=process.env[homeKey];process.env[homeKey]=home;
 t.after(()=>{if(original===undefined)delete process.env[homeKey];else process.env[homeKey]=original;rmSync(home,{recursive:true,force:true});});
 const project=join(home,'project'),dir=join(home,'.aidiy','security');
 mkdirSync(project);mkdirSync(dir,{recursive:true});
 writeFileSync(join(project,'source.txt'),'fixture');
 let path=realpathSync.native(project);
 if(process.platform==='win32')path=path.replaceAll('\\','/').toLowerCase();
 const settings=join(dir,createHash('sha256').update(path).digest('hex')+'.json');
 const secret='fixture-only-production-value';
 writeFileSync(settings,JSON.stringify({形式:1,更新版:'fixture',文字列:[{id:'1',ラベル:'試験ルール',値:secret}]}));
 const warning='試験ルールの保護文字列が含まれています。AIへの送信は出来ません。';
 const calls=[];
 const options={state:()=>({active:true,mode:'online',startedAt:1,connected:true}),runAgent:async arg=>{calls.push(arg);}};
 const navi=createNavigation(project,{...options,stateRoot:join(project,'nav'),modelFile:join(project,'nav-model.json')});
 const search=createAISearch(project,options), file=createFileAnalysis(project,options), browser=createBrowserAnalysis(project,options);
 t.after(()=>{navi.close();search.close();file.close();browser.close();});
 for(const start of [
  ()=>navi.start('目標 '+secret),()=>search.start('検索 '+secret),
  ()=>file.start('source.txt','解析 '+secret),
  ()=>browser.start('http://localhost:3000/form','題名 '+secret),
 ])await assert.rejects(start,error=>error.message===warning&&!error.message.includes(secret));
 const fixed=createFixedProject(project);
 assert.throws(()=>fixed.validate('/task/タスク要求/AI登録',{プロジェクト:project,要求内容:secret}),{message:warning});
 assert.throws(()=>fixed.validate('/team/依頼/登録',{プロジェクト:project,要求内容:secret}),{message:warning});
 assert.equal(calls.length,0);
 assert.equal(existsSync(join(project,'temp')),false);
 const safe=await search.start('テスト用の未登録値');
 assert.equal(safe.query,'テスト用の未登録値');
 assert.equal(calls.length,1);
});
