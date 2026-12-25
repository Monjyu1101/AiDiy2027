// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
const path=require('node:path')
const fs=require('node:fs/promises')
const {createHash}=require('node:crypto')
const manifest=require('../firmware/fonts.json')
const directory=path.join(__dirname,'../../../fonts')
const fontFiles=[manifest.bitmap,...manifest.fonts.map(font=>font.name+'.ttf')]
  .map(file=>path.join(directory,file))
async function load(){
  async function read(file,expected){
    const target=path.join(directory,file)
    const stat=await fs.lstat(target)
    if(!stat.isFile()||stat.size>8*1024*1024)throw Error('フォントのサイズが不正です。')
    const data=await fs.readFile(target)
    if(createHash('sha256').update(data).digest('hex')!==expected)throw Error('フォントの内容が異なります。')
    return data
  }
  const bitmap=await read(manifest.bitmap,manifest.sha256)
  const sources=await Promise.all(manifest.fonts.map(font=>read(font.name+'.ttf',font.sha256)))
  return {bitmap,sources}
}
module.exports={load,fontFiles}
