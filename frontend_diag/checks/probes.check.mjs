// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {probe,resolveProgram,resolveMuseInstallation,scan,catalog,expandPath,inspectWsl,installProbeEntry} from '../diag/診断/probes.mjs';
import {securityVersionWarning} from '../diag/診断/セキュリティバージョン.mjs';

async function fixture(code,options={}) {
 const directory=await mkdtemp(path.join(os.tmpdir(),'diag-test-'));
 try {const script=path.join(directory,'fixture.cjs');await writeFile(script,code);return await probe({id:'fixture',version_args:[script]}, {resolve:async()=>process.execPath,timeout:5000,...options});}
 finally {await rm(directory,{recursive:true,force:true});}
}
test('missing and unsupported are separate',async()=>{
 assert.equal((await probe({id:'absent',commands:['no-such-aidiy-tool'],version_args:['--version']})).状態,'未検出');
 assert.equal((await probe({id:'other',platforms:['imaginary']})).状態,'未確認');
});

test('Muse Code は Grok Build の次にあり、公式ランチャーを起動せず3 OSの本体を検出する', async t => {
 const entries = await catalog(), index = entries.findIndex(entry => entry.id === 'grok');
 const muse = entries[index+1];
 assert.equal(muse.id,'muse'); assert.equal(muse.name,'Muse Code'); assert.equal(muse.menuGroup,'CLI群');
 assert.equal(entries[index+2].id,'opencode'); assert.equal(muse.usageTier,'cli'); assert.equal(muse.featureRequired,true);
 const root = await mkdtemp(path.join(os.tmpdir(),'diag-muse-'));
 // Windows 上で POSIX の PATH を模擬するときは、区切り文字と衝突するドライブ文字を外す。
 const cwd=process.cwd();
 t.after(() => {process.chdir(cwd); return rm(root,{recursive:true,force:true});});
 if (process.platform === 'win32') process.chdir(root);
 for(const platform of ['win32','darwin','linux']){
   const home = path.join(root,platform), windows = platform === 'win32';
   const directory = windows ? path.join(home,'Programs','muse') : path.join(home,'.local','bin');
   const env = {PATH:'',LOCALAPPDATA:home}, opts = {platform,env,home};
   const version = '1.2.3-R456.7', receipt = path.join(directory,'.muse-version');
   const cli = path.join(directory,windows?'muse.cmd':'muse');
   assert.equal((await probe(muse,opts)).状態,'未検出');
   await mkdir(directory,{recursive:true});
   await writeFile(cli,'not an executable script',{mode:0o755});
   assert.equal((await probe(muse,opts)).状態,'未確認');
   if(windows){
     await writeFile(path.join(directory,'.muse-launcher.ps1'),'fixture');
     await writeFile(path.join(directory,'muse.exe'),'unrelated');
   }
   await writeFile(receipt,version+'\n');
   assert.equal((await probe(muse,opts)).状態,'未確認');
   await writeFile(path.join(directory,`muse-bin-${version}${windows?'.exe':''}`),'fixture',{mode:0o755});
   const found = await probe(muse,opts);
   assert.deepEqual([found.状態,found.バージョン,found.パス],['OK',version,cli]);
   assert.equal(await resolveProgram(muse,opts), (await resolveMuseInstallation(opts)).binary);
   const relative = path.relative(process.cwd(),directory);
   if (!path.isAbsolute(relative)) {
     const relativeOptions = {platform,home:root,env:{PATH:relative,MUSE_INSTALL_DIR:relative}};
     assert.equal(await resolveProgram(muse,relativeOptions),null);
     assert.equal((await probe(muse,relativeOptions)).状態,'未検出');
   }
   const pathEntry=process.platform==='win32' && !windows ? directory.replace(/^[A-Za-z]:/,'') : directory;
   for(const variables of [{PATH:pathEntry},{PATH:'',MUSE_INSTALL_DIR:directory}]){
     const alternate = await probe(muse,{platform,home:root,env:variables});
     assert.equal(alternate.状態,'OK'); assert.equal(alternate.パス,cli);
   }
   await writeFile(receipt,'../other');
   assert.equal((await probe(muse,opts)).状態,'未確認');
 }
});
test('GUI/no version and Windows wrappers only discover',async()=>{
 for(const entry of [{id:'gui',version_args:null},{id:'wrapper',version_args:['--version']}]) {
 const result=await probe(entry,{resolve:async()=>'/fake/tool.cmd'});assert.equal(result.状態,'OK'); }
});
test('safe actual Node version',async()=>{
 const result=await probe({id:'node',commands:['node'],version_args:['--version']});
 assert.equal(result.バージョン,process.versions.node);
 const warning=securityVersionWarning('node',process.versions.node);
 assert.equal(result.状態,warning?'注意':'OK');
 if(warning)assert.ok(result.説明.includes(warning));
});
test('default deadline accepts a version command taking longer than five seconds',async()=>{
 const result=await fixture('setTimeout(()=>console.log("1.2.3"),6000)',{timeout:undefined});
 assert.equal(result.状態,'OK');assert.equal(result.バージョン,'1.2.3');
});
test('failure, timeout and output caps',async()=>{
 assert.equal((await fixture('process.exit(9)')).状態,'NG');
 assert.match((await fixture('setInterval(()=>{},1000)',{timeout:250})).説明,/タイムアウト/);
 assert.match((await fixture('process.stdout.write("x".repeat(1000000))')).説明,/上限/);
});
test('parent exit with inherited pipe holder is bounded',{skip:process.platform==='win32'},async()=>{
 const start=Date.now(); const result=await fixture('require("child_process").spawn(process.execPath,["-e","setInterval(()=>{},1000)"],{stdio:["ignore",process.stdout,process.stderr]});console.log("1.2.3");process.exit(0);',{timeout:1000});
 assert.ok(Date.now()-start<1500);assert.equal(result.状態,'OK');
});
test('raw output and sensitive inherited environment never returned',async()=>{
 process.env.AIDIY_TEST_SECRET='private-fixture';
 try {const result=await fixture('console.log(process.env.AIDIY_TEST_SECRET?"9.9.9":"1.2.3");console.log("private-output");');assert.equal(result.バージョン,'1.2.3');assert.ok(!JSON.stringify(result).includes('private'));}
 finally {delete process.env.AIDIY_TEST_SECRET;}
});
test('scan maximum concurrency is four and results keep catalog ordering',async()=>{
 let active=0,max=0;const result=await scan(Array.from({length:13},(_,id)=>({id})),async e=>{active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,2));active--;return e.id;});assert.equal(max,4);assert.deepEqual(result,Array.from({length:13},(_,i)=>i));
});
test('standard paths expand supported environment syntax',()=>{
 assert.equal(expandPath('~/$ROOT/%ROOT%/${ROOT}',{ROOT:'value'},'/home/user'),'/home/user/value/value/value');
 assert.equal(expandPath('${UNKNOWN}/bin',{}),null);
 assert.equal(expandPath('${PROGRAMFILES(X86)}/Chrome',{'PROGRAMFILES(X86)':'C:/Program Files (x86)'}),'C:/Program Files (x86)/Chrome');
});
test('catalog identifiers unique; fixed version args and source evidence required',async()=>{
 const entries=await catalog();assert.ok(entries.length>=24);assert.equal(entries[0].id,'python');assert.equal(entries[1].id,'uv');assert.equal(new Set(entries.map(e=>e.id)).size,entries.length);
 for(const entry of entries) {assert.ok(entry.sources.length);if (entry.kind === 'desktop_app') {assert.deepEqual(entry.commands,[]);assert.ok(entry.paths);} else assert.ok(entry.commands.length);assert.ok(entry.version_args===null || (Array.isArray(entry.version_args)&&entry.version_args.every(v=>typeof v==='string')));}
});
test('Windows disk converter is not ImageMagick',async()=>{
 const directory=await mkdtemp(path.join(os.tmpdir(),'diag-convert-'));const {mkdir}=await import('node:fs/promises');
 try {const system=path.join(directory,'Windows','System32');await mkdir(system,{recursive:true});await writeFile(path.join(system,'convert.exe'),'fixture');assert.equal(await resolveProgram({id:'convert',commands:['convert']},{platform:'win32',env:{PATH:system}}),null);}
 finally {await rm(directory,{recursive:true,force:true});}
});

