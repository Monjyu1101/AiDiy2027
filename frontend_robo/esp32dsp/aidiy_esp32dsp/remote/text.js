// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const esp32dsp_text=(()=>{
  // 本体と同じ1ビットの字形表から描く。ブラウザーのフォント代替や行幅の差を持ち込まない。
  function load(data){
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength)
    if(view.getUint32(0)!==0x41444a31)throw Error('フォントの版が異なります。')
    return [0,1,2].map(face=>{
      const offset=view.getUint32(4+4*face,true)
      const side=view.getUint16(offset,true),count=view.getUint16(offset+2,true)
      const stride=Math.ceil(side*side/8),base=offset+4+count*3
      if(!count||side<12||side>32||base+stride*count>data.length)throw Error('字形表が不正です。')
      const glyphs=new Map()
      for(let i=0;i<count;i++){
        const at=offset+4+i*3
        glyphs.set(String.fromCharCode(view.getUint16(at,true)),{
          advance:data[at+2],bits:data.subarray(base+i*stride,base+(i+1)*stride)
        })
      }
      return {side,glyphs}
    })
  }
  function layout(fonts,{text,face,fontSize,width,height}){
    const font=fonts?.[face]
    if(!font)return null
    const {side,glyphs}=font
    const step=Math.ceil(fontSize*124/100),available=width-24
    const maxLines=1+Math.floor((height-24-fontSize)/step)
    const advance=char=>Math.floor((glyphs.get(char).advance*fontSize+side/2)/side)
    const rows=[{text:'',width:0}]
    for(const char of text.normalize('NFC')){
      if(char==='\n'){rows.push({text:'',width:0});continue}
      if(!glyphs.has(char))return null
      const w=advance(char)
      if(!w||w>fontSize)return null
      if(rows.at(-1).width+w>available)rows.push({text:'',width:0})
      rows.at(-1).text+=char;rows.at(-1).width+=w
    }
    const truncated=rows.length>maxLines
    if(truncated){
      rows.length=maxLines
      if(!glyphs.has('…'))return null
      const row=rows.at(-1),w=advance('…')
      while(row.width+w>available){
        row.width-=advance(row.text.at(-1));row.text=row.text.slice(0,-1)
      }
      row.text+='…';row.width+=w
    }
    const visible=rows.map(row=>row.text).join('\n')
    if(visible.length>260)return null
    const mask=new Uint8Array(width*height/8)
    let top=Math.floor((height-fontSize-(rows.length-1)*step)/2)
    const sample=i=>Math.floor((2*i+1)*side/(2*fontSize))
    for(const row of rows){
      let left=Math.floor((width-row.width)/2)
      for(const char of row.text){
        const glyph=glyphs.get(char).bits,w=advance(char)
        for(let y=0;y<fontSize;y++){
          const line=sample(y)*side
          for(let x=0;x<w;x++){
            const src=line+sample(x),dst=(top+y)*width+left+x
            if(glyph[src>>3]&(128>>(src&7)))mask[dst>>3]|=128>>(dst&7)
          }
        }
        left+=w
      }
      top+=step
    }
    return {mask,visible,truncated,face,fontSize}
  }
  function command(frame,layout){
    const {visible,fontSize,face}=layout
    const bytes=new Uint8Array(6+2*visible.length),view=new DataView(bytes.buffer)
    bytes.set(frame.bytes.subarray(0,4))
    bytes[4]=fontSize;bytes[5]=face
    for(let i=0;i<visible.length;i++)view.setUint16(6+2*i,visible.charCodeAt(i),true)
    return {mode:frame.mode+4,bytes}
  }
  return {load,layout,command}
})()
if(typeof module!=='undefined')module.exports=esp32dsp_text
