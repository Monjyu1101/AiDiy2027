// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
// PCが描いたRGBAと実際に組み立てたBLEパケットを、本体のC++に渡して照合する。
const fs=require('node:fs'),assert=require('node:assert/strict')
const p=require('../aidiy_esp32dsp/remote/ble.js')
async function packets(){
  const output=[]
  for(const landscape of [false,true])for(const cap of [20,128]){
    const photo=Uint8Array.from({length:19200*4},(_,i)=>(i*73+(i>>3))&255)
    const mask=Uint8Array.from({length:9600},(_,i)=>(i*23+(i>>4))&255)
    const frame=p.compose({landscape,photo,mask,foreground:[255,204,88],background:[0,0,0]})
    output.push(Buffer.from([frame.mode]),Buffer.from(p.pixels(frame)))
    let state=0,received=0
    const writer={async writeValueWithResponse(packet){
      if(packet.length>cap)throw Error('ATT MTU')
      output.push(Buffer.from([packet.length]),Buffer.from(packet))
      if(packet[0]===1)state=1
      if(packet[0]===2)received+=packet.length-3
      if(packet[0]===3)state=3
    }}
    const status={async readValue(){
      return new DataView(Uint8Array.of(p.VERSION,state,received,received>>8).buffer)
    }}
    await p.send({...frame,writer,status})
    assert.equal(received,28802)
  }
  fs.writeFileSync(process.argv[2],Buffer.concat(output))
}
packets().catch(error=>{console.error(error);process.exitCode=1})