test('アプリは指定順で表示し、PATH に CLI だけがあっても導入済みにしない', async t => {
 const apps = (await catalog()).filter(entry => entry.menuGroup === 'アプリ');
 assert.deepEqual(apps.map(entry => entry.name), ['GitHub Desktop','ChatGPT','Claude Desktop','Antigravity IDE','Grok']);
 const directory = await mkdtemp(path.join(os.tmpdir(),'diag-ai-app-'));
 t.after(() => rm(directory,{recursive:true,force:true}));
 for (const name of ['git.exe','gh.exe','codex.exe','claude.exe','agy.exe','grok.exe']) await writeFile(path.join(directory,name),'CLI');
 const opts = {platform:'win32',env:{PATH:directory,LOCALAPPDATA:directory,PROGRAMFILES:directory},readWindowsApps:async()=>[]};
 for (const app of apps) {
   assert.equal((await probe(app,opts)).状態,'未検出',app.name);
   assert.deepEqual(app.commands,[]);
 }
 const {mkdir} = await import('node:fs/promises');
 const folder = path.join(directory,'Programs','Antigravity IDE');
 await mkdir(folder,{recursive:true});
 await writeFile(path.join(folder,'Antigravity IDE.exe'),'GUI');
 assert.equal((await probe(apps[3],opts)).パス,path.join(folder,'Antigravity IDE.exe'));
});

