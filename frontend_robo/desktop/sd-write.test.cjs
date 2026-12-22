const {test} = require('node:test')
const assert = require('node:assert/strict')
const {createSdWriter} = require('./sd-write.cjs')

function setup(kind = 'piecar', options = {}) {
  const product = kind === 'piecar' ? 'piecar_bt' : 'piecar_direct'
  const records = {args:[], prompts:[], progress:[], bars:[], opened:[], allowed:true}
  const data = {image:product+'.img', bytes:2818572288, sha:'a'.repeat(64),
    cards:[{id:'b'.repeat(64), drives:'E: bootfs', number:2, name:'USB SD Reader', bytes:32227983360},
      {id:'c'.repeat(64), drives:'F: old / G: data', number:3, name:'SD', bytes:32*1024**2}]}
  const writer = createSdWriter({kind,platform:'win32',environment:'local',
    canPrepare:()=>records.allowed, send:(...a)=>records.progress.push(a),
    win:{isDestroyed:()=>false,setProgressBar:n=>records.bars.push(n)},
    dialog:{showMessageBox:async (win, settings)=>{
      records.prompts.push(settings)
      return {response:records.response ?? settings.cancelId}
    }},
    shell:{openExternal:async url=>records.opened.push(url)},
    run:async (env,args,progress)=>{
      assert.equal(env,'local')
      records.args.push(args)
      if (args[0]==='list') return data
      assert.equal(writer.writing,true)
      progress({phase:'write',percent:53})
      if (records.fail) throw Error('読み戻し失敗')
      return {done:true}
    },...options})
  return {writer,records,data,product}
}

for (const kind of ['piecar','piecar-direct']) {
  test(kind+' は自機種の最新版を固定し、選択したカードだけを書き込み・照合する',async()=>{
    const {writer,records,data,product} = setup(kind)
    const list = await writer.list()
    assert.equal(list.image,product+'.img')
    assert.equal(list.size,'2.82 GB')
    assert.deepEqual(records.args,[['list',product]])
    assert.equal(list.cards[0].size,'32.23 GB')
    assert.equal(list.cards[1].small,true)
    assert.ok(!JSON.stringify(list).includes(data.cards[0].id))
    assert.ok(!JSON.stringify(list).includes(data.sha))
    for (const key of [undefined,null,'E:','test.img',2,'\\\\.\\PhysicalDrive2',data.cards[0].id,list.cards[1].key]) {
      assert.equal(await writer.write(key),false)
    }
    assert.equal(records.prompts.length,0)
    const {key} = list.cards[0]
    assert.deepEqual(await writer.write(key),{cancelled:true})
    assert.equal(records.args.length,1)
    const prompt = records.prompts[0]
    assert.equal(prompt.defaultId,prompt.cancelId)
    assert.match(prompt.message,/E: bootfs.*カード全体を消去/)
    assert.match(prompt.detail,/ディスク 2.*USB SD Reader.*32\.23 GB/)
    assert.ok(prompt.detail.includes(product+'.img'))
    assert.match(prompt.detail,kind==='piecar'?/車輪を浮かせて/ : /初回設定/)
    records.response=1
    const writing=writer.write(key)
    assert.equal(await writer.write(key),false)
    assert.equal(await writer.list(),false)
    assert.deepEqual(await writing,{done:true})
    assert.deepEqual(records.progress,[['PieCarSD進捗',{phase:'write',percent:53}]])
    assert.equal(records.bars.at(-1),-1)
    assert.equal(writer.writing,false)
    assert.equal(await writer.write(key),false)
    assert.deepEqual(records.args[1],['write',product,data.cards[0].id,data.sha])
    assert.equal(records.args.length,2)
  })
}

test('一覧更新・接続開始・照合不良では書き込みを行わない', async()=>{
  const {writer,records,data} = setup('piecar-direct')
  const first = await writer.list()
  const second = await writer.list()
  assert.equal(await writer.write(first.cards[0].key),false)
  records.response=1
  const confirming=writer.write(second.cards[0].key)
  records.allowed=false
  assert.deepEqual(await confirming,{cancelled:true})
  assert.equal(await writer.list(),false)
  assert.equal(await writer.write(second.cards[0].key),false)
  records.allowed=true
  data.image='piecar_bt.img'
  assert.match((await writer.list()).error,/確認できません/)
  data.image='piecar_direct.img'
  data.error='イメージがありません'
  assert.match((await writer.list()).error,/piecar_direct.*_build\.py/)
  delete data.error
  data.sha=''
  assert.match((await writer.list()).error,/_build\.py/)
  assert.ok(records.args.every(([op])=>op==='list'))
})

test('読み戻しエラーは失敗として返す。再試行は一覧の更新から', async()=>{
  const {writer,records} = setup()
  records.response=1
  records.fail=true
  const list=await writer.list()
  assert.deepEqual(await writer.write(list.cards[0].key),{error:'読み戻し失敗'})
  assert.equal(writer.writing,false)
  assert.equal(await writer.write(list.cards[0].key),false)
  assert.equal((await writer.list()).cards.length,2)
})

test('Windows 以外では手動手順。選択なし・未対応製品では書き込まない',async()=>{
  const {writer,records}=setup('piecar',{platform:'linux'})
  assert.equal(await writer.list(),false)
  assert.equal(await writer.write('anything'),false)
  assert.deepEqual(records.opened,[])
  assert.match(records.prompts[0].detail,/piecar_bt\/piecar_bt\.img/)
  records.response=0
  await writer.list()
  assert.deepEqual(records.opened,['https://www.raspberrypi.com/software/'])
  assert.deepEqual(records.args,[])
  assert.throws(()=>setup('tinybit'))
})
