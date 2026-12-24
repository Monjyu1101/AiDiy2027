// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {modeSize}=require('./ble.js')
const MAX_IMAGE=3500000,MAX_FILE=MAX_IMAGE+50000
const color=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)
const base64=value=>typeof value==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(value)
function validate(value){
  const {version,scene,frame}=value??{}
  if(version!==1||!scene||!frame||!['portrait','landscape'].includes(scene.orientation)||
      typeof scene.text!=='string'||scene.text.length>240||!color(scene.background)||!color(scene.foreground)||
      !Number.isInteger(scene.fontSize)||scene.fontSize<12||scene.fontSize>96||
      typeof scene.imageName!=='string'||scene.imageName.length>255||
      (scene.image!==null&&(typeof scene.image!=='string'||scene.image.length>MAX_IMAGE||!base64(scene.image))))throw Error('表示設定が不正です。')
  if(scene.image){
    const png=Buffer.from(scene.image,'base64')
    const signature=Buffer.from([137,80,78,71,13,10,26,10])
    if(png.length<24||!png.subarray(0,8).equals(signature)||png.toString('ascii',12,16)!=='IHDR'||
        ![png.readUInt32BE(16),png.readUInt32BE(20)].every(n=>n>0&&n<=768))throw Error('背景画像が不正です。')
  }
  const expected=modeSize(frame.mode)
  if(!expected||(frame.mode%2===0)!==(scene.orientation==='landscape')||
      (frame.mode>=3)!==Boolean(scene.image)||typeof frame.bytes!=='string'||
      frame.bytes.length!==Math.ceil(expected.length/3)*4||!base64(frame.bytes)||
      Buffer.from(frame.bytes,'base64').length!==expected.length)throw Error('送信結果が不正です。')
  return {version,scene:{orientation:scene.orientation,text:scene.text,background:scene.background,
    foreground:scene.foreground,fontSize:scene.fontSize,image:scene.image,imageName:scene.imageName},
    frame:{mode:frame.mode,bytes:frame.bytes}}
}
function createStore(home=os.homedir()){
  const directory=path.join(home,'.aidiy','frontend_robo')
  const file=path.join(directory,'esp32dsp-last-sent.json')
  const legacy=path.join(directory,'esp32dev-last-sent.json')
  async function loadFile(source){
    const info=await fs.lstat(source)
    if(!info.isFile()||info.size>MAX_FILE)throw Error('保存済みの表示設定が不正です。')
    return validate(JSON.parse(await fs.readFile(source,'utf8')))
  }
  return {
    async load(){
      try{return await loadFile(file)}
      catch(error){
        if(error.code!=='ENOENT')throw error
        // 旧版の送信結果は読み取り専用。次の手動送信成功時に新名で保存する。
        try{return await loadFile(legacy)}
        catch(oldError){if(oldError.code==='ENOENT')return null;throw oldError}
      }
    },
    async save(value){
      const json=JSON.stringify(validate(value))
      await fs.mkdir(directory,{recursive:true,mode:0o700})
      const temporary=path.join(directory,'.esp32dsp-'+randomUUID()+'.tmp')
      try{
        await fs.writeFile(temporary,json,{flag:'wx',mode:0o600})
        await fs.rename(temporary,file)
      }finally{await fs.rm(temporary,{force:true}).catch(()=>{})}
    },
  }
}
function install({ipcMain,trusted},store=createStore()){
  ipcMain.handle('esp32dsp表示復元',event=>{
    if(!trusted(event))throw Error('許可されていない表示設定の読み込みです。')
    return store.load()
  })
  ipcMain.handle('esp32dsp表示保存',(event,value)=>{
    if(!trusted(event))throw Error('許可されていない表示設定の保存です。')
    return store.save(value)
  })
}
module.exports={createStore,install}