test('Windows は現在のユーザーの GUI 登録を使い、列挙失敗・アプリの別製品の登録を区別する', async () => {
 const apps = (await catalog()).filter(entry => entry.menuGroup === 'アプリ');
 const records = [
   {Name:'ChatGPT Classic',AppID:'OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0!ChatGPT'},
   {Name:'ChatGPT',AppID:'OpenAI.Codex_2p2nqsd0c76g0!App'},
   {Name:'Claude',AppID:'Claude_pzs8sxrjxfjjc!Claude'},
   {Name:'Antigravity IDE',AppID:'Google.AntigravityIDE'},
   {Name:'GitHub Desktop',AppID:'com.squirrel.GitHubDesktop.GitHubDesktop'},
   {Name:'Grok',AppID:'Chrome._crx_'+'a'.repeat(32)},
 ];
 const opts = {platform:'win32',resolve:async()=>null,readWindowsApps:async()=>records};
 const results = await scan(apps, app => probe(app,opts));
 assert.deepEqual(results.map(row=>row.状態),['OK','OK','OK','OK','OK']);
 const aide = apps.find(app => app.id === 'antigravity-ide');
 const otherAntigravity = [{Name:'Antigravity',AppID:'com.google.antigravity'},{Name:'Antigravity IDE',AppID:'com.google.antigravity'}];
 assert.equal((await probe(aide,{...opts,readWindowsApps:async()=>otherAntigravity})).状態,'未検出');
 assert.match(results[4].説明,/ブラウザーからアプリとして登録/);
 assert.equal((await probe(apps[4],{...opts,readWindowsApps:async()=>[{Name:'Grok',AppID:'OtherVendor.OtherProduct_123!App'}]})).状態,'未検出');
 assert.equal(results[1].パス,'shell:AppsFolder\\'+records[1].AppID);
 const unavailable = await probe(apps[0],{...opts,readWindowsApps:async()=>{throw Error('unavailable');}});
 assert.equal(unavailable.状態,'未確認');
});

