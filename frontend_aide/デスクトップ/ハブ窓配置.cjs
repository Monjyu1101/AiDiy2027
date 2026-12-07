// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
const fs=require('node:fs');
const {join}=require('node:path');
const {randomUUID}=require('node:crypto');
const {programDataDirectory,preparePrivateDirectory}=require('../host/scripts/project-storage.cjs');
const {bounds,onScreen}=require('./配置保存.cjs');
const filename=project=>join(programDataDirectory(project,'aidiy_aide'),'hub-window.json');
function restore(project,fallback,screen){
 try{
  const file=filename(project),info=fs.lstatSync(file);
  if(!info.isFile()||info.isSymbolicLink()||info.size>4096)return fallback;
  const value=JSON.parse(fs.readFileSync(file,'utf8'));
  if(value.version!==1)return fallback;
  const target=bounds(value.bounds);
  if(target.width<400||target.height<220)return fallback;
  return onScreen(target,screen.getAllDisplays().map(d=>d.workArea))?target:fallback;
 }catch{return fallback;}
}
// LDでは前回の単独位置を飛ばし、標準位置から共通の移動モーションで復元する。
function initialBounds(project,fallback,screen,{displayId,layoutLoad}={}){
 return layoutLoad||displayId!==undefined?fallback:restore(project,fallback,screen);
}
function save(project,value){
 const target=bounds(value),file=filename(project);
 const folder=preparePrivateDirectory(programDataDirectory(project,'aidiy_aide'));
 const temporary=join(folder,`hub-window-${randomUUID()}.tmp`);
 try{
  fs.writeFileSync(temporary,JSON.stringify({version:1,bounds:target})+'\n',{encoding:'utf8',mode:0o600,flag:'wx'});
  fs.renameSync(temporary,file);
 }finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary);}
}
function track(record,project,capture){
 const win=record.window;let timer;
 const persist=()=>{
  clearTimeout(timer);
  if(win.isDestroyed()||record.layoutBusy||record.owner?.layoutBusy)return;
  try{
   const folded=capture();
   save(project,folded?.bounds||(win.isMaximized()?win.getNormalBounds():win.getBounds()));
  }catch(error){console.warn('HUBの表示位置を保存できません:',error.message);}
 };
 const schedule=()=>{clearTimeout(timer);timer=setTimeout(persist,350);timer.unref?.();};
 win.on('move',schedule);win.on('resize',schedule);win.on('close',persist);
 win.once('closed',()=>{clearTimeout(timer);win.removeListener('move',schedule);win.removeListener('resize',schedule);win.removeListener('close',persist);});
 return persist;
}
module.exports={restore,initialBounds,save,track};
