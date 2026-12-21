import test from 'node:test';
import assert from 'node:assert/strict';
import {createInstallProcessReader,createInstallProcessTracker,readWindowsInstallProcesses} from '../diag/導入管理/process_state.mjs';
const row=(pid,parentPid,created)=>({pid,parentPid,created});
test('同時監視は一覧を共有し、照会開始後に追加した監視には次の一覧を渡す',async()=>{
 let calls=0,release;
 const gate=new Promise(resolve=>{release=resolve;});
 const read=createInstallProcessReader(async()=>{
   calls++;
   if(calls===1){await gate;return [row(10,1,10000)];}
   return [row(11,1,10000)];
 });
 const track=pid=>createInstallProcessTracker(pid,{started:10000,read});
 const first=track(10),second=track(11);
 const batch=Promise.all([first.running(),second.running()]);
 await Promise.resolve();assert.equal(calls,1);
 const next=Promise.all([read(),read()]);
 await Promise.resolve();assert.equal(calls,1);
 release();
 assert.deepEqual(await batch,[true,false]);
 assert.deepEqual(await next,[[row(11,1,10000)],[row(11,1,10000)]]);
 assert.equal(calls,2);
 assert.deepEqual(await Promise.all([first.running(),second.running()]),[false,true]);
 assert.equal(calls,3);
});
test('共有照会の失敗は全対象で不明とし、次回は新しい一覧で復旧する',async()=>{
 let calls=0;
 const read=createInstallProcessReader(async()=>{if(++calls===1)throw Error('timeout');return [row(11,1,10000)];});
 const trackers=[10,11].map(pid=>createInstallProcessTracker(pid,{started:10000,read}));
 const check=()=>Promise.all(trackers.map(tracker=>tracker.running()));
 assert.deepEqual(await check(),[null,null]);assert.equal(calls,1);
 assert.deepEqual(await check(),[false,true]);assert.equal(calls,2);
});
test('親終了後の子孫、孫の終了まで監視する',async()=>{
 let rows=[row(10,1,10000),row(11,10,10001)];
 const tracker=createInstallProcessTracker(10,{started:10000,read:async()=>rows});
 assert.equal(await tracker.running(),true);
 rows=[row(11,10,10001),row(12,11,10002)];assert.equal(await tracker.running(),true);
 rows=[row(12,11,10002)];assert.equal(await tracker.running(),true);
 rows=[];assert.equal(await tracker.running(),false);
});
test('終了済みPIDが再利用された別プロセスとその子を追わない',async()=>{
 let rows=[row(10,1,10000),row(11,10,10001)];
 const tracker=createInstallProcessTracker(10,{started:10000,read:async()=>rows});await tracker.running();
 rows=[row(10,1,20000),row(11,10,20001),row(12,10,20002)];assert.equal(await tracker.running(),false);
});
test('照会失敗は不明、復旧後に再確認',async()=>{
 let failed=true;const tracker=createInstallProcessTracker(10,{started:10000,read:async()=>{if(failed)throw Error('denied');return [];}});
 assert.equal(await tracker.running(),null);failed=false;assert.equal(await tracker.running(),false);
});
test('最初の照会前に終了した親の残存子も監視',async()=>{
 const tracker=createInstallProcessTracker(10,{started:10000,read:async()=>[row(11,10,10001)]});assert.equal(await tracker.running(),true);
});
test('OS照会失敗・破損結果ではプロセス無しと判定しない',async()=>{
 for(const output of ['', '{}','[]','[{"pid":1,"parentPid":0}]'])await assert.rejects(readWindowsInstallProcesses({execFileFn:(_e,_a,_o,cb)=>cb(null,output)}));
 await assert.rejects(readWindowsInstallProcesses({execFileFn:(_e,_a,_o,cb)=>cb(Error('timeout'))}));
});
test('終了監視は親子関係と生成時刻だけを照会し、ロックの照合には実行内容を残す',async()=>{
 const scripts=[];
 const execFileFn=(_exe,args,_opts,cb)=>{scripts.push(args.at(-1));cb(null,JSON.stringify([row(10,1,10000)]));};
 await readWindowsInstallProcesses({execFileFn,trackingOnly:true});
 await readWindowsInstallProcesses({execFileFn});
 assert.match(scripts[0],/-Property ProcessId,ParentProcessId,CreationDate/);
 assert.doesNotMatch(scripts[0],/CommandLine|ExecutablePath|\$_\.Name/);
 assert.match(scripts[1],/ExecutablePath.*Name.*CommandLine/);
});
test('Windows プロセス一覧は固定PowerShellで取得し作成時刻とPIDを検証',async()=>{
 let options;
 const rows=await readWindowsInstallProcesses({env:{SystemRoot:'C:\\Windows'},execFileFn:(exe,args,opts,cb)=>{options={exe,args,opts};cb(null,JSON.stringify([{pid:1,parentPid:0,created:123,name:'node.exe',commandLine:'node diag'}]));}});
 assert.equal(rows[0].created,123);assert.match(options.exe,/powershell\.exe$/);assert.equal(options.opts.timeout,10000);assert.match(options.args.at(-1),/Get-CimInstance Win32_Process/);
});