test('Linux の Grok はブラウザでアプリ登録されたランチャーを検出する', async t => {
 const app = (await catalog()).find(entry=>entry.id==='grok-app');
 const directory = await mkdtemp(path.join(os.tmpdir(),'diag-grok-app-'));
 t.after(() => rm(directory,{recursive:true,force:true}));
 const {mkdir} = await import('node:fs/promises');
 const folder = path.join(directory,'applications');
 await mkdir(folder);
 const id = 'a'.repeat(32), file = path.join(folder,`chrome-${id}-Default.desktop`);
 const opts = {platform:'linux',env:{XDG_DATA_HOME:directory},resolve:async()=>null};
 await writeFile(file,'[Desktop Entry]\nName=Grok\nExec=grok --version\n');
 assert.equal((await probe(app,opts)).状態,'未検出');
 await writeFile(file,`[Desktop Entry]\nName=Grok\nExec=/usr/bin/google-chrome --app-id=${id}\n`);
 assert.equal((await probe(app,opts)).パス,file);
});
test('coverage is pinned to complete selected-source manifest and exact catalog bytes',async()=>{
 const {readFile}=await import('node:fs/promises');const {createHash}=await import('node:crypto');
 const coverage=JSON.parse(await readFile(new URL('../diag/診断/coverage.json',import.meta.url),'utf8'));
 // Windows の改行変換（CRLF）でチェックアウトされても、記録時の LF の内容と比較する。
 const lf=bytes=>Buffer.from(bytes.toString('utf8').replaceAll('\r\n','\n'),'utf8');
 const manifestBytes=lf(await readFile(new URL('../reference/source-manifest.json',import.meta.url)));
 const catalogBytes=lf(await readFile(new URL('../diag/診断/catalog.json',import.meta.url)));
 assert.equal(coverage.complete,true);assert.equal(coverage.sourceTargetFiles,3333);assert.equal(coverage.scannedSourceFiles,3333);
 const manifest=JSON.parse(manifestBytes);
 assert.equal(manifest.length,3333);assert.equal(createHash('sha256').update(manifestBytes).digest('hex'),coverage.sourceTargetManifestSha256);
 assert.equal(new Set(manifest.map(entry=>entry.path)).size,manifest.length);
 const groups={};
 for(const entry of manifest){
  assert.match(entry.sha,/^[a-f0-9]{40}$/);
  const group=entry.path.split('/')[0];
  groups[group]=(groups[group]??0)+1;
 }
 assert.deepEqual(groups,Object.fromEntries(Object.entries(coverage.groups).map(([name,group])=>[name,group.target])));
 assert.equal(JSON.parse(catalogBytes).length,33);assert.equal(createHash('sha256').update(catalogBytes).digest('hex'),coverage.catalogSha256);
 for (const entry of JSON.parse(catalogBytes)) assert.ok(entry.evidence?.length && entry.evidence.every(e=>e.path && Number.isInteger(e.line) && e.line>0));
});

test('menu classification keeps base minimal and all source evidence',async()=>{
 const entries=await catalog('win32');
 assert.deepEqual(entries.filter(e=>e.menuGroup==='ベース').map(e=>e.id),['python','uv','node','npm','npx','git','electron','sumatra-pdf','wsl']);
 assert.ok(entries.every(e=>!['optional','reference'].includes(e.usageTier)));
 assert.ok(entries.every(e=>!['pip','bash','docker','curl','winget'].includes(e.id)));
 for(const e of entries) {assert.ok(['ベース','開発環境等','CLI群','アプリ','その他拡張'].includes(e.menuGroup));assert.ok(e.usageTier);}
 assert.equal(entries.find(e=>e.id==='ffmpeg').usageTier,'integration');
 assert.equal(entries.find(e=>e.id==='chrome').name,'Chrome');
 assert.equal(entries.find(e=>e.id==='code').name,'VS Code');
 assert.deepEqual(entries.filter(e=>e.menuGroup==='その他拡張').map(e=>e.id),['ffmpeg','ffprobe','ffplay','obs']);
 assert.equal(entries.find(e=>e.id==='codex').menuGroup,'CLI群');
 assert.deepEqual(entries.filter(e=>e.menuGroup==='CLI群').map(e=>e.id),['claude','codex','copilot','agy','agy-exe','grok','muse','opencode','ollama','aidiy_codex']);
 assert.deepEqual(entries.filter(e=>e.menuGroup==='開発環境等').map(e=>e.id),['chrome','code','rust','llvm-mingw','makecode']);
 // aidiy_codex は起動コマンドではなく、同梱ソースをビルドした実行ファイルの有無を診断する例外。
 assert.ok(entries.every(e=>(e.id==='aidiy_codex' || !e.id.startsWith('aidiy_')) && !['hermes','afplay','gst-launch','pwsh','edge','brave'].includes(e.id)));
 for(const entry of entries) assert.ok(entry.sources.every(s=>!s.startsWith('command_hermes/')) && entry.evidence.every(e=>!e.path.startsWith('command_hermes/')));
 assert.equal(entries.filter(e=>e.usageTier==='integration').length,11);
});

