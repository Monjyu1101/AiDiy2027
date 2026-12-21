// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// 固定プロバイダーの統合試験。実際の winget / インストーラー / 導入先は使わない。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createInstallManager} from '../diag/導入管理/導入管理.mjs';
import path from 'node:path';
import {FFMPEG_IDS,inspectFfmpeg} from '../diag/導入管理/ffmpeg.mjs';
import {catalog} from '../diag/診断/probes.mjs';
const ids=['ffmpeg','ffprobe','ffplay','uv','ollama','obs','code','agy','node','grok','chrome','python','electron'];
const entries=ids.map(id=>({id,name:id,commands:[id]}));
const success={code:0,error:false,cancelled:false,timedOut:false,overflow:false};
const defer=()=>{let resolve;const promise=new Promise(done=>resolve=done);return {promise,resolve};};
async function until(predicate){const end=Date.now()+3000;while(!await predicate()){if(Date.now()>end)assert.fail('合成処理の待機上限');await new Promise(resolve=>setTimeout(resolve,2));}}
async function settled(manager){await until(()=>!manager.busy());return (await manager.snapshot()).実行;}
function fixture(t,overrides={}){
  const probes=[],results=[],calls=[],locks=[];
  const inspectWingetFn=async({entries})=>({items:entries.map(entry=>({id:entry.id,操作:entry.id==='ollama'?['導入']:['導入','再導入','削除']})),context:{lockKey:'C:\\Windows\\aidiy-winget'}});
  const inspectAntigravityFn=async()=>({item:{id:'agy',操作:['導入','再導入','削除']},context:{prefix:'C:\\fixture\\agy\\bin'}});
  const inspectGrokFn=async()=>({item:{id:'grok',操作:['導入','再導入','削除']},context:{prefix:'C:\\fixture\\.grok\\bin',lockKey:'C:\\fixture\\.grok\\bin'}});
  const execute=async(entry,action,context,options)=>{calls.push({id:entry.id,action,context,options});options.onData('固定プロバイダーの合成ログ\n');return success;};
  const manager=createInstallManager({entries,env:{PATH:'C:\\fixture',OPENAI_API_KEY:'fixture-private-key'},platform:'win32',findNpmFn:()=>assert.fail('npm 非対象'),inspectWingetFn,inspectFfmpegFn:async entry=>({item:{id:entry.id,操作:['導入','再導入','削除']},context:{prefix:'fixture-ffmpeg'}}),executeFfmpegFn:execute,inspectAntigravityFn,inspectGrokFn,executeWingetFn:execute,executeAntigravityFn:execute,executeGrokFn:execute,acquireLock:async key=>{locks.push(key);return async()=>{};},run:()=>assert.fail('実コマンド禁止'),probeFn:async entry=>{probes.push(entry.id);return {id:entry.id,状態:'OK',説明:'共通 probe の合成結果',確認日時:'2026-10-19T23:00:00Z'};},onResult:result=>{results.push(result.id);return {確認済み:results.length===3};},...overrides});
  t.after(()=>manager.close());return {manager,probes,results,calls,locks};
}
test('Windows の一覧取得は導入元を最大2件ずつ確認し、全項目を登録順に返す',async t=>{
  let active=0,peak=0;
  const ids=['sumatra-pdf','grok','agy','ffmpeg','ffprobe','ffplay'];
  const checks=[];
  const inspect=async entry=>{
    checks.push(entry.id);
    peak=Math.max(peak,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    return {item:{id:entry.id,操作:['導入']}};
  };
  const {manager}=fixture(t,{
    entries:ids.map(id=>({id,name:id})),
    inspectSumatraFn:inspect,inspectGrokFn:inspect,inspectAntigravityFn:inspect,inspectFfmpegFn:inspect,
  });
  const result=await manager.snapshot();
  assert.equal(peak,2);
  assert.deepEqual(checks.sort(),['agy','ffmpeg','grok','sumatra-pdf']);
  assert.deepEqual(result.項目.map(item=>item.id),ids);
});

test('個別導入は無関係な導入元を照会せず、ロック前後と完了後に対象を再確認する',async t=>{
  let installed=false,locked=false,winget=0,desktop=0;
  const checks=[];
  const {manager}=fixture(t,{
    entries:['sumatra-pdf','chrome','claude-app'].map(id=>({id,name:id})),
    inspectWingetFn:async()=>{winget++;return {items:[{id:'chrome',操作:['導入']}]};},
    inspectDesktopAppsFn:async()=>{desktop++;return {items:[{id:'claude-app',操作:['削除']}]};},
    inspectSumatraFn:async entry=>{
      checks.push([locked,installed]);
      return {item:{id:entry.id,操作:installed?['再導入','削除']:['導入']},context:{lockKey:'fixture-sumatra'}};
    },
    acquireLock:async()=>{locked=true;return async()=>{locked=false;};},
    executeSumatraFn:async()=>{installed=true;return success;},
  });
  const initial=await manager.snapshot();
  checks.length=0;
  await manager.start('sumatra-pdf','導入');
  assert.equal((await settled(manager)).状態,'完了');
  assert.deepEqual(checks,[[false,false],[true,false],[true,true]]);
  assert.equal(winget,1);assert.equal(desktop,1);
  const state=await manager.snapshot();
  assert.deepEqual(state.項目[0].操作,['再導入','削除']);
  assert.deepEqual(state.項目.slice(1),initial.項目.slice(1));
  manager.invalidate();await manager.snapshot();
  assert.equal(winget,2);assert.equal(desktop,2);
});

test('並行導入で後から完了した確認が、先に更新した別項目の操作可否を元に戻さない',async t=>{
  const gate=defer(),installed=new Set();
  let waiting=false;
  const inspect=async entry=>{
    const done=installed.has(entry.id);
    if(done&&entry.id==='grok'){waiting=true;await gate.promise;}
    return {item:{id:entry.id,操作:done?['削除']:['導入']},context:{lockKey:entry.id}};
  };
  const execute=async entry=>{installed.add(entry.id);return success;};
  const {manager}=fixture(t,{
    entries:['grok','agy'].map(id=>({id,name:id})),
    inspectGrokFn:inspect,inspectAntigravityFn:inspect,
    executeGrokFn:execute,executeAntigravityFn:execute,
  });
  await manager.snapshot();
  try{
    await manager.start('grok','導入');await until(()=>waiting);
    await manager.start('agy','導入');
    await until(async()=>!(await manager.snapshot()).実行.実行中);
    assert.deepEqual((await manager.snapshot()).項目[1].操作,['削除']);
  }finally{gate.resolve();}
  await settled(manager);
  assert.deepEqual((await manager.snapshot()).項目.map(item=>item.操作),[['削除'],['削除']]);
});

test('Rust と LLVM の並行導入は Codex の前提表示を新しい確認結果に保つ',async t=>{
  const gate=defer(),installed=new Set();
  let waiting=false;
  const inspect=async entry=>({item:{id:entry.id,操作:installed.has(entry.id)?['削除']:['導入']},context:{lockKey:entry.id}});
  const execute=async entry=>{installed.add(entry.id);return success;};
  const {manager}=fixture(t,{
    entries:['rust','llvm-mingw','aidiy_codex'].map(id=>({id,name:id})),
    inspectRustFn:inspect,inspectLlvmMingwFn:inspect,
    executeRustFn:execute,executeLlvmMingwFn:execute,
    inspectCodexCompileFn:async entry=>{
      const count=installed.size;
      if(count===1){waiting=true;await gate.promise;}
      return {item:{id:entry.id,操作:['導入'],状況:String(count)}};
    },
  });
  await manager.snapshot();
  try{
    await manager.start('rust','導入');await until(()=>waiting);
    await manager.start('llvm-mingw','導入');
    await until(async()=>!(await manager.snapshot()).実行.実行中);
    assert.equal((await manager.snapshot()).項目[2].状況,'2');
  }finally{gate.resolve();}
  await settled(manager);
  const state=await manager.snapshot();
  assert.deepEqual(state.項目.slice(0,2).map(item=>item.操作),[['削除'],['削除']]);
  assert.equal(state.項目[2].状況,'2');
});

test('外部コンパイルの進捗確認中は無関係な導入元を再照会しない',async t=>{
  let running=true,otherChecks=0;
  const {manager,probes}=fixture(t,{
    entries:['aidiy_codex','sumatra-pdf'].map(id=>({id,name:id})),
    inspectCodexCompileFn:async entry=>({item:{id:entry.id,外部実行中:running,操作:[]}}),
    inspectSumatraFn:async entry=>{otherChecks++;return {item:{id:entry.id,操作:['導入']}};},
  });
  assert.equal((await manager.snapshot()).項目[0].外部実行中,true);
  await manager.snapshot();
  running=false;
  const result=await manager.snapshot();
  assert.equal(result.項目[0].最終確認.状態,'OK');
  assert.deepEqual(probes,['aidiy_codex']);
  assert.equal(otherChecks,1);
});

test('FFmpeg は各行から単一パッケージ操作を行い、終了後3行を共通 probe / 結果反映へ1回ずつ渡す',async t=>{
  for(const id of ['ffmpeg','ffprobe','ffplay']){
    const f=fixture(t);await f.manager.start(id,'再導入');const job=await settled(f.manager);
    assert.equal(job.状態,'完了');assert.equal(f.calls.length,1);assert.equal(f.calls[0].id,id);
    assert.deepEqual(f.probes,['ffmpeg','ffprobe','ffplay']);assert.deepEqual(f.results,f.probes);
    assert.deepEqual(job.結果一覧.map(row=>row.id),f.probes);assert.equal(job.結果.id,id);assert.equal(job.確認済み,true);
    assert.deepEqual(job.関連項目,f.probes);assert.equal(f.locks.length,1);
    assert.equal(f.calls[0].options.env.OPENAI_API_KEY,undefined);
  }
});
test('FFmpeg の削除失敗・中止でも3項目を確認し、1項目の probe 例外で後続を飛ばさない',async t=>{
  for(const action of ['失敗','中止','probe例外']){
    const gate=defer();let executing=false;const probes=[];
    const f=fixture(t,{executeFfmpegFn:async(_entry,_action,_context,options)=>{executing=true;if(action==='中止'){await gate.promise;assert.equal(options.signal.aborted,true);}if(action==='失敗')throw Object.assign(Error('合成の失敗'),{status:409});},probeFn:async entry=>{probes.push(entry.id);if(action==='probe例外'&&entry.id==='ffprobe')throw Error('private detail');return {id:entry.id,状態:'未検出',パス:null};}});
    const state=await f.manager.start('ffmpeg','削除');await until(()=>executing);
    if(action==='中止'){await f.manager.cancel(state.実行.実行ID);gate.resolve();}
    const job=await settled(f.manager);assert.deepEqual(probes,['ffmpeg','ffprobe','ffplay']);assert.doesNotMatch(job.ログ,/private detail/);
    assert.equal(job.状態,action==='中止'?'中止':'失敗');
  }
});
test('追加対象は同じコンソール・排他を使い、未承認対象と Ollama 削除は実行しない',async t=>{
  for(const id of ['ollama','obs','agy','grok','chrome']){
    const f=fixture(t);await f.manager.start(id,'導入');const job=await settled(f.manager);
    assert.equal(job.状態,'完了');assert.deepEqual(f.probes,[id]);assert.equal(f.calls.length,1);assert.match(job.ログ,/固定プロバイダー/);
  }
  const f=fixture(t);
  for(const id of ['node','python','uv','code','electron','constructor','toString','__proto__'])await assert.rejects(()=>f.manager.start(id,'導入'),{status:404});
  await f.manager.start('ollama','削除');assert.equal((await settled(f.manager)).状態,'失敗');assert.equal(f.calls.length,0);
});
test('Ollama 更新はモデル保存先だけを確認・更新環境へ渡し、他のCLIや秘密設定には広げない',async t=>{
  for(const id of ['ollama','obs']){
    const models='D:\\shared models',inspections=[];
    const f=fixture(t,{env:{OLLAMA_MODELS:models,OLLAMA_API_KEY:'fixture-private-key',OLLAMA_HOST:'http://other.invalid',OPENAI_API_KEY:'fixture-private-key'},inspectWingetFn:async({entries,env})=>{
      inspections.push(env);return {items:entries.map(entry=>({id:entry.id,操作:['再導入']})),context:{lockKey:'C:\\Windows\\aidiy-winget'}};
    }});
    await f.manager.start(id,'再導入');assert.equal((await settled(f.manager)).状態,'完了');assert.equal(f.calls.length,1);
    assert.ok(inspections.length>0);assert.ok(inspections.every(env=>env.OLLAMA_MODELS===models));
    assert.equal(f.calls[0].options.env.OLLAMA_MODELS,id==='ollama'?models:undefined);
    for(const env of [...inspections,f.calls[0].options.env])for(const key of ['OLLAMA_API_KEY','OLLAMA_HOST','OPENAI_API_KEY'])assert.equal(env[key],undefined);
  }
});
test('WinGet 所有元とロックキーをロック下で再照合し、変更時は操作しない',async t=>{
  for(const change of ['ownership','lock']){
    let locked=false,released=false;const f=fixture(t,{acquireLock:async()=>{locked=true;return async()=>{released=true;};},inspectWingetFn:async({entries})=>({items:entries.map(entry=>({id:entry.id,操作:locked&&change==='ownership'?[]:['導入']})),context:{lockKey:locked&&change==='lock'?'changed':'original'}})});
    await f.manager.start('obs','導入');assert.equal((await settled(f.manager)).状態,'失敗');assert.equal(f.calls.length,0);assert.equal(released,true);
  }
});
test('追加プロバイダーの停止未確認は同一項目だけ拒否し、別項目は並行でき、最終確認までロックを保持する',async t=>{
  const gate=defer(),releases=[];let options;
  const f=fixture(t,{acquireLock:async(_key,lock)=>async()=>{releases.push(lock.scope);},executeAntigravityFn:async(_e,_a,_c,value)=>{options=value;await gate.promise;throw Object.assign(Error('操作を中止しました。'),{status:409});}});
  t.after(()=>gate.resolve());const initial=await f.manager.start('agy','再導入');await until(()=>options);await f.manager.cancel(initial.実行.実行ID);options.onUncertain();
  assert.equal((await f.manager.snapshot()).実行.状態,'停止未確認');assert.deepEqual(releases,[]);assert.equal(f.probes.length,0);
  await assert.rejects(()=>f.manager.start('agy','導入'),{status:409});
  // 別項目は停止未確認の項目を待たずに実行できる。
  await f.manager.start('obs','導入');await until(()=>releases.includes('obs'));assert.deepEqual(releases,['obs'],'停止未確認の agy のロックは保持する');
  gate.resolve();await settled(f.manager);const jobs=(await f.manager.snapshot()).実行一覧;
  assert.equal(jobs.find(job=>job.対象==='agy').状態,'中止');assert.equal(jobs.find(job=>job.対象==='obs').状態,'完了');assert.deepEqual(releases,['obs','agy']);assert.deepEqual(f.probes,['obs','agy']);
});
test('WinGet 既定配置を共通カタログに登録し、操作直後と手動確認で同じ探索先を使う',async()=>{
  const all=await catalog();
  for(const id of ['ffmpeg','ffprobe','ffplay','uv']){
    const entry=all.find(row=>row.id===id);assert.ok(entry.paths.win32.includes(`$LOCALAPPDATA/Microsoft/WinGet/Links/${id}.exe`));assert.ok(entry.paths.win32.includes(`$PROGRAMFILES/WinGet/Links/${id}.exe`));
  }
  assert.ok(all.find(row=>row.id==='ollama').paths.win32.includes('$LOCALAPPDATA/Programs/Ollama/ollama.exe'));
  assert.ok(all.find(row=>row.id==='code').paths.win32.includes('$PROGRAMFILES/Microsoft VS Code/bin/code.cmd'));
});

test('実操作成功後の未導入照会コードを、操作の終了コードとして表示しない',async t=>{
  const f=fixture(t,{run:async command=>({...success,code:command.表示?0:0x8a150014}),executeWingetFn:async(_entry,_action,_context,options)=>{
    const result=await options.run({executable:'fixture-winget',args:['uninstall'],表示:'固定の削除',onData:options.onData});
    await options.run({executable:'fixture-winget',args:['list'],onData:()=>{}});return result;
  },probeFn:async entry=>({id:entry.id,状態:'未検出',パス:null})});
  await f.manager.start('obs','削除');const job=await settled(f.manager);assert.equal(job.状態,'完了');assert.equal(job.終了コード,0);
});

test('Antigravity の操作後は agy.exe の一覧も再確認し、残っていても削除の成否には使わない',async t=>{
  for(const action of ['再導入','削除']){
    const all=[...entries,{id:'agy-exe',name:'agy.exe',commands:[]}];
    const probes=[];
    const f=fixture(t,{entries:all,probeFn:async entry=>{probes.push(entry.id);return entry.id==='agy-exe'
      ?{id:'agy-exe',状態:'OK',検出フォルダ:['C:\fixture\.gemini\bin'],説明:'1 か所で検出',確認日時:'2026-10-19T23:00:00Z'}
      :{id:'agy',状態:action==='削除'?'未検出':'OK',パス:action==='削除'?null:'C:\fixture\agy\bin\agy.exe',確認日時:'2026-10-19T23:00:00Z'};}});
    await f.manager.start('agy',action);const job=await settled(f.manager);
    assert.equal(job.状態,'完了');assert.deepEqual(probes,['agy','agy-exe']);
    assert.deepEqual(job.結果一覧.map(row=>row.id),['agy','agy-exe']);assert.equal(job.結果.id,'agy');assert.deepEqual(job.関連項目,['agy']);
    assert.match(job.ログ,/確認結果 \[agy\.exe\]: OK/);
  }
});

test('FFmpeg は固定スクリプトで専用配置だけを管理し、外部版が残っても削除成功',async t=>{
  let state='missing';
  const commands=[];
  const home=path.resolve('fixture-home');
  const f=fixture(t,{
    inspectFfmpegFn:(entry,opts)=>inspectFfmpeg(entry,{...opts,home,resolve:async()=>path.resolve('python.exe')}),
    executeFfmpegFn:undefined,
    inspectWingetFn:async({entries})=>{
      assert.ok(entries.every(entry=>!FFMPEG_IDS.includes(entry.id)));
      return {items:entries.map(entry=>({id:entry.id,操作:[]}))};
    },
    run:async cmd=>{
      assert.equal(path.basename(cmd.args[4]),'windows_ffmpeg.py');
      assert.deepEqual(cmd.args.slice(0,4),['-I','-B','-X','utf8']);
      assert.equal(cmd.env.OPENAI_API_KEY,undefined);
      const action=cmd.args.at(-1);
      if(action==='status')cmd.onData(JSON.stringify({state}));
      else {commands.push(action);state=action==='remove'?'missing':'managed';}
      return success;
    },
    probeFn:async entry=>({id:entry.id,状態:'OK',パス:'C:/external/'+entry.id+'.exe'}),
  });
  for(const [id,action] of [['ffplay','導入'],['ffprobe','再導入'],['ffmpeg','削除']]){
    await f.manager.start(id,action);
    const job=await settled(f.manager);
    assert.equal(job.状態,'完了',job.ログ);
    assert.equal(job.結果一覧.length,3);
  }
  assert.deepEqual(commands,['install','reinstall','remove']);
  assert.deepEqual(f.locks,Array(3).fill(path.join(home,'.aidiy','bin','ffmpeg')));
});
