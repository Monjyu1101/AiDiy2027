// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const api=window.リモコン, protocol=esp32dsp_protocol
const $=id=>document.getElementById(id)
const chooseDevice=setupRoboPicker(document,api)
const recovery=createRoboBluetoothReconnect()
const record=(stage,value)=>api.BT記録?.(stage,value)
const source=document.createElement('canvas'),mask=source.getContext('2d',{willReadFrequently:true})
const imageSource=document.createElement('canvas'),photoCtx=imageSource.getContext('2d',{willReadFrequently:true})
let bitmap=null,imageData=null,filename='',imageRun=0,imageLoading=false,imagePending,draft,connection,writer,status,connecting=false,sending,restoring=true
let deviceLogs,readingLog=false
const logPanel=setupRoboLogPanel({
  get:$,
  canRead:()=>!!writer && !!deviceLogs && !sending && !connecting && !usbBusy && !readingLog,
  request:async()=>{
    const session=deviceLogs,link=connection
    readingLog=true;labels()
    const limit='ログの読取りが時間切れになりました。'
    try {return await withDeadline(()=>session.getLogs(),12000,limit,link.abort.signal)}
    catch(error) {
      if(link===connection && error.message===limit)failed(link,limit,'log_timeout',true)
      else if(link===connection)handleGattError(link,'logs',error,'ログの取得中に通信が途切れました。')
      throw error
    } finally {
      if(deviceLogs===session){readingLog=false;labels()}
    }
  },
  cancel:()=>deviceLogs?.cancelLogs(),
  save:rows=>api.ログ保存(rows),
  busy:()=>labels(),
  description:()=>'Bluetooth　起動と直近の履歴',
  unsupported:'本体のログ機能が見つかりません。「再取得」で確認できます。旧版の場合は「接続を切る」を押し、USBの「プログラム転送」で更新してください。'
})
let fonts,shownFrame=null
const updateHint='本体の更新が必要です。USBでつないで「プログラム転送」を押してください。'
const report=text=>{$('detail').textContent=text}
let usbBusy=false,usbChecking=false,usbReady=false,usbTimer
const graphemes=new Intl.Segmenter('ja',{granularity:'grapheme'})
async function withDeadline(run,ms,message,signal){
  const until=performance.now()+ms
  const timeout=()=>new DOMException(message,'TimeoutError')
  const aborted=()=>new DOMException('中止しました。','AbortError')
  // タイマーより先に完了が通知されても、次の書き込みや結果の採用前に必ず期限を調べる。
  function check(){
    if(signal.aborted)throw aborted()
    if(performance.now()>=until)throw timeout()
  }
  check()
  let timer,cancel
  const limit=new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(timeout()),ms)
    cancel=()=>reject(aborted())
    signal.addEventListener('abort',cancel,{once:true})
  })
  try{
    const result=await Promise.race([run(check),limit])
    check()
    return result
  }finally{
    clearTimeout(timer)
    signal.removeEventListener('abort',cancel)
  }
}
function labels(){
  $('status').textContent=sending?'送信中':readingLog?'ログ取得中':writer?'接続中':recovery.pending?'再接続待ち':connecting?'接続処理中':'未接続'
  $('status').hidden=!sending&&!writer&&!connecting
  $('connect').textContent=writer?'接続を切る':connecting?'中止':'Bluetooth で接続'
  $('connect').disabled=usbBusy||restoring||(!writer&&!connecting&&(!fonts||!!sending))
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
function finishPairing(link){
  if(!link?.pairing)return
  link.pairing=false
  api.接続確認終了?.()
}
function disconnect(message='Bluetooth 接続を切りました。',waiting=false){
  const old=connection
  connection=null
  if(!waiting)recovery.cancel()
  connecting=waiting
  old?.request?.cancel?.()
  finishPairing(old)
  if(old?.lost)old.selected.removeEventListener('gattserverdisconnected',old.lost)
  old?.abort.abort()
  sending?.abort();sending=null;$('progress').hidden=true
  logPanel.disconnect();deviceLogs?.cancelLogs();deviceLogs=null;readingLog=false
  writer=status=null
  showSent(null)
  if(old?.selected?.gatt.connected)old.selected.gatt.disconnect()
  record('end')
  labels();report(message)
}
function failed(link,message,reason,retry=false){
  if(link!==connection)return
  record(reason==='gatt_disconnected'?'disconnect':'error',reason)
  // 暗号化した状態特性を照合中の切断は、登録・認証の失敗と区別できない。
  if(retry && !link.verifying){
    const plan=recovery.schedule(link.selected,
      selected=>connectDisplay(selected,link.initialDisplay),cancelConnect)
    if(plan){
      record('retry',String(plan.seconds))
      return disconnect(message+' '+plan.seconds+'秒後に再接続（'+plan.attempt+'/'+plan.limit+'）',true)
    }
    message+=' 自動復旧を終了しました。'
  }
  disconnect(message)
}
function handleGattError(link,operation,error,message){
  const reason=roboBluetoothError(error)
  if(roboTransientBluetooth(error))failed(link,message,operation+' '+reason,true)
  else if(['authentication','not_permitted'].includes(reason))
    failed(link,'Bluetooth の登録とアクセス許可を確認してください。',operation+' '+reason)
  else return false
  return true
}
function cancelConnect(){
  if(connecting)disconnect('接続処理を中止しました。')
}
function stage(link,value){
  link.stage=value
  record('connect',value)
}
// Windows では暗号化が必要な状態を読んでも、ペアリング要求が届かないことがある。
// 手動で選んだ本体だけ OS の登録を先に完了し、復旧時に再登録や再承認は求めない。
async function registerDisplay(link){
  report('Bluetooth 登録を確認しています。Windows の確認画面が出たら「AiDiy ESP32 Display」を確認してください。')
  record('pairing','checking')
  let result
  try{
    result=await withDeadline(()=>api.本体登録(),85000,'登録が時間切れになりました。',link.abort.signal)
  }catch(error){
    result=error.name==='TimeoutError'?'timeout':'failed'
  }
  if(link!==connection)return false
  finishPairing(link)
  if(result==='paired' || result==='registered'){
    record('pairing',result)
    return true
  }
  const {reason,message}=roboBluetoothPairingFailure(result)
  record('pairing',reason)
  disconnect(message)
  return false
}
async function discoverDisplay(link,check){
  const {selected}=link
  const server=await selected.gatt.connect()
  if(link!==connection){
    // 時間切れで古くなった要求の完了が、同じ機器の新しい接続を切らないようにする。
    const next=connection?.selected
    if(next!==selected && (!selected.id || next?.id!==selected.id))server.disconnect()
    return
  }
  check()
  link.lost=()=>failed(link,'Bluetooth 接続が切れました。','gatt_disconnected',true)
  selected.addEventListener('gattserverdisconnected',link.lost,{once:true})
  stage(link,'gatt_connected')
  const service=await server.getPrimaryService(protocol.SERVICE)
  check()
  stage(link,'service_found')
  const w=await service.getCharacteristic(protocol.WRITE)
  check()
  const s=await service.getCharacteristic(protocol.STATUS)
  check()
  if(!server.connected)return link.lost()
  if(typeof w.writeValueWithResponse!=='function'||typeof s.readValue!=='function')
    throw new DOMException('表示の読み書きに対応していません。','NotFoundError')
  stage(link,'characteristics_found')
  link.verifying=true
  stage(link,'display_check')
  const version=await s.readValue()
  check()
  if(!server.connected)return link.lost()
  if(version.byteLength!==4||version.getUint8(0)!==protocol.VERSION)
    return failed(link,updateHint,'protocol_mismatch')
  link.verifying=false
  finishPairing(link)
  stage(link,'display_version')
  const logs=await protocol.logSession(service,()=>{
    if(link!==connection||!server.connected||sending)return false
    if(connecting)check()
    return true
  })
  check()
  if(!server.connected)return link.lost()
  return {w,s,logs}
}

async function connectDisplay(retryDevice,initialDisplay=true){
  const link=connection={abort:new AbortController(),initialDisplay,pairing:!retryDevice}
  connecting=true;labels()
  try{
    if(retryDevice)link.selected=retryDevice
    else{
      stage(link,'select')
      link.request=chooseDevice(navigator.bluetooth,{filters:[{services:[protocol.SERVICE]}]})
      link.selected=await link.request
      link.request=null
      if(link!==connection)return
      recovery.select(link.selected)
    }
    if(document.hidden)return cancelConnect()
    stage(link,'device_selected')
    if(!retryDevice && api.本体登録){
      if(!await registerDisplay(link) || link!==connection)return
      if(document.hidden)return cancelConnect()
    }
    report(retryDevice?'同じ本体に再接続しています。':'Bluetooth で接続しています。')
    const found=await withDeadline(check=>discoverDisplay(link,check),45000,'接続の確認が時間切れになりました。',link.abort.signal)
    if(link!==connection)return
    if(initialDisplay)while(imageLoading && link===connection)await imagePending
    if(link!==connection)return
    if(document.hidden)return cancelConnect()
    if(!link.selected.gatt.connected)return link.lost()
    writer=found.w;status=found.s;deviceLogs=found.logs
    connecting=false
    link.initialDisplay=false
    recovery.connected()
    stage(link,'ready')
    labels()
    // 手動の接続で行う最初の表示は一度限り。切れた転送や未送信の編集内容を復帰時に送らない。
    if(initialDisplay){
      $('sent-size').textContent='表示確認中'
      await sendDisplay(false)
    }else{
      $('sent-size').textContent='表示未確認'
      report('同じ本体に再接続しました。画面の送信は「本体に表示」で行えます。')
      logPanel.reconnected()
    }
  }catch(error){
    if(link!==connection)return
    const missing=error.name==='NotFoundError',timeout=error.name==='TimeoutError'
    const reason=timeout?'prepare_timeout':link.stage+' '+roboBluetoothError(error)
    const message=missing?(link.selected?'本体の表示機能が見つかりません。Bluetoothを接続し直してください。':'機器選択をキャンセルしました。'):
      timeout?error.message:roboBluetoothError(error)==='authentication'?'本体との認証に失敗しました。Windows と本体の登録状態を確認してください。':
      roboBluetoothError(error)==='not_permitted'?'Bluetooth のアクセスが許可されていません。':
      roboBluetoothError(error)==='busy'?'本体が別の Bluetooth 処理を実行中です。':
      roboTransientBluetooth(error)?'Bluetooth 接続が切れました。':'本体に接続できません。電源と Bluetooth の状態を確認してください。'
    failed(link,message,reason,!!link.selected && roboTransientBluetooth(error))
  }
}
$('connect').onclick=()=>{
  if(connecting)return cancelConnect()
  if(writer)return disconnect()
  if(usbBusy||restoring||sending||!fonts)return
  if(!navigator.bluetooth)return report('このPCで Bluetooth LE が利用できません。')
  return connectDisplay()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelConnect()})