test('WSL は Windows のみで標準配置を確認し、ほかの OS では探索しない', async () => {
  const entry=(await catalog('win32')).find(row=>row.id==='wsl');
  assert.equal(entry.wholeSystemRequired,false);
  assert.deepEqual(installProbeEntry(entry,'win32').commands,[]);
  assert.equal((await probe(entry,{platform:'win32',resolve:async()=>null})).状態,'未検出');
  for (const platform of ['linux','darwin']) {
    assert.equal((await catalog(platform)).some(row=>row.id==='wsl'),false);
    const result=await probe(entry,{platform,resolve:()=>assert.fail('対象外の探索')});
    assert.equal(result.状態,'未確認');
  }
});

test('WSL 本体 3.x と実行方式 1/2 を区別し、停止中を含め、環境名を残さない', async () => {
  const calls=[];
  const result=await inspectWsl(async args=>{
    calls.push(args);
    return args[0]==='--version'
      ? {code:0,text:'WSL バージョン: 3.0.5.0\r\nカーネル バージョン: 6.6.0'}
      : {code:0,text:'  NAME  STATE  VERSION\r\n* private Linux   Stopped  2\r\n  private-old   実行中  1\r\n'};
  });
  assert.deepEqual(calls,[['--version'],['--list','--verbose']]);
  assert.equal(result.状態,'OK');
  assert.equal(result.バージョン,'3.0.5.0');
  assert.match(result.説明,/2 件.*WSL 2 が 1 件.*WSL 1 が 1 件.*既定は WSL 2/);
  assert.doesNotMatch(JSON.stringify(result),/private/);
});

test('WSL 旧版、配布環境なし、未導入、失敗、タイムアウトを区別する', async () => {
  const old={code:1,text:'unknown option'};
  const modern={code:0,text:'WSL version: 2.4.11.0'};
  const inspect=(version,list)=>inspectWsl(async args=>args[0]==='--version'?version:list);
  const inbox=await inspect(old,{code:0,text:'* test  Stopped  2'});
  assert.equal(inbox.状態,'OK');
  assert.equal(inbox.バージョン,null);
  for (const text of ['Windows Subsystem for Linux has no installed distributions.',
    'Linux 用 Windows サブシステムには、ディストリビューションがインストールされていません。']) {
    assert.equal((await inspect(modern,{code:1,text})).状態,'注意');
  }
  assert.equal((await inspect(modern,{code:0,text:''})).状態,'注意');
  assert.equal((await inspect(old,{code:1,text:'Linux 用 Windows サブシステムがインストールされていません。'})).状態,'未検出');
  assert.equal((await inspect(old,{code:0,text:''})).状態,'ERR');
  const denied=await inspect(modern,{code:1,text:'private error'});
  assert.equal(denied.状態,'ERR');
  assert.equal(denied.バージョン,'2.4.11.0');
  assert.doesNotMatch(JSON.stringify(denied),/private/);
  const timeout={状態:'ERR',説明:'タイムアウト'};
  assert.equal((await inspect(modern,timeout)).状態,'ERR');
  assert.deepEqual(await inspect(timeout,old),timeout);
});

test('version warning, NG command failure and ERR execution failures are distinct',async()=>{
 const tooOld=await probe({id:'fixture',version_args:['--version'],minimumVersion:'999.0'}, {resolve:async()=>process.execPath});
 assert.equal(tooOld.状態,'注意');assert.equal(tooOld.バージョン,process.versions.node);assert.equal(tooOld.パス,process.execPath);assert.match(tooOld.説明,/要件/);
 const broken=await probe({id:'fixture',version_args:['--version']},{resolve:async()=>'/no-such-diag-executable'});assert.equal(broken.状態,'ERR');
 assert.equal((await fixture('setInterval(()=>{},1000)')).状態,'ERR');
 assert.equal((await fixture('process.stdout.write("x".repeat(1000000))')).状態,'ERR');
 const excluded=await probe({id:'fixture',platforms:['imaginary']});assert.equal(excluded.状態,'未確認');assert.match(excluded.説明,/対象外/);
});

