// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const api=window.リモコン, protocol=ESP32DEV_PROTOCOL
const $=id=>document.getElementById(id)
const chooseDevice=setupRoboPicker(document,api)
const canvas=$('preview'),ctx=canvas.getContext('2d')
const source=document.createElement('canvas'),draw=source.getContext('2d',{willReadFrequently:true})
let kind='text',bitmap=null,imageRun=0,device,writer,status,connecting=false,sending, pairingId
const report=text=>{$('detail').textContent=text}
function withDeadline(promise,ms,message){
  let timer
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms)})]).finally(()=>clearTimeout(timer))
}
function labels(){
  $('status').textContent=sending?'送信中':writer?'接続中':connecting?'接続処理中':'未接続'
  $('connect').textContent=writer?'接続を切る':'Bluetooth で接続'
  $('connect').disabled=connecting
  $('send').disabled=!writer||!!sending||!(kind==='text'?$('message').value.trim():bitmap)
}
function update(){
  const {width,height}=protocol.MODES[kind]
  if(source.width!==width||source.height!==height){source.width=width;source.height=height}
  draw.fillStyle='#000';draw.fillRect(0,0,width,height)
  if(kind==='image'&&bitmap){
    const scale=Math.min(width/bitmap.width,height/bitmap.height)
    const w=Math.round(bitmap.width*scale),h=Math.round(bitmap.height*scale)
    draw.drawImage(bitmap,Math.floor((width-w)/2),Math.floor((height-h)/2),w,h)
  }
  if(kind==='text'){
    draw.fillStyle='#fff';draw.font='bold 25px sans-serif';draw.textAlign='center';draw.textBaseline='middle'
    const result=[]
    for(const paragraph of $('message').value.split('\n')){
      let line=''
      for(const letter of paragraph){
        if(line&&draw.measureText(line+letter).width>216){result.push(line);line=''}
        line+=letter
      }
      result.push(line)
    }
    const lines=result.length>9?[...result.slice(0,8),'…']:result
    lines.forEach((line,n)=>draw.fillText(line,width/2,height/2+(n-(lines.length-1)/2)*31))
  }
  ctx.imageSmoothingEnabled=false;ctx.drawImage(source,0,0,canvas.width,canvas.height)
  labels()
}
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>{
  kind=button.dataset.mode
  for(const item of document.querySelectorAll('[data-mode]'))item.setAttribute('aria-pressed',String(item===button))
  $('textPane').hidden=kind!=='text';$('imagePane').hidden=kind!=='image';update()
}
$('message').oninput=update
$('image').onchange=async()=>{
  const run=++imageRun,file=$('image').files[0]
  bitmap?.close();bitmap=null;update()
  if(!file)return
  if(file.size>10*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type)){report('10MB以下のPNG・JPEG・WebPを選んでください。');return}
  try{
    const decoded=await createImageBitmap(file)
    if(run!==imageRun){decoded.close();return}
    bitmap=decoded;update();report('プレビューを用意しました。')
  }catch{if(run===imageRun)report('画像を開けませんでした。')}
}
function disconnect(message='Bluetooth 接続を切りました。'){
  sending?.abort()
  const current=device;device=null;writer=status=null
  current?.gatt?.disconnect()
  labels();report(message)
}
$('connect').onclick=async()=>{
  if(writer){disconnect();return}
  if(connecting)return
  if(!navigator.bluetooth){report('このPCで Bluetooth LE が利用できません。');return}
  connecting=true;labels()
  try{
    const selected=await chooseDevice(navigator.bluetooth,{filters:[{services:[protocol.SERVICE]}]})
    device=selected
    selected.addEventListener('gattserverdisconnected',()=>{if(device===selected)disconnect('Bluetooth 接続が切れました。')},{once:true})
    const {w,s}=await withDeadline((async()=>{
      const server=await selected.gatt.connect()
      if(device!==selected){server.disconnect();throw Error('接続を取り消しました。')}
      const service=await server.getPrimaryService(protocol.SERVICE)
      const w=await service.getCharacteristic(protocol.WRITE),s=await service.getCharacteristic(protocol.STATUS)
      const version=await s.readValue()
      if(device!==selected||!server.connected||version.byteLength!==4||version.getUint8(0)!==1)throw Error('本体と接続できないか、ファームウェアが一致しません。')
      return {w,s}
    })(),45000,'接続の確認が時間切れになりました。')
    writer=w;status=s;report('接続しました。画像またはメッセージを送れます。')
  }catch(error){disconnect(error.name==='NotFoundError'?'機器選択をキャンセルしました。':'接続できません。ESP32の起動とペアリングを確認してください。')}
  finally{connecting=false;labels()}
}
$('send').onclick=async()=>{
  if(!writer||sending)return
  const mode=kind,bytes=protocol.encode(mode,draw.getImageData(0,0,source.width,source.height).data),transaction=new AbortController()
  sending=transaction;labels();$('progress').hidden=false;$('progress').value=0
  report('転送を開始しました。')
  const deadline='送信が時間切れになりました。'
  try{
    await withDeadline(protocol.send({writer,status,kind:mode,bytes,signal:transaction.signal,progress:(n,total)=>{$('progress').value=n/total}}),180000,deadline)
    report('ESP32に表示しました。')
  }catch(error){
    if(error.message===deadline)disconnect(deadline)
    else if(!transaction.signal.aborted)report('送信できませんでした。'+error.message)
  }finally{sending=null;$('progress').hidden=true;labels()}
}
function pairAnswer(pin){
  if(pairingId==null)return
  const id=pairingId;pairingId=null;$('pinCode').value='';$('pair').close();api.ペアリング応答(id,pin)
}
api.ペアリング開始(id=>{pairingId=id;$('pinCode').value='';if(!$('pair').open)$('pair').showModal();$('pinCode').focus()})
api.ペアリング終了(id=>{if(id===pairingId){pairingId=null;$('pinCode').value='';$('pair').close()}})
$('pairForm').onsubmit=event=>{event.preventDefault();pairAnswer($('pinCode').value)}
$('cancelPin').onclick=()=>pairAnswer(null)
$('pair').addEventListener('cancel',event=>{event.preventDefault();pairAnswer(null)})
api.終了前(()=>{pairAnswer(null);disconnect()})
for(const button of document.querySelectorAll('[data-window]'))button.onclick=()=>api.窓(button.dataset.window)
update()
