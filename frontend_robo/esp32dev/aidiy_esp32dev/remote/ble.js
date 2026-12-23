// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const ESP32DEV_PROTOCOL=(()=>{
  const SERVICE='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d601'
  const WRITE='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d602'
  const STATUS='84f434a0-7a7d-4bcf-b5b4-fd0d1d55d603'
  const MODES={image:{width:120,height:160,length:19200,mode:1},text:{width:240,height:320,length:9600,mode:2}}
  function crc32(bytes){
    let crc=0xffffffff
    for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^(-(crc&1)&0xedb88320)}
    return (crc^0xffffffff)>>>0
  }
  function encode(kind,rgba){
    const spec=MODES[kind]
    if(!spec||rgba.length!==spec.width*spec.height*4)throw Error('表示画像のサイズが違います。')
    const bytes=new Uint8Array(spec.length)
    for(let i=0,j=0;i<rgba.length;i+=4,j++){
      if(kind==='image')bytes[j]=(rgba[i]&224)|((rgba[i+1]&224)>>3)|(rgba[i+2]>>6)
      else if(rgba[i]+rgba[i+1]+rgba[i+2]>=384)bytes[j>>3]|=128>>(j&7)
    }
    return bytes
  }
  async function send({writer,status,kind,bytes,signal,progress=()=>{},now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
    const spec=MODES[kind]
    if(!spec||bytes.length!==spec.length)throw Error('送信データのサイズが違います。')
    if(typeof writer.writeValueWithResponse!=='function')throw Error('応答付きBLE書き込みに対応していません。')
    const guard=()=>{if(signal?.aborted)throw Error('送信を中止しました。')}
    const write=async data=>{guard();await writer.writeValueWithResponse(data);guard()}
    const read=async()=>{guard();const data=await status.readValue();guard();if(data.byteLength!==4||data.getUint8(0)!==1)throw Error('ファームウェアの通信方式が一致しません。');return {state:data.getUint8(1),received:data.getUint16(2,true)}}
    const start=new Uint8Array(8),header=new DataView(start.buffer)
    start[0]=1;start[1]=spec.mode;header.setUint16(2,bytes.length,true);header.setUint32(4,crc32(bytes),true)
    let sent=0,chunk=17
    try{
      await write(start)
      if((await read()).state!==1)throw Error('本体が受信を開始できませんでした。')
      function packet(offset,n){
        const data=new Uint8Array(3+n);data[0]=2;new DataView(data.buffer).setUint16(1,offset,true);data.set(bytes.subarray(offset,offset+n),3);return data
      }
      // 通信路が対応する時だけ長い書き込みを利用。一部受信の有無を照会してから短い転送へ戻す。
      const probe=125
      try{await write(packet(0,probe))}catch{guard()}
      const initial=await read()
      if(initial.state!==1||![0,probe].includes(initial.received))throw Error('本体の受信位置が一致しません。')
      if(initial.received===probe){chunk=probe;sent=probe}
      while(sent<bytes.length){
        const n=Math.min(chunk,bytes.length-sent);await write(packet(sent,n));sent+=n;progress(sent,bytes.length)
      }
      const received=await read()
      if(received.state!==1||received.received!==bytes.length)throw Error('本体で全データを受信できませんでした。')
      await write(Uint8Array.of(3))
      const deadline=now()+5000
      do{
        const reply=await read()
        if(reply.state===3&&reply.received===bytes.length)return
        if(reply.state!==2)throw Error('本体でデータの照合または描画に失敗しました。')
        await sleep(100)
      }while(now()<deadline)
      throw Error('本体の表示確認が時間切れになりました。')
    }catch(error){
      if(!signal?.aborted)try{await writer.writeValueWithResponse(Uint8Array.of(4))}catch{}
      throw error
    }
  }
  return {SERVICE,WRITE,STATUS,MODES,crc32,encode,send}
})()
if(typeof module!=='undefined')module.exports=ESP32DEV_PROTOCOL
