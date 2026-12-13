// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {createInstallManager} from '../diag/導入管理/導入管理.mjs';
import {SUMATRA_ID,inspectSumatra} from '../diag/導入管理/sumatra.mjs';

const entry={id:SUMATRA_ID,name:'Sumatra PDF'};
const python=path.resolve('fixtures/python.exe');
const options={platform:'win32',env:{},resolve:async()=>python};

test('the portable placement controls availability, and other platforms do not run Python',async()=>{
  let calls=0;
  for(const [state,actions] of [['missing',['導入']],['managed',['再導入','削除']],['unmanaged',[]]]) {
    const result=await inspectSumatra(entry,{...options, run:async cmd=>{
      calls++; assert.equal(cmd.args.at(-1),'status');
      cmd.onData(JSON.stringify({state})); return {code:0};
    }});
    assert.deepEqual(result.item.操作,actions);
  }
  for(const platform of ['linux','darwin']){
    const result=await inspectSumatra(entry,{...options,platform,run:()=>assert.fail('unexpected process')});
    assert.deepEqual(result.item.操作,[]);
  }
  assert.equal(calls,3);
});

test('Diag runs only the three fixed commands, rechecks, and keeps an external copy after removal',async t=>{
  let state='missing', changes=[], probes=0, locks=0;
  const manager=createInstallManager({
    entries:[entry], platform:'win32', env:{PROCESSOR_ARCHITECTURE:'AMD64',GITHUB_TOKEN:'secret'},
    inspectSumatraFn:(entry,opts)=>inspectSumatra(entry,{...opts,resolve:options.resolve}),
    acquireLock:async(prefix,{scope})=>{
      assert.equal(path.basename(prefix),'sumatrapdf'); assert.equal(path.basename(path.dirname(prefix)),'bin'); assert.equal(scope,SUMATRA_ID);
      locks++; return async()=>{};
    },
    run:async command=>{
      assert.equal(command.executable,python);
      assert.deepEqual(command.args.slice(0,4),['-I','-B','-X','utf8']);
      assert.equal(path.basename(command.args[4]),'windows_sumatra.py');
      assert.equal(command.env.PROCESSOR_ARCHITECTURE,'AMD64');
      assert.equal('GITHUB_TOKEN' in command.env,false);
      const action=command.args[5];
      assert.equal(command.args.length,6);
      if(action==='status')command.onData(JSON.stringify({state}));
      else {
        changes.push(action);
        state=action==='remove'?'missing':'managed';
      }
      return {code:0};
    },
    probeFn:async()=>{probes++;return {id:SUMATRA_ID,状態:'OK',パス:'C:/Other/SumatraPDF.exe'};},
  });
  t.after(()=>manager.close());
  await assert.rejects(manager.start(SUMATRA_ID,'install'),{status:404});
  async function operation(action){
    await manager.start(SUMATRA_ID,action);
    for(let i=0;i<100&&manager.busy();i++)await pause(5);
    assert.equal(manager.busy(),false);
    return (await manager.snapshot()).実行;
  }
  assert.deepEqual((await manager.snapshot()).項目[0].操作,['導入']);
  assert.equal((await operation('導入')).状態,'完了');
  assert.deepEqual((await manager.snapshot()).項目[0].操作,['再導入','削除']);
  assert.equal((await operation('再導入')).状態,'完了');
  const removed=await operation('削除');
  assert.equal(removed.状態,'完了');
  assert.match(removed.説明,/別途導入/);
  assert.deepEqual((await manager.snapshot()).項目[0].操作,['導入']);
  assert.equal(locks,3);
  assert.equal(probes,3);
  assert.deepEqual(changes,['install','reinstall','remove']);
});
