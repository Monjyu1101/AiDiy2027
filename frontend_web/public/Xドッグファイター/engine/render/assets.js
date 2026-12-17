import * as T from '../three.js'
import {HeightField,GRID} from '../world.js'

// Web servers read the original assets. A file:// launch can also use the
// bundled byte stream, avoiding browser restrictions on local texture uploads.
export function asset(name) {
  return globalThis.XFiles?.[name] ?? new URL('./assets/'+name,document.baseURI).href
}
const fileURL = name => asset(name+'.png')
export async function soundBank() {
  const url=asset('foley.bin')
  const response=await fetch(url)
  if(!response.ok)throw Error('foley.bin を読み込めません。')
  return response.arrayBuffer()
}
function texture(image,repeat) {
  const tex = new T.Texture(image)
  tex.flipY=false
  if (repeat) tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}
export async function loadEnvironment(progress=()=>{}) {
  const names=['elevation','terrain','normal','grain','wave','grove','crag','cumulus','blue','amber','squall','dawn']
  let loaded=0
  const assets={}
  await Promise.all(names.map(async name=>{
    const image = new Image()
    image.src=fileURL(name)
    try { await image.decode() }
    catch { throw Error(name+'.png を読み込めません。') }
    if (name==='elevation') {
      const surface=document.createElement('canvas')
      surface.width=surface.height=GRID
      const ctx=surface.getContext('2d')
      ctx.drawImage(image,0,0)
      const pixels=ctx.getImageData(0,0,GRID,GRID).data
      assets.field=new HeightField(pixels)
      // Keep the two height bytes exact for vertex displacement.
      const map=assets[name]=new T.DataTexture(new Uint8Array(pixels.buffer),GRID,GRID)
      map.minFilter=map.magFilter=T.LinearFilter
      map.needsUpdate=true
      surface.width=surface.height=1
    } else {
      const map=assets[name]=texture(image,['grain','wave','grove','crag'].includes(name))
      if (name==='crag'||name==='grove') {
        map.wrapS=map.wrapT=T.MirroredRepeatWrapping
        map.anisotropy=2
      }
    }
    progress(++loaded/names.length)
  }))
  return assets
}
