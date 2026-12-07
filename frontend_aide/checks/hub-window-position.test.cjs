// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),{join}=require('node:path'),{tmpdir}=require('node:os'),{EventEmitter}=require('node:events');
const {restore,initialBounds,save,track}=require('../デスクトップ/ハブ窓配置.cjs');
const {windowBounds}=require('../デスクトップ/window-layout.cjs');
const area={x:0,y:0,width:1920,height:1080},screen={getAllDisplays:()=>[{workArea:area}]};
test('初回中央・移動先保存・プロジェクト分離・画面消失と壊れた保存データ',()=>{
 const project=fs.mkdtempSync(join(tmpdir(),'aidiy-hub-position-')),fallback=windowBounds('hub',area);
 try{
  assert.equal(fallback.width,600);assert.equal(fallback.height,600);
  assert.equal(fallback.x,(area.width-fallback.width)/2);assert.equal(fallback.y,(area.height-fallback.height)/2);
  assert.deepEqual(restore(project,fallback,screen),fallback);
  const moved={x:150,y:230,width:850,height:500};save(project,moved);assert.deepEqual(restore(project,fallback,screen),moved);
  assert.deepEqual(initialBounds(project,fallback,screen),moved,'通常起動のみ前回位置');
  assert.deepEqual(initialBounds(project,fallback,screen,{layoutLoad:true}),fallback,'LDでは保存位置を飛ばす');
  assert.deepEqual(initialBounds(project,fallback,screen,{displayId:0}),fallback,'画面指定の起動は指定位置');
  assert.deepEqual(restore(join(project,'other'),fallback,screen),fallback);
  save(project,{...moved,x:-2000});assert.deepEqual(restore(project,fallback,screen),fallback);
  fs.writeFileSync(join(project,'_AIDIY/aidiy_aide/hub-window.json'),'{broken','utf8');assert.deepEqual(restore(project,fallback,screen),fallback);
 }finally{fs.rmSync(project,{recursive:true,force:true});}
});
test('折りたたんで移動・終了しても通常寸法を保存し、終了後のタイマーを解放する',()=>{
 const project=fs.mkdtempSync(join(tmpdir(),'aidiy-hub-fold-')),win=new EventEmitter();
 Object.assign(win,{isDestroyed:()=>false,isMaximized:()=>false,getBounds:()=>({x:100,y:120,width:850,height:31})});
 try{
  track({window:win},project,()=>({bounds:{x:100,y:120,width:850,height:500},collapsed:true}));
  win.emit('move');win.emit('close');win.emit('closed');
  assert.deepEqual(restore(project,{},screen),{x:100,y:120,width:850,height:500});assert.equal(win.listenerCount('move'),0);
 }finally{fs.rmSync(project,{recursive:true,force:true});}
});