test('managed Antigravity ignores other copies; agy.exe lists every distinct folder without execution',async t=>{
 const {mkdir}=await import('node:fs/promises');
 const root=await mkdtemp(path.join(os.tmpdir(),'diag-agy-folders-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const local=path.join(root,'Local'),home=path.join(root,'User'),extra=path.join(root,'Separate Bin');
 const standard=path.join(local,'agy','bin'),extension=path.join(home,'.gemini','bin');
 for(const dir of [standard,extension,extra]) {await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'agy.exe'),'not an executable');}
 const entries=await catalog();
 const admin=entries.find(row=>row.id==='agy'), listing=entries.find(row=>row.id==='agy-exe');
 assert.equal(entries.indexOf(listing),entries.indexOf(admin)+1);
 assert.equal(listing.installAction,false);
 const options={platform:'win32',env:{LOCALAPPDATA:local,USERPROFILE:home,PATH:[extra,extra,extension].join(';')}};
 assert.equal((await probe(admin,options)).パス,path.join(standard,'agy.exe'));
 const result=await probe(listing,options);
 assert.equal(result.状態,'OK'); assert.equal(result.バージョン,null);
 assert.deepEqual(result.検出フォルダ,[extra,extension,standard]);
 const {writeInstallReport,mergeInstallResult}=await import('../diag/診断/headless.mjs');
 const {createPreviousResults}=await import('../diag/診断/前回結果.mjs');
 const storage=path.join(root,'reports'), now=new Date();
 await writeInstallReport([listing],[result],now,now,storage);
 const previous=()=>createPreviousResults({directory:storage}).snapshot();
 assert.deepEqual((await previous()).導入状況.結果[0].検出フォルダ,[extra,extension,standard]);
 await rm(path.join(standard,'agy.exe'));
 assert.equal((await probe(admin,options)).状態,'未検出');
 const after=await probe(listing,options);
 assert.deepEqual(after.検出フォルダ,[extra,extension]);
 await mergeInstallResult([listing],after,storage);
 assert.deepEqual((await previous()).導入状況.結果[0].検出フォルダ,[extra,extension]);
});

