// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const {spawn}=require('node:child_process')
const path=require('node:path')
const {createInterface}=require('node:readline')
const root=path.resolve(__dirname,'../..')
const python=path.join(root,'.esp32dsp','venv','Scripts','python.exe')
const helper=path.join(root,'usb_transfer.py')

function run(args,progress){
  return new Promise((resolve,reject)=>{
    const child=spawn(python,['-I','-B','-X','utf8',helper,...args],{
      cwd:root,windowsHide:true,stdio:['ignore','pipe','ignore']
    })
    let result
    createInterface({input:child.stdout}).on('line',line=>{
      let data
      try{data=JSON.parse(line)}catch{return}
      if(data.phase)progress?.(data)
      else result=data
    })
    child.once('error',()=>reject(Error('専用Pythonを起動できません。esp32dspのセットアップを実行してください。')))
    child.once('close',code=>{
      if(code===0&&result)resolve(result)
      else reject(Error(result?.error||'USB処理が中断されました。'))
    })
  })
}

function install({win,ipcMain,send,trusted},dialog,execute=run){
  let busy=false
  // Windows の WM_DEVICECHANGE。機器の増減だけを知らせ、ポートの一覧は改めて取得する。
  win.hookWindowMessage?.(0x0219,()=>{if(!busy&&!win.isDestroyed())send('esp32dspUSB変更')})
  const available=e=>trusted(e)&&!busy&&!win.isDestroyed()
  ipcMain.handle('esp32dspUSB一覧',async e=>{
    if(!available(e))return null
    try{return await execute(['list'])}catch(error){return {error:error.message}}
  })
  ipcMain.handle('esp32dspUSB転送',async(e,port)=>{
    if(!available(e)||typeof port!=='string'||!/^COM[1-9]\d{0,3}$/.test(port))return null
    busy=true
    try{
      const current=await execute(['list'])
      if(!current.ports?.includes(port))return {error:'指定したポートがありません。USBを再確認してください。'}
      if(!trusted(e)||win.isDestroyed())return null
      const choice=await dialog.showMessageBox(win,{
        type:'warning',title:'プログラム転送',noLink:true,defaultId:0,cancelId:0,
        message:port+' の ideaspark ESP32 2.8インチに転送しますか？',
        detail:'現在のプログラムをAiDiy版に更新します。バックアップは作成しません。\n転送・照合が完了するまでUSBを抜かないでください。',
        buttons:['キャンセル','転送する']
      })
      if(choice.response!==1||!trusted(e)||win.isDestroyed())return {cancelled:true}
      // ダイアログを開いたまま抜き差しされた場合も、元の選択を別COMに振り替えない。
      const selected=await execute(['list'])
      if(!trusted(e)||win.isDestroyed())return {cancelled:true}
      if(!selected.ports?.includes(port))return {error:'選択したUSBが外れました。接続を再確認してください。'}
      return await execute(['install','--port',port,'--confirm-write'],step=>{
        if(!win.isDestroyed()){
          if(step.phase==='write'&&step.size>0){
            const {phase,received=0,size,current,total}=step
            win.setProgressBar(received/size)
            send('esp32dspUSB進捗',phase,received,size,current,total)
          }else{
            win.setProgressBar(2)
            send('esp32dspUSB進捗',step.phase)
          }
        }
      })
    }catch(error){
      return {error:error.message}
    }finally{
      busy=false
      if(!win.isDestroyed())win.setProgressBar(-1)
    }
  })
  return {beforeClose:()=>!busy}
}
module.exports={install}
