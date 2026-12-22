const path=require('node:path')
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {showSdWrite,BT_IMAGE,DIRECT_DATA_IMAGE}=require('./sd-write.cjs')

function options(kind, response, {present=true, platform='linux'}={}) {
  const records={checked:[],opened:[]}
  const home=path.resolve('home')
  return {records, cfg:{kind,home,platform,programFiles:path.resolve('Program Files'),guide:'guide.md',
    stat: async file=>{records.checked.push(file); return {isFile:()=>present}},
    dialog:{showMessageBox:async (_win,settings)=>{records.settings=settings;return {response:
      typeof response==='function' ? response(settings) : response}}},
    shell:{showItemInFolder:file=>records.opened.push(file),
      openPath:async file=>{records.opened.push(file);return ''},
      openExternal:async url=>records.opened.push(url)}}}
}
test('SD案内を閉じても外部動作はない。BTだけ起動用イメージの場所を出せる',async()=>{
  const {records,cfg}=options('piecar',s=>s.cancelId)
  assert.equal(await showSdWrite(cfg),false)
  assert.deepEqual(records.opened,[])
  assert.equal(records.settings.defaultId,records.settings.cancelId)
  assert.match(records.settings.detail,/FAT32配布データでは起動できません/)
  const bt=options('piecar',2)
  assert.equal(await showSdWrite(bt.cfg),true)
  assert.deepEqual(bt.records.opened,[path.join(cfg.home,'.aidiy/bin/piecar',BT_IMAGE)])
  const absent=options('piecar',s=>s.cancelId,{present:false})
  await showSdWrite(absent.cfg)
  assert.equal(absent.records.settings.buttons.length,3)
  assert.match(absent.records.settings.detail,/未配置/)
})
test('DirectではBTファイルを参照しない。Imagerを開く場合もイメージや媒体は渡さない',async()=>{
  const direct=options('piecar-direct',0)
  assert.equal(await showSdWrite(direct.cfg),true)
  assert.deepEqual(direct.records.checked,[path.join(direct.cfg.home,".aidiy/bin/piecar_direct",DIRECT_DATA_IMAGE)])
  assert.match(direct.records.settings.detail,/Direct専用の起動イメージはまだありません/)
  assert.deepEqual(direct.records.opened,['https://www.raspberrypi.com/software/'])
  const data=options('piecar-direct',2)
  assert.equal(await showSdWrite(data.cfg),true)
  assert.deepEqual(data.records.opened,data.records.checked)
  assert.match(data.records.settings.detail,/配布データであり起動できません/)
  const installed=options('piecar-direct',0,{platform:'win32'})
  assert.equal(await showSdWrite(installed.cfg),true)
  assert.deepEqual(installed.records.opened,[installed.records.checked[1]])
  assert.equal(path.basename(installed.records.opened[0]),'rpi-imager.exe')
})