test('VS Code の copilot-shim だけでは Copilot CLI を OK にせず、並存する本体があれば本体を採用する',async t=>{
 const {mkdir}=await import('node:fs/promises');
 const root=await mkdtemp(path.join(os.tmpdir(),'diag-copilot-shim-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const programs=path.join(root,'Program Files'),local=path.join(root,'Local'),roaming=path.join(root,'Roaming');
 const shimDir=path.join(programs,'Microsoft VS Code','bin','copilot-shim'),npm=path.join(roaming,'npm'),msi=path.join(local,'GitHubCopilotCLI');
 for(const dir of [shimDir,npm,msi])await mkdir(dir,{recursive:true});
 await writeFile(path.join(shimDir,'copilot.exe'),'shim');
 const entry=(await catalog()).find(row=>row.id==='copilot');
 const options={platform:'win32',env:{PATH:shimDir,ProgramFiles:programs,LOCALAPPDATA:local,APPDATA:roaming}};
 const shimOnly=await probe(entry,options);
 assert.equal(shimOnly.状態,'未検出');assert.equal(shimOnly.パス,null);assert.equal(shimOnly.起動用ファイル,path.join(shimDir,'copilot.exe'));
 assert.match(shimOnly.説明,/本体は未導入/);
 await writeFile(path.join(msi,'copilot.exe'),'msi');
 const viaMsi=await probe(entry,options);assert.equal(viaMsi.状態,'OK');assert.equal(viaMsi.パス,path.join(msi,'copilot.exe'));
 await writeFile(path.join(npm,'copilot.cmd'),'@echo off');
 const viaNpm=await probe(entry,options);assert.equal(viaNpm.状態,'OK');assert.equal(viaNpm.パス,path.join(npm,'copilot.cmd'));
 // 別の場所にある同名の copilot.exe は shim 扱いしない。
 const other=path.join(root,'Other');await mkdir(other);await writeFile(path.join(other,'copilot.exe'),'x');
 assert.equal((await probe(entry,{...options,env:{...options.env,PATH:other}})).パス,path.join(other,'copilot.exe'));
});

test('Git version probe reports the executable on PATH and leaves missing Git undetected', async t => {
 const git=(await catalog()).find(entry=>entry.id==='git');
 assert.deepEqual(git.version_args,['--version']);
 const directory=await mkdtemp(path.join(os.tmpdir(),'diag-git-path-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 assert.equal((await probe(git,{env:{PATH:directory}})).状態,'未検出');
 const executable=await resolveProgram(git);
 if(!executable){t.diagnostic('Git not on PATH; only missing case checked');return;}
 const result=await probe(git);
 assert.equal(result.状態,'OK');assert.equal(result.パス,executable);
 assert.match(result.バージョン,/^\d+\.\d+/);
});

test('Git for Windows version suffix is retained',async()=>{
 const result=await fixture('console.log("git version 2.52.0.windows.1")');
 assert.equal(result.状態,'OK');
 assert.equal(result.バージョン,'2.52.0.windows.1');
});


test('Sumatra PDF は Windows の F文書印刷と同じ優先順で配置のみ確認する', async t => {
 const entry=(await catalog()).find(e=>e.id==='sumatra-pdf');
 assert.equal(entry.category,'Windows文書印刷');
 const home=await mkdtemp(path.join(os.tmpdir(),'diag-sumatra-'));
 t.after(()=>rm(home,{recursive:true,force:true}));
 const managed=path.join(home,'.aidiy','bin','sumatrapdf'), custom=path.join(home,'on path');
 const local=path.join(home,'Local AppData'), install=path.join(local,'Programs','SumatraPDF');
 for(const folder of [managed,custom,install]) await mkdir(folder,{recursive:true});
 const options={platform:'win32',home,env:{PATH:custom,LOCALAPPDATA:local},spawnFn:()=>assert.fail('実行してはいけない')};
 const filename='SumatraPDF.exe';
 const files=[path.join(managed,filename),path.join(custom,filename),path.join(install,filename)];
 assert.equal((await probe(entry,{...options,platform:'linux'})).状態,'未確認');
 assert.equal((await probe(entry,options)).状態,'未検出');
 for(const file of files) await writeFile(file,'test fixture, not executable');
 assert.equal((await probe(entry,options)).パス,files[0]);
 const override=value=>({...options,env:{...options.env,AIDIY_PRINT_SUMATRA:value}});
 assert.equal((await probe(entry,override(files[2]))).パス,files[2]);
 assert.equal((await probe(entry,override('relative.exe'))).状態,'NG');
 assert.equal((await probe(entry,override(path.join(home,'missing.exe')))).状態,'NG');
 assert.equal((await probe(entry,override(install))).状態,'NG');
 await rm(files[0]);
 assert.equal((await probe(entry,options)).パス,files[1]);
 await rm(files[1]);
 const result=await probe(entry,options);
 assert.equal(result.状態,'OK');assert.equal(result.パス,files[2]);assert.equal(result.バージョン,null);
});

test('FFmpeg 3本は専用の ffmpeg フォルダ を優先し、未配置なら PATH を使う',async t=>{
 const home=await mkdtemp(path.join(os.tmpdir(),'diag-ffmpeg-'));
 t.after(()=>rm(home,{recursive:true,force:true}));
 const managed=path.join(home,'.aidiy','bin','ffmpeg'), external=path.join(home,'external');
 for(const folder of [managed,external]) await mkdir(folder,{recursive:true});
 for(const id of ['ffmpeg','ffprobe','ffplay']){
  const entry=(await catalog()).find(item=>item.id===id);
  const options={platform:'win32',home,env:{PATH:external}};
  const filename=id+'.exe';
  await writeFile(path.join(external,filename),'test');
  assert.equal(await resolveProgram(entry,options),path.join(external,filename));
  await writeFile(path.join(managed,filename),'test');
  assert.equal(await resolveProgram(entry,options),path.join(managed,filename));
 }
});
