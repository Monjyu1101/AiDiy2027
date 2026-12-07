// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mkdtempSync,rmSync,readFileSync,readdirSync}=require('node:fs');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {単独起動}=require('../out/aidiy_code/server.cjs');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn){for(let i=0;i<200;i++){if(fn())return;await sleep(20);}throw Error('状態待ちtimeout');}
test('エージェントハブの実行は専用会話・相関IDで終了を確認し札を履歴へ残さない',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'aidiy-hub-code-'));
 const core=require('./fake-core.cjs').core();core.install(t);core.hold=true;
 const app=await 単独起動(dir,'http://127.0.0.1:18091',{},join(dir,'model.json'),undefined,join(dir,'history'),()=>({Authorization:'Bearer fixture'}),url=>new global.WebSocket(url));
 const reader=(await fetch(app.url+'events')).body.getReader();const packets=[];
 const pump=(async()=>{let buffer='';const decoder=new TextDecoder();for(;;){const {value,done}=await reader.read();if(done)return;buffer+=decoder.decode(value);let end;while((end=buffer.indexOf('\n\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+2);if(line.startsWith('data: '))packets.push(JSON.parse(line.slice(6)));}}})();
 try{
  await until(()=>app.hub.state().準備済);const old=app.hub.state().会話ID;
  const run=app.hub.run({実行ID:'attempt-1',本文:'依頼本文',宛先:'2',範囲:[{path:'src',mode:'write'}],札:'SECRET-TICKET'});
  await until(()=>core.sockets.some(s=>s.sent.some(p=>p.navigationRequestId==='attempt-1')));
  assert.notEqual(app.hub.state().会話ID,old);
  const prompt=core.sockets.flatMap(s=>s.sent).find(p=>p.navigationRequestId==='attempt-1').メッセージ内容;
  assert.match(prompt,/札: SECRET-TICKET/);
  assert.match(prompt,/hub_membersを必ず呼び、現在の接続・空き状況を確認/);
  assert.match(prompt,/再開時はhub_statusで結果を確認/);
  const input=core.sockets.findLast(s=>s.sent.some(p=>p.navigationRequestId==='attempt-1'));
  const output=core.sockets.findLast(s=>s.channel==='1'&&s.session===input.session);
  output.emit({メッセージ識別:'output_stream',メッセージ内容:'\x02',navigationRequestId:'attempt-1'});
  output.emit({メッセージ識別:'output_text',メッセージ内容:'結果 SECRET-TICKET'});
  let completed=false;void run.then(()=>completed=true);await sleep(20);assert.equal(completed,false);
  output.emit({メッセージ識別:'output_end',実行中:false,navigationRequestId:'attempt-1',navigationStatus:'succeeded'});
  const result=await run;assert.equal(result.成功,true);assert.equal(result.終了確認,true);assert.ok(!result.結果.includes('SECRET-TICKET'));
  assert.equal(app.hub.deliver('delivery','届いた結果','wrong-conversation'),false);
  assert.equal(app.hub.deliver('delivery','届いた結果',app.hub.state().会話ID),true);
  await sleep(50);assert.ok(!JSON.stringify(packets).includes('SECRET-TICKET'));
 }finally{await reader.cancel();await pump;await app.close();}
 try{for(const name of readdirSync(join(dir,'history')))assert.ok(!readFileSync(join(dir,'history',name),'utf8').includes('SECRET-TICKET'));}
 finally{rmSync(dir,{recursive:true,force:true});}
});

test('エージェントハブは途中出力とエラー理由を残し、Markdown画像を失敗扱いしない',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'aidiy-hub-errors-'));
 const core=require('./fake-core.cjs').core();core.install(t);core.hold=true;
 const app=await 単独起動(dir,'http://127.0.0.1:18091',{},join(dir,'model.json'),undefined,join(dir,'history'),()=>({Authorization:'Bearer fixture'}),url=>new global.WebSocket(url));
 const reader=(await fetch(app.url+'events')).body.getReader();const pump=(async()=>{while(!(await reader.read()).done){}})();
 async function begin(id){
  await until(()=>app.hub.state().準備済);
  const result=app.hub.run({実行ID:id,本文:'読み取り調査',宛先:'2',範囲:[],札:'PRIVATE-TICKET'});
  await until(()=>core.sockets.some(s=>s.sent.some(p=>p.navigationRequestId===id)));
  const input=core.sockets.findLast(s=>s.sent.some(p=>p.navigationRequestId===id));
  const output=core.sockets.findLast(s=>s.channel==='1'&&s.session===input.session);
  output.emit({メッセージ識別:'output_stream',メッセージ内容:'\x02',navigationRequestId:id});
  return{result,output};
 }
 try{
  const failed=await begin('partial-error');
  failed.output.emit({メッセージ識別:'output_text',メッセージ内容:'調査途中の結果'});
  failed.output.emit({メッセージ識別:'error',メッセージ内容:'接続先のエラー PRIVATE-TICKET'});
  failed.output.emit({メッセージ識別:'output_end',実行中:false,navigationRequestId:'partial-error',navigationStatus:'failed'});
  const failure=await failed.result;assert.equal(failure.成功,false);assert.equal(failure.終了確認,true);
  assert.match(failure.結果,/調査途中の結果/);assert.match(failure.結果,/接続先のエラー/);assert.ok(!failure.結果.includes('PRIVATE-TICKET'));
  const image=await begin('markdown-image');
  image.output.emit({メッセージ識別:'output_text',メッセージ内容:'![図](diagram.png)'});
  image.output.emit({メッセージ識別:'output_end',実行中:false,navigationRequestId:'markdown-image',navigationStatus:'succeeded'});
  assert.equal((await image.result).成功,true);
  const disconnected=await begin('lost-connection');disconnected.output.close();
  const unknown=await disconnected.result;assert.equal(unknown.終了確認,false);assert.notEqual(unknown.開始前,true);
 }finally{await reader.cancel();await pump;await app.close();rmSync(dir,{recursive:true,force:true});}
});

test('開始前の未接続は送信せず再試行可能と報告する',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'aidiy-hub-before-'));
 const core=require('./fake-core.cjs').core();core.install(t);
 const app=await 単独起動(dir,'http://127.0.0.1:18091',{},join(dir,'model.json'),undefined,join(dir,'history'),()=>({Authorization:'Bearer fixture'}),url=>new global.WebSocket(url));
 try{
  const result=await app.hub.run({実行ID:'not-sent',本文:'調査',札:'secret'});
  assert.equal(result.開始前,true);assert.equal(result.再試行,true);assert.equal(result.終了確認,true);
  assert.equal(core.sockets.some(s=>s.sent.some(p=>p.メッセージ識別==='input_text')),false);
 }finally{await app.close();rmSync(dir,{recursive:true,force:true});}
});

