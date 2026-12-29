// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const esp32dsp_protocol=(()=>{
  const SERVICE='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d601'
  const WRITE='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d602'
  const STATUS='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d603'
  const LOG='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d604'
  const errorKind=typeof module==='undefined' ? roboBluetoothError : require('../../../desktop/reconnect.js').roboBluetoothError
  const VERSION=3, PIXELS=240*320, MASK_BYTES=PIXELS/8, IMAGE_BYTES=PIXELS/4
  const size=(landscape,photo)=>({width:landscape?320:240,height:landscape?240:320,
    mode:(landscape?2:1)+(photo?2:0),length:2+(photo?IMAGE_BYTES:2)+MASK_BYTES})
  const modeSize=mode=>Number.isInteger(mode)&&mode>=1&&mode<=4
    ? size(mode%2===0,mode>=3):null
  function crc32(bytes){
    let crc=0xffffffff
    for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(-(crc&1)&0xedb88320)}
    return (crc^0xffffffff)>>>0
  }
  function rgb565([r,g,b]){return ((r>>3)<<11)|((g>>2)<<5)|(b>>3)}
  function rgb332To565(p){return (Math.floor((p>>5)*31/7)<<11)|(Math.floor(((p>>2)&7)*63/7)<<5)|Math.floor((p&3)*31/3)}
  function compose({landscape=false,background,foreground,mask,photo}){
    if((mask.length!==PIXELS*4&&mask.length!==MASK_BYTES)||(photo&&photo.length!==IMAGE_BYTES*4))throw Error('表示画像のサイズが違います。')
    const spec=size(landscape,!!photo), bytes=new Uint8Array(spec.length)
    const view=new DataView(bytes.buffer), fg=rgb565(foreground), bg=rgb565(background)
    view.setUint16(0,fg,true)
    const start=photo?2+IMAGE_BYTES:4
    if(photo){
      for(let i=0,j=2;i<photo.length;i+=4,j++)bytes[j]=(photo[i]&224)|((photo[i+1]&224)>>3)|(photo[i+2]>>6)
    }else view.setUint16(2,bg,true)
    if(mask.length===MASK_BYTES)bytes.set(mask,start)
    else for(let i=0,p=0;i<mask.length;i+=4,p++)if(mask[i+3]>=128)bytes[start+(p>>3)]|=128>>(p&7)
    return {...spec,bytes}
  }
  // ESP32と同じ合成・量子化でプレビューする。
  function pixels(frame){
    const {mode,width,height,bytes}=frame,spec=modeSize(mode)
    if(!spec||spec.width!==width||spec.height!==height||bytes.length!==spec.length)throw Error('表示データが不正です。')
    const data=new Uint8ClampedArray(PIXELS*4),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    const fg=view.getUint16(0,true),photo=mode>=3,bg=photo?0:view.getUint16(2,true),start=photo?2+IMAGE_BYTES:4
    for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i++){
      const word=bytes[start+(i>>3)]&(128>>(i&7))?fg:
        photo?rgb332To565(bytes[2+(y>>1)*(width>>1)+(x>>1)]):bg
      const r=word>>11,g=(word>>5)&63,b=word&31,k=i*4
      data[k]=(r<<3)|(r>>2);data[k+1]=(g<<2)|(g>>4);data[k+2]=(b<<3)|(b>>2);data[k+3]=255
    }
    return data
  }
  // 保存とプレビューは従来の並びを使う。転送時だけ、背景1行と文字マスク2行を交互に送る。
  function imagePairs(bytes,width){
    const row=width/2,mask=width/4,packed=new Uint8Array(bytes.length)
    packed.set(bytes.subarray(0,2))
    for(let src=2,bits=2+IMAGE_BYTES,dst=2;dst<bytes.length;src+=row,bits+=mask,dst+=row+mask){
      packed.set(bytes.subarray(src,src+row),dst)
      packed.set(bytes.subarray(bits,bits+mask),dst+row)
    }
    return packed
  }
  async function send({writer,status,mode,bytes,signal,progress=()=>{},now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
    const text=mode===5||mode===6
    if(text?(bytes.length<6||bytes.length>526||bytes.length%2):bytes.length!==modeSize(mode)?.length)
      throw Error('送信データのサイズが違います。')
    if(typeof writer.writeValueWithResponse!=='function')throw Error('応答付きBLE書き込みに対応していません。')
    const guard=()=>{if(signal?.aborted)throw Error('送信を中止しました。')}
    const write=async data=>{guard();await writer.writeValueWithResponse(data);guard()}
    const read=async()=>{
      guard();const data=await status.readValue();guard()
      if(data.byteLength!==4||data.getUint8(0)!==VERSION)throw Error('ファームウェアの通信方式が一致しません。')
      if(data.getUint8(1)===5)throw Error('本体の「メニュー」→「表示へ」で戻り、もう一度送信してください。補正中は同じ場所を3回タップします。')
      return {state:data.getUint8(1),received:data.getUint16(2,true)}
    }
    const waitShown=async()=>{
      const deadline=now()+5000
      do{
        const reply=await read()
        if(reply.state===3&&reply.received===bytes.length)return
        if(reply.state!==2)throw Error('本体でデータの照合または描画に失敗しました。')
        await sleep(30)
      }while(now()<deadline)
      throw Error('本体の表示確認が時間切れになりました。')
    }
    const photo=mode===3||mode===4
    const width=photo?modeSize(mode).width:0
    let payload=photo?imagePairs(bytes,width):bytes
    const start=new Uint8Array(8),header=new DataView(start.buffer),crc=crc32(payload)
    start[0]=1;start[1]=photo?mode+4:mode;header.setUint16(2,bytes.length,true);header.setUint32(4,crc,true)
    let sent=0,chunk=17
    function report(){
      // 1組分がそろうまで描かない。最後の2行は本体の描画完了応答を待つ。
      const rows=photo&&payload!==bytes?2*Math.floor((Math.min(sent,bytes.length-1)-2)/(width*3/4)):0
      progress(sent,bytes.length,rows)
    }
    try{
      if(text&&bytes.length<=122){
        const packet=new Uint8Array(6+bytes.length)
        packet[0]=5;packet[1]=mode;new DataView(packet.buffer).setUint32(2,crc,true);packet.set(bytes,6)
        let written=false
        try{await write(packet);written=true}catch(error){
          guard()
          if(packet.length<=20)throw error
          // MTU不足や応答消失時は以前の描画済み状態を成功と見なさず、転送をやり直す。
          if((await read()).state===2)await waitShown()
        }
        if(written){progress(bytes.length,bytes.length);await waitShown();return}
      }
      await write(start)
      let reply=await read()
      // 旧版の受信機は未知のモード7・8をデータ受信前に拒否する。この応答のときだけ旧形式で再開。
      if(photo&&reply.state===4&&reply.received===0){
        payload=bytes
        start[1]=mode;header.setUint32(4,crc32(payload),true)
        await write(start)
        reply=await read()
      }
      if(reply.state!==1||reply.received!==0)throw Error('本体が受信を開始できませんでした。')
      function packet(offset,n){
        const data=new Uint8Array(3+n);data[0]=2;new DataView(data.buffer).setUint16(1,offset,true);data.set(payload.subarray(offset,offset+n),3);return data
      }
      // 通信路が対応する時だけ長い書き込みを利用。一部受信の有無を照会してから短い転送へ戻す。
      if(bytes.length>17){
        const probe=Math.min(125,bytes.length)
        try{await write(packet(0,probe))}catch{guard()}
        const initial=await read()
        if(initial.state!==1||![0,probe].includes(initial.received))throw Error('本体の受信位置が一致しません。')
        if(initial.received===probe){chunk=probe;sent=probe;report()}
      }
      while(sent<bytes.length){
        const n=Math.min(chunk,bytes.length-sent);await write(packet(sent,n));sent+=n;report()
      }
      const received=await read()
      if(received.state!==1||received.received!==bytes.length)throw Error('本体で全データを受信できませんでした。')
      await write(Uint8Array.of(3))
      await waitShown()
    }catch(error){
      if(!signal?.aborted)try{await writer.writeValueWithResponse(Uint8Array.of(4))}catch{}
      throw error
    }
  }
  async function logSession(service,current) {
    const logs=typeof module==='undefined' ? RoboLogs : require('../../../protocol/robo_logs.js')
    let characteristic=null,transaction=null
    function guard(signal){
      if(signal?.aborted||!current())throw Error('ログ取得中止')
    }
    // 旧版の本体は表示だけ使える。未検出・通信エラーを区別し、再取得時に探索からやり直す。
    async function prepare(signal){
      guard(signal)
      let c
      try { c=await service.getCharacteristic(LOG) }
      catch(error){
        guard(signal)
        if(error.name!=='NotFoundError')throw error
        return null
      }
      guard(signal)
      if(typeof c?.writeValueWithResponse!=='function'||typeof c.readValue!=='function')return null
      await c.writeValueWithResponse(new TextEncoder().encode(logs.clock()))
      guard(signal)
      return c
    }
    try { characteristic=await prepare() }
    catch(error){
      if(!current()||['authentication','not_permitted'].includes(errorKind(error))||
          !['NetworkError','InvalidStateError','NotFoundError'].includes(error.name))throw error
      characteristic=undefined
    }
    return {
      cancelLogs(){transaction?.abort()},
      async getLogs(){
        if(transaction || !current())throw Error('BT 切断または取得中')
        const active=transaction=new AbortController()
        try {
          if(!characteristic)characteristic=await prepare(active.signal)
          return await logs.gatt(characteristic,async op=>{
            guard(active.signal);const result=await op();guard(active.signal);return result
          })
        } catch(error) {
          if(!active.signal.aborted && current() && error.code!=='LOG_UNSUPPORTED')characteristic=undefined
          throw error
        } finally { transaction=null }
      }
    }
  }
  return {SERVICE,WRITE,STATUS,LOG,VERSION,modeSize,crc32,compose,pixels,send,logSession}
})()
if(typeof module!=='undefined')module.exports=esp32dsp_protocol
