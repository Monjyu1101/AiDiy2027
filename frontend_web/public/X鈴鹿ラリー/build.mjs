// Build a single portable HTML file. All paths here are inside this project.
import {readFile,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'

const require=createRequire(import.meta.url)
const {build}=require('esbuild')
const sharp=require('sharp')
const here=dirname(fileURLToPath(import.meta.url))
const read=name=>readFile(join(here,name),'utf8')
const js=async(entry,define={})=>(await build({
  absWorkingDir:here,
  entryPoints:[entry],
  write:false,format:'iife',bundle:true,platform:'browser',target:'es2022',
  minify:true,charset:'utf8',legalComments:'inline',define
})).outputFiles[0].text
const image=async (name,quality)=>{
  const data=await sharp(join(here,'assets',name+'.png')).webp({quality,alphaQuality:100,effort:4}).toBuffer()
  return 'data:image/webp;base64,'+data.toString('base64')
}
const [day,trees,engine,theme,icon,css,template,license]=await Promise.all([
  image('day',91),image('canopy',92),js('src/audio/engine-processor.js'),
  readFile(join(here,'assets','asahi.ogg')),
  sharp(join(here,'assets','icon.png')).resize(64).png().toBuffer(),
  read('style.css'),read('page.template'),read('vendor/THREE-LICENSE.txt')
])
const bundle=await js('game.js',{
  DAY_IMAGE:JSON.stringify(day),TREE_IMAGE:JSON.stringify(trees),
  ENGINE_SOURCE:JSON.stringify(engine),MENU_THEME:JSON.stringify(theme.toString('base64'))
})
const items={FAVICON:'data:image/png;base64,'+icon.toString('base64'),CSS:css,CODE:bundle,LICENSE:license}
const html=template.replace(/\{\{(FAVICON|CSS|CODE|LICENSE)\}\}/g,(_,key)=>items[key])
if(!html.includes(bundle)||/<script\b[^>]*\bsrc\s*=|<link\b[^>]*href="(?!data:)/i.test(html))throw Error('The page must be self-contained')
await writeFile(join(here,'index.html'),html,'utf8')
console.log('X鈴鹿ラリー  /  index.html  /  '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