test('通常入力を起点とするHUBは同じ会話で親を再開し、入力を二重表示しない',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'aidiy-hub-root-'));
 const core=require('./fake-core.cjs').core();core.install(t);core.hold=true;
 const app=await 単独起動(dir,'http://127.0.0.1:18091',{},join(dir,'model.json'),undefined,join(dir,'history'),()=>({Authorization:'Bearer fixture'}),url=>new global.WebSocket(url));
 const reader=(await fetch(app.url+'events')).body.getReader(),packets=[];
 const pump=(async()=>{let buffer='';const decoder=new TextDecoder();for(;;){const {value,done}=await reader.read();if(done)return;buffer+=decoder.decode(value,{stream:true});let end;while((end=buffer.indexOf('\n\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+2);if(line.startsWith('data: '))packets.push(JSON.parse(line.slice(6)));}}})();
 try{
  await until(()=>app.hub.state().準備済);
  const id=app.hub.state().会話ID,task={起点入力:true,元会話:id,本文:'おはようと送って',宛先:'1',範囲:[]};
  const stale=await app.hub.run({...task,元会話:'old',実行ID:'stale',札:'NO-TICKET'});
  assert.equal(stale.開始前,true);assert.equal(stale.再試行,false);
  async function turn(execution,extra){
   const run=app.hub.run({...task,...extra,実行ID:execution,札:'ROOT-'+execution});
   await until(()=>core.sockets.some(s=>s.sent.some(p=>p.navigationRequestId===execution)));
   const source=core.sockets.findLast(s=>s.sent.some(p=>p.navigationRequestId===execution));
   const out=core.sockets.findLast(s=>s.channel==='1'&&s.session===source.session);
   out.emit({メッセージ識別:'output_stream',メッセージ内容:'\x02',navigationRequestId:execution});
   out.emit({メッセージ識別:'output_text',メッセージ内容:'結果'});
   out.emit({メッセージ識別:'output_end',実行中:false,navigationRequestId:execution,navigationStatus:'succeeded'});
   assert.equal((await run).成功,true);
   assert.equal(app.hub.state().会話ID,id);
   return source.session;
  }
  assert.equal(await turn('first',{}),await turn('resume',{再開本文:'子の返事をまとめて'}));
  await until(()=>packets.filter(p=>p.メッセージ識別==='output_text').length===2);
  assert.deepEqual(packets.filter(p=>p.メッセージ識別==='input_text').map(p=>p.メッセージ内容),['おはようと送って']);
  assert.doesNotMatch(JSON.stringify(packets),/ROOT-resume|ROOT-first/);
 }finally{await reader.cancel();await pump;await app.close();rmSync(dir,{recursive:true,force:true});}
});
