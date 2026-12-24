// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
// 本番のJSでプレビューと送信フレームを作り、受信側C++での照合用に出力。
const fs=require('node:fs'),assert=require('node:assert/strict')
const t=require('../aidiy_esp32dsp/remote/text.js')
const p=require('../aidiy_esp32dsp/remote/ble.js')
const fonts=t.load(fs.readFileSync(process.argv[2]))
const corpus=[]
const u16=n=>Buffer.from([n&255,n>>8])
for(const face of [0,1,2])for(const landscape of [true,false]){
  const {width,height}=p.modeSize(landscape?2:1)
  for(const fontSize of [12,17,26,28,35,49,72,96]){
    const options={face,width,height,fontSize}
    assert.equal(t.layout(fonts,{...options,text:'あ🚀'}),null)
    for(const text of ['こんにちは','Hello World!','ひらがな・半角ｶﾅ','明朝\n丸ゴシック','漢字とABC\n\n123','か\u3099','Ａ１，．','', ' \n ','春夏秋冬'.repeat(60),'\n'.repeat(240)]){
      const layout=t.layout(fonts,{...options,text})
      assert.ok(layout,JSON.stringify({face,text}))
      if(text.length===240)assert.equal(layout.truncated,fontSize>=17||text[0]==='\n')
      if(text==='こんにちは'&&fontSize===28)assert.equal(layout.visible,text)
      const frame=p.compose({landscape,mask:layout.mask,background:[12,42,52],foreground:[248,240,225]})
      const cmd=t.command(frame,layout)
      assert.ok(cmd.bytes.length<=526)
      const crc=p.crc32(cmd.bytes)
      corpus.push(Buffer.from([cmd.mode]),u16(cmd.bytes.length),u16(crc),u16(crc>>>16),cmd.bytes,frame.bytes)
    }
  }
}
fs.writeFileSync(process.argv[3],Buffer.concat(corpus))
