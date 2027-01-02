// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// 表示フレームは Vue の監視対象に入れず、送信を開始した時点の画像と設定を組にする。
export function 入力編集を作成(画面, { api, protocol, esp32dsp_text, preview, display, describe, report, 状態変更, host }) {
  const { document, FontFace, createImageBitmap } = host
  const { 編集 } = 画面
  const source = document.createElement('canvas')
  const mask = source.getContext('2d', { willReadFrequently: true })
  const imageSource = document.createElement('canvas')
  const photoCtx = imageSource.getContext('2d', { willReadFrequently: true })
  const graphemes = new Intl.Segmenter('ja', { granularity: 'grapheme' })
  let bitmap = null, imageData = null, filename = '', imageRun = 0
  let imageLoading = false, imagePending, draft, fonts, restoring = true, disposed = false

  function labels() {
    画面.背景解除不可 = !bitmap && !imageLoading
    画面.背景色固定 = !!bitmap
    画面.画像名 = imageLoading ? '読込中…' : filename || '画像なし'
    画面.画像説明 = filename
    状態変更()
  }
  function 補正サイズ() {
    return Math.min(96, Math.max(12, Math.round(Number(編集.文字サイズ) || 28)))
  }
  function rgb(value){return [1,3,5].map(i=>parseInt(value.slice(i,i+2),16))}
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
    画面.収まり=truncated?'画面に収まらない末尾は「…」で表示します。':''
    return mask.getImageData(0,0,width,height).data
  }
  function update(){
    if(disposed)return
    if(!fonts){draft=null;labels();return}
    const orientation=編集.向き
    const landscape=orientation==='landscape'
    const width=landscape?320:240,height=landscape?240:320
    const background=rgb(編集.背景色),foreground=rgb(編集.文字色)
    const fontSize=補正サイズ()
    let photo
    if(bitmap){
      const w=width/2,h=height/2
      imageSource.width=w;imageSource.height=h
      photoCtx.fillStyle='#000';photoCtx.fillRect(0,0,w,h)
      const scale=Math.max(w/bitmap.width,h/bitmap.height),dw=bitmap.width*scale,dh=bitmap.height*scale
      photoCtx.drawImage(bitmap,(w-dw)/2,(h-dh)/2,dw,dh)
      photo=photoCtx.getImageData(0,0,w,h).data
    }
    const text=編集.テキスト,face=Number(編集.書体)||0
    const layout=!photo&&fonts&&esp32dsp_text.layout(fonts,{text,face,fontSize,width,height})
    if(layout)画面.収まり=layout.truncated?'画面に収まらない末尾は「…」で表示します。':''
    const frame=protocol.compose({landscape,background,foreground,mask:layout?layout.mask:textLayer(text,width,height,fontSize,face),photo})
    const transfer=layout?esp32dsp_text.command(frame,layout):frame
    画面.送信量=(layout?'高速文字':photo?'背景画像':'文字画像')+' · '+transfer.bytes.length.toLocaleString('ja-JP')+' B'
    画面.高速文字=!!layout
    画面.送信説明=layout?'本体の書体で描画します。':photo?'画像と文字を送信します。':'本体の書体にない文字などをPCで描画します。'
    draft={...frame,transfer,
      scene:{orientation,text,fontSize,face,background:編集.背景色,foreground:編集.文字色,
        image:imageData,imageName:filename}}
    display(preview(), draft)
    画面.入力寸法 = describe(draft)
    labels()
  }
  function 文字サイズを確定() {
    編集.文字サイズ = 補正サイズ()
    update()
  }
  function 背景解除() {
    imageRun++
    imageLoading = false
    bitmap?.close()
    bitmap = imageData = null
    filename = ''
    update()
    report('背景画像を解除しました。')
  }
  function decode(value){return Uint8Array.from(atob(value),c=>c.charCodeAt(0))}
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
  function 背景選択(file) {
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
    return imagePending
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
      if(!saved || disposed)return
      const {scene}=saved
      if (scene.image) {
        const restored = await createImageBitmap(new Blob([decode(scene.image)], { type: 'image/png' }))
        if (disposed) { restored.close(); return }
        bitmap = restored
      }
      imageData=scene.image;filename=scene.imageName
      // 前回の送信方向は記録に残し、起動時は横表示の初期値で内容を配置し直す。
      編集.テキスト=scene.text
      編集.書体=String(scene.face??0)
      編集.文字サイズ=scene.fontSize
      編集.背景色=scene.background
      編集.文字色=scene.foreground
    }catch{report('保存済みの表示設定を復元できませんでした。初期値を使用します。')}
    finally{
      if (disposed) return
      restoring=false;画面.編集可能=true
      update()
    }
  }

  function 終了() {
    disposed = true
    imageRun++
    bitmap?.close()
    bitmap = null
  }
  return {
    復元: restore, 更新: update, 文字サイズを確定, 背景選択, 背景解除, 終了,
    get 準備中() { return restoring || !fonts },
    get 画像読込中() { return imageLoading },
    get 読込結果() { return imagePending },
    get 原稿() { return draft },
  }
}
