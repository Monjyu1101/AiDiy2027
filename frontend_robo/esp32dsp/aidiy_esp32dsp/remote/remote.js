// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const api=window.リモコン, protocol=esp32dsp_protocol
const $=id=>document.getElementById(id)
const chooseDevice=setupRoboPicker(document,api)
const source=document.createElement('canvas'),mask=source.getContext('2d',{willReadFrequently:true})
const imageSource=document.createElement('canvas'),photoCtx=imageSource.getContext('2d',{willReadFrequently:true})
let bitmap=null,imageData=null,filename='',imageRun=0,imageLoading=false,imagePending,draft,device,writer,status,connecting=false,sending,restoring=true
let deviceLogs,readingLog=false
const logPanel=setupRoboLogPanel({
  get:$,
  canRead:()=>!!writer && !!deviceLogs && !sending && !connecting && !usbBusy && !readingLog,
  request:async()=>{
    const session=deviceLogs
    readingLog=true;labels()
    const limit='ログの読取りが時間切れになりました。'
    try {return await withDeadline(session.getLogs(),12000,limit)}
    catch(error) {
      if(error.message===limit && deviceLogs===session)disconnect(limit)
      throw error
    } finally {
      if(deviceLogs===session){readingLog=false;labels()}
    }
  },
  cancel:()=>deviceLogs?.cancelLogs(),
  save:rows=>api.ログ保存(rows),
  busy:()=>labels(),
  description:()=>'Bluetooth　起動と直近の履歴'
})
let fonts,shownFrame=null,updateRequired=false
const updateHint='本体の更新が必要です。USBでつないで「プログラム転送」を押してください。'
const report=text=>{$('detail').textContent=text}
let usbBusy=false,usbChecking=false,usbReady=false,usbTimer
const graphemes=new Intl.Segmenter('ja',{granularity:'grapheme'})
function withDeadline(promise,ms,message){
  let timer
  return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(message)),ms)})]).finally(()=>clearTimeout(timer))
}
function labels(){
  $('status').textContent=sending?'送信中':writer?'接続中':connecting?'接続処理中':'未接続'
  $('status').hidden=!sending&&!writer&&!connecting
  $('connect').textContent=writer?'接続を切る':'Bluetooth で接続'
  $('connect').disabled=usbBusy||connecting||restoring||(!writer&&(!fonts||!!sending))
  $('transfer').disabled=!usbReady||usbBusy||usbChecking||connecting||!!writer||!!sending
  $('usb-refresh').disabled=$('usb-port').disabled=usbBusy||usbChecking
  $('transfer').title=writer?'先にBluetooth接続を切ってください。':'USBでAiDiy版を本体に転送します。'
  $('send').disabled=!writer||!!sending||!draft||imageLoading||readingLog
  $('log-open').disabled=!writer||!!sending||connecting||usbBusy||readingLog
  $('clear-image').disabled=!bitmap&&!imageLoading
  $('background').disabled=!!bitmap
  $('image-name').textContent=imageLoading?'読込中…':filename||'画像なし'
  $('image-name').title=filename
}
function rgb(value){return [1,3,5].map(i=>parseInt(value.slice(i,i+2),16))}
function describe(frame){return (frame.width>frame.height?'横':'縦')+' · '+frame.width+' × '+frame.height}
function display(canvas,frame){
  canvas.width=frame.width;canvas.height=frame.height
  const context=canvas.getContext('2d')
  context.putImageData(new ImageData(protocol.pixels(frame),frame.width,frame.height),0,0)
}
function wrap(text,width){
  const lines=[]
  for(const paragraph of text.split('\n')){
    let line=''
    for(const item of graphemes.segment(paragraph)){
      const grapheme=item.segment
      if(line&&mask.measureText(line+grapheme).width>width){lines.push(line);line=''}
      line+=grapheme
    }
    lines.push(line)
  }
  return lines
}
function textLayer(text,width,height,fontSize,face){
  source.width=width;source.height=height
  mask.fillStyle='#fff';mask.font=fontSize+'px "AiDiyFace'+face+'", sans-serif'
  mask.textAlign='center';mask.textBaseline='alphabetic'
  const lines=wrap(text,width-24), lineHeight=Math.ceil(fontSize*1.24)
  const metrics=mask.measureText('あAg'), ascent=metrics.fontBoundingBoxAscent||fontSize*.8,descent=metrics.fontBoundingBoxDescent||fontSize*.2
  const count=Math.max(1,Math.floor((height-24-ascent-descent)/lineHeight)+1)
  const truncated=lines.length>count, visible=lines.slice(0,count)
  if(truncated){
    const last=[...graphemes.segment(visible.at(-1))].map(item=>item.segment)
    while(last.length&&mask.measureText(last.join('')+'…').width>width-24)last.pop()
    visible[visible.length-1]=last.join('')+'…'
  }
  const baseline=(height-(visible.length-1)*lineHeight+ascent-descent)/2
  visible.forEach((line,i)=>mask.fillText(line,width/2,baseline+i*lineHeight,width-24))
  $('fit-note').textContent=truncated?'画面に収まらない末尾は「…」で表示します。':''
  return mask.getImageData(0,0,width,height).data
}
function update(){
  if(!fonts){draft=null;labels();return}
  const orientation=document.querySelector('[name="orientation"]:checked').value
  const landscape=orientation==='landscape'
  const width=landscape?320:240,height=landscape?240:320
  const background=rgb($('background').value),foreground=rgb($('foreground').value)
  const fontSize=Math.min(96,Math.max(12,Math.round($('font-size').valueAsNumber||28)))
  let photo
  if(bitmap){
    const w=width/2,h=height/2
    imageSource.width=w;imageSource.height=h
    photoCtx.fillStyle='#000';photoCtx.fillRect(0,0,w,h)
    const scale=Math.max(w/bitmap.width,h/bitmap.height),dw=bitmap.width*scale,dh=bitmap.height*scale
    photoCtx.drawImage(bitmap,(w-dw)/2,(h-dh)/2,dw,dh)
    photo=photoCtx.getImageData(0,0,w,h).data
  }
  const text=$('message').value,face=Number($('typeface').value)||0
  $('text-count').textContent=text.length+' / 240'
  const layout=!photo&&fonts&&esp32dsp_text.layout(fonts,{text,face,fontSize,width,height})
  if(layout)$('fit-note').textContent=layout.truncated?'画面に収まらない末尾は「…」で表示します。':''
  const frame=protocol.compose({landscape,background,foreground,mask:layout?layout.mask:textLayer(text,width,height,fontSize,face),photo})
  const transfer=layout?esp32dsp_text.command(frame,layout):frame
  $('payload').textContent=(layout?'高速文字':photo?'背景画像':'文字画像')+' · '+transfer.bytes.length.toLocaleString('ja-JP')+' B'
  $('payload').dataset.fast=String(!!layout)
  $('payload').title=layout?'本体の書体で描画します。':photo?'画像と文字を送信します。':'本体の書体にない文字などをPCで描画します。'
  draft={...frame,transfer,
    scene:{orientation,text,fontSize,face,background:$('background').value,foreground:$('foreground').value,
      image:imageData,imageName:filename}}
  display($('preview'),draft);$('draft-size').textContent=describe(draft);labels()
}
for(const field of document.querySelectorAll('#message,#background,#foreground,#font-size,#typeface,[name="orientation"]')){
  field.addEventListener('input',update)
}
$('font-size').addEventListener('change',()=>{
  $('font-size').value=String(Math.min(96,Math.max(12,Math.round($('font-size').valueAsNumber||28))))
  update()
})
$('clear-image').onclick=()=>{
  imageRun++;imageLoading=false;bitmap?.close();bitmap=null;imageData=null;filename='';$('image').value='';update()
  report('背景画像を解除しました。')
}
function decode(value){return Uint8Array.from(atob(value),c=>c.charCodeAt(0))}
function encode(bytes){return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))}
async function editableImage(file){
  const decoded=await createImageBitmap(file)
  try{
    const canvas=document.createElement('canvas')
    const scale=Math.min(1,768/Math.max(decoded.width,decoded.height))
    canvas.width=Math.max(1,Math.round(decoded.width*scale))
    canvas.height=Math.max(1,Math.round(decoded.height*scale))
    canvas.getContext('2d').drawImage(decoded,0,0,canvas.width,canvas.height)
    const image=canvas.toDataURL('image/png').split(',')[1]
    if(!image||image.length>3500000)throw Error('背景画像を保存できません。')
    return {image,bitmap:await createImageBitmap(canvas)}
  }finally{decoded.close()}
}
$('image').onchange=()=>{
  const file=$('image').files[0]
  $('image').value=''
  if(!file)return
  const run=++imageRun
  if(file.size>10*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type)){imageLoading=false;labels();report('10MB以下のPNG・JPEG・WebPを選んでください。');return}
  imageLoading=true;labels()
  imagePending=(async()=>{
    try{
      const loaded=await editableImage(file)
      if(run!==imageRun){loaded.bitmap.close();return}
      bitmap?.close();bitmap=loaded.bitmap;imageData=loaded.image;filename=file.name.slice(0,255)
      report('背景画像を選択しました。')
    }catch{if(run===imageRun)report('画像を開けませんでした。')}
    finally{if(run===imageRun){imageLoading=false;update()}}
  })()
}
function showSent(frame){
  shownFrame=frame
  if(frame)display($('sent'),frame)
  $('sent').hidden=!frame;$('product-view').hidden=!!frame
  $('sent-size').textContent=frame?describe(frame):writer?'未表示':'未接続'
}
// PC側の右枠は書き込み応答を受けた範囲の仮表示。途中で失敗したら確定済みの表示に戻す。
function transferPreview(frame){
  let data,drawn=0
  return {
    update(n,total,rows){
      $('progress').value=n/total
      if(!rows||rows<=drawn)return
      const canvas=$('sent'),ctx=canvas.getContext('2d')
      if(!drawn){
        data=new ImageData(protocol.pixels(frame),frame.width,frame.height)
        if(shownFrame?.width!==frame.width){
          canvas.width=frame.width;canvas.height=frame.height
          ctx.fillStyle='#000';ctx.fillRect(0,0,frame.width,frame.height)
        }
        canvas.hidden=false;$('product-view').hidden=true
      }
      ctx.putImageData(data,0,0,0,drawn,frame.width,rows-drawn)
      drawn=rows
      $('sent-size').textContent='転送中 · '+Math.floor(100*rows/frame.height)+'%'
    },
    restore(){if(drawn)showSent(shownFrame)}
  }
}
async function restore(){
  try{
    const data=await api.内蔵フォント()
    const faces=await Promise.all(data.sources.map((source,i)=>new FontFace('AiDiyFace'+i,source).load()))
    for(const face of faces)document.fonts.add(face)
    fonts=esp32dsp_text.load(data.bitmap)
  }catch{
    restoring=false
    report('同梱フォントを確認できません。frontend_robo/fonts を確認してください。')
    labels()
    return
  }
  try{
    const saved=await api.表示復元()
    if(!saved)return
    const {scene}=saved
    if(scene.image)bitmap=await createImageBitmap(new Blob([decode(scene.image)],{type:'image/png'}))
    imageData=scene.image;filename=scene.imageName
    // 前回の送信方向は記録に残し、起動時は横表示の初期値で内容を配置し直す。
    $('message').value=scene.text
    $('typeface').value=String(scene.face??0)
    $('font-size').value=String(scene.fontSize)
    $('background').value=scene.background
    $('foreground').value=scene.foreground
  }catch{report('保存済みの表示設定を復元できませんでした。初期値を使用します。')}
  finally{
    restoring=false;$('editor-controls').inert=false
    update()
  }
}
function disconnect(message='Bluetooth 接続を切りました。'){
  sending?.abort()
  logPanel.disconnect();deviceLogs?.cancelLogs();deviceLogs=null;readingLog=false
  const current=device;device=null;writer=status=null
  showSent(null)
  current?.gatt?.disconnect()
  labels();report(message)
}
$('connect').onclick=async()=>{
  if(writer){disconnect();return}
  if(usbBusy||connecting||restoring||sending||!fonts)return
  if(!navigator.bluetooth){report('このPCで Bluetooth LE が利用できません。');return}
  connecting=true;updateRequired=false;labels()
  try{
    const selected=await chooseDevice(navigator.bluetooth,{filters:[{services:[protocol.SERVICE]}]})
    device=selected
    selected.addEventListener('gattserverdisconnected',()=>{if(device===selected)disconnect('Bluetooth 接続が切れました。')},{once:true})
    const {w,s,logs}=await withDeadline((async()=>{
      const server=await selected.gatt.connect()
      if(device!==selected){server.disconnect();throw Error('接続を取り消しました。')}
      const service=await server.getPrimaryService(protocol.SERVICE)
      const w=await service.getCharacteristic(protocol.WRITE),s=await service.getCharacteristic(protocol.STATUS)
      const version=await s.readValue()
      if(device!==selected||!server.connected)throw Error('本体との接続が切れました。')
      if(version.byteLength!==4||version.getUint8(0)!==protocol.VERSION){updateRequired=true;throw Error(updateHint)}
      const logs=await protocol.logSession(service,()=>device===selected && server.connected && !sending)
      return {w,s,logs}
    })(),45000,'接続の確認が時間切れになりました。')
    while(imageLoading)await imagePending
    if(device!==selected||!selected.gatt.connected)throw Error('本体との接続が切れました。')
    writer=w;status=s;deviceLogs=logs;connecting=false;$('sent-size').textContent='表示確認中'
    await sendDisplay(false)
  }catch(error){disconnect(updateRequired?updateHint:error.name==='NotFoundError'?'機器選択をキャンセルしました。':'接続できません。'+(error.message||'ESP32の起動とペアリングを確認してください。'))}
  finally{api.接続確認終了?.();connecting=false;labels()}
}
$('send').onclick=()=>sendDisplay(true)
async function sendDisplay(remember){
  if(!writer||sending||imageLoading||!draft||readingLog)return
  const sent=draft,transaction=new AbortController()
  const preview=transferPreview(sent)
  sending=transaction;labels();$('progress').hidden=false;$('progress').value=0
  report('転送を開始しました。')
  const deadline='送信が時間切れになりました。'
  try{
    await withDeadline(protocol.send({writer,status,mode:sent.transfer.mode,bytes:sent.transfer.bytes,signal:transaction.signal,progress:preview.update}),180000,deadline)
    showSent(sent)
    if(remember){
      try{
        await api.表示保存({version:1,scene:sent.scene,frame:{mode:sent.mode,bytes:encode(sent.bytes)}})
      }catch{report('ESP32に表示しましたが、次回用の設定を保存できませんでした。');return}
    }
    if(writer)report('ESP32に表示しました。')
  }catch(error){
    if(error.message===deadline)disconnect(deadline)
    else if(!transaction.signal.aborted){preview.restore();report('送信できませんでした。'+error.message)}
  }finally{sending=null;$('progress').hidden=true;labels()}
}
api.本体更新案内?.(()=>{updateRequired=true;report(updateHint)})
api.終了前(()=>disconnect())
for(const button of document.querySelectorAll('[data-window]'))button.onclick=()=>api.窓(button.dataset.window)
function usbState(state,label,note){
  $('usb-status').textContent=label
  $('usb-status').dataset.state=state
  $('usb-note').textContent=note
  $('usb-note').title=note
  $('usb-progress').hidden=true
}
async function checkUsb(){
  if(usbBusy||usbChecking)return
  usbChecking=true;labels()
  const select=$('usb-port'),previous=select.value
  try{
    const result=await api.USB一覧()
    if(!result||result.error)throw Error(result?.error||'USBを再確認してください。')
    const {ports,hint,label}=result
    select.replaceChildren(...ports.map(port=>new Option(port,port)))
    select.hidden=ports.length<2
    if(ports.length>1){
      const choose=new Option('COMを選択','',true,true)
      choose.disabled=true;select.prepend(choose)
    }
    if(ports.includes(previous))select.value=previous
    select.onchange=()=>{
      usbReady=ports.includes(select.value)
      if(usbReady)usbState('ready',select.value+' · CH340',
        '「プログラム転送」でAiDiy版を書き込み、転送結果を照合します。')
      else if(ports.length)usbState('missing','CH340 × '+ports.length,'転送する本体のCOMポートを選んでください。')
      else usbState(label&&label!=='未検出'?'error':'missing',label||'未検出',hint)
      labels()
    }
    select.onchange()
  }catch(error){
    usbReady=false;select.hidden=true;usbState('error','確認できません',error.message)
  }finally{usbChecking=false;labels()}
}
if(api.USB一覧){
  $('usb-refresh').onclick=checkUsb
  api.USB変更(()=>{
    clearTimeout(usbTimer)
    if(!usbBusy)usbTimer=setTimeout(checkUsb,1200)
  })
  api.USB進捗((phase,received,size,current,total)=>{
    const label={connect:'本体を確認中',compare:'変更箇所を確認中',write:'書き込み中',verify:'書き込みを照合中'}[phase]
    if(!label||!usbBusy)return
    if(phase==='write'&&size>0&&received>=0){
      const progress=$('usb-progress')
      const count=total>0?current+' / '+total+'　':''
      const amount='送信 '+(received/1024).toFixed(1)+' / '+(size/1024).toFixed(1)+' KiB'
      const status=label+'　'+count+Math.floor(100*received/size)+'%'
      usbState('busy',status,amount+'　完了までUSBを抜かないでください。')
      progress.setAttribute('aria-valuetext',status)
      progress.value=received/size;progress.hidden=false
    }else usbState('busy',label,'完了までUSBケーブルを抜かないでください。')
  })
  $('transfer').onclick=async()=>{
    if($('transfer').disabled)return
    clearTimeout(usbTimer)
    usbBusy=true;labels()
    try{
      const result=await api.プログラム転送($('usb-port').value)
      if(result?.cancelled)return
      if(!result?.ok)throw Error(result?.error||'USBを再確認してください。')
      usbState('done','転送・照合完了','本体に「Bluetooth ready」が出たら「Bluetooth で接続」を押してください。')
    }catch(error){
      usbState('error','転送できません',error.message)
    }finally{usbBusy=false;labels()}
  }
  checkUsb()
}else{
  $('usb-bar').hidden=true
}
update()
restore()