window.addEventListener('keydown',event=>{
  if(connecting && event.code==='Escape' && !event.isComposing && !$('select').open){
    event.preventDefault()
    cancelConnect()
  }
})
$('send').onclick=()=>sendDisplay(true)
async function sendDisplay(remember){
  if(!writer||sending||imageLoading||!draft||readingLog)return
  const link=connection,sent=draft,transaction=new AbortController()
  const preview=transferPreview(sent)
  sending=transaction;labels();$('progress').hidden=false;$('progress').value=0
  report('転送を開始しました。')
  const deadline='送信が時間切れになりました。'
  try{
    const {signal}=transaction
    const progress=(...data)=>{if(!signal.aborted)preview.update(...data)}
    await withDeadline(()=>protocol.send({writer,status,mode:sent.transfer.mode,bytes:sent.transfer.bytes,signal,progress}),180000,deadline,signal)
    if(link!==connection)return
    showSent(sent)
    if(remember){
      try{
        await api.表示保存({version:1,scene:sent.scene,frame:{mode:sent.mode,bytes:encode(sent.bytes)}})
      }catch{if(link===connection)report('ESP32に表示しましたが、次回用の設定を保存できませんでした。');return}
    }
    if(link===connection)report('ESP32に表示しました。')
  }catch(error){
    if(link!==connection)return
    if(error.message===deadline)failed(link,deadline,'display_timeout',true)
    else if(!handleGattError(link,'display',error,'送信中に通信が途切れました。')){
      preview.restore()
      report('送信できませんでした。'+error.message)
    }
  }finally{
    if(sending===transaction){sending=null;$('progress').hidden=true;labels()}
  }
}
api.本体更新案内?.(()=>{
  if(!connection?.pairing)return
  failed(connection,updateHint,'protocol_mismatch')
})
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
