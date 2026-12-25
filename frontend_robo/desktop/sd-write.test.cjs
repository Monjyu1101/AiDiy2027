const {test} = require('node:test')
const assert = require('node:assert/strict')
const {createSdWriter} = require('./sd-write.cjs')

function setup(kind = 'piecar', options = {}) {
  const product = kind === 'piecar' ? 'piecar_bt' : 'piecar_wifi'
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
      return args[0]==='write-setup-drive' && !records.missingSetup ?
        {done:true,configured:true,drive:records.ack ?? true} : {done:true}
    },...options})
  return {writer,records,data,product}
}

for (const kind of ['piecar','piecar-wifi']) {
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
    assert.match(prompt.detail,/車両ブート時に少し車輪が動きます。.*接続時は車輪を停止したまま、前方距離計が左、右、中央/)
    if(kind==='piecar-wifi') assert.match(prompt.detail,/ペアリング.*認証情報/)
    records.response=1
    const writing=writer.write(key)
    assert.equal(await writer.write(key),false)
    assert.equal(await writer.list(),false)
    assert.deepEqual(await writing,kind === 'piecar-wifi' ? {done:true,configured:true,drive:true} : {done:true})
    assert.deepEqual(records.progress,[['PieCarSD進捗',{phase:'write',percent:53}]])
    assert.equal(records.bars.at(-1),-1)
    assert.equal(writer.writing,false)
    assert.equal(await writer.write(key),false)
    assert.deepEqual(records.args[1],[kind === 'piecar-wifi' ? 'write-setup-drive' : 'write',product,data.cards[0].id,data.sha])
    assert.equal(records.args.length,2)
  })
}

test('Direct は一度の消去確認でこのPCとのペアリング設定と実車の手動走行を準備する',async()=>{
  const {writer,records}=setup('piecar-wifi')
  records.response=1
  const list=await writer.list()
  assert.match(list.note,/このPC.*ペアリング.*日本.*チャンネル自動.*実車.*手動走行.*車両ブート時に少し車輪が動きます。微動が止まってから接続してください。接続時は車輪を停止/)
  assert.doesNotMatch(list.note,/模擬|イメージのみ/)
  assert.deepEqual(await writer.write(list.cards[0].key),{done:true,configured:true,drive:true})
  assert.equal(records.args[1][0],'write-setup-drive')
  assert.equal(records.prompts.length,1)
  const [prompt]=records.prompts
  assert.deepEqual(prompt.buttons,['キャンセル','消去して書き込む'])
  assert.equal(prompt.defaultId,0)
  assert.equal(prompt.cancelId,0)
  assert.match(prompt.detail,/全パーティション.*元に戻せません/)
  assert.match(prompt.detail,/認証情報.*退避/)
  assert.match(prompt.detail,/手動走行.*車両ブート時に少し車輪が動きます。微動が止まってから接続してください。接続時は車輪を停止/)
  assert.match(prompt.detail,/タイヤから手や配線を離して/)
})

test('Direct は初回設定の未完了や実車設定の不一致を成功にしない',async()=>{
  for (const result of [{missingSetup:true},{ack:false}]) {
    const {writer,records}=setup('piecar-wifi')
    Object.assign(records,result,{response:1})
    assert.match((await writer.write((await writer.list()).cards[0].key)).error,/初回設定の完了/)
    assert.deepEqual(records.args.map(([op])=>op),['list','write-setup-drive'])
  }
})

test('BT も Direct も確認以外の応答では書き込まない',async()=>{
  for (const kind of ['piecar','piecar-wifi']) {
    for (const response of [2,3,-1]) {
      const {writer,records}=setup(kind)
      records.response=response
      assert.deepEqual(await writer.write((await writer.list()).cards[0].key),{cancelled:true})
      assert.equal(records.args.length,1)
    }
  }
})

test('一覧更新・接続開始・照合不良では書き込みを行わない', async()=>{
  const {writer,records,data} = setup('piecar-wifi')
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
  data.image='piecar_wifi.img'
  data.error='piecar_wifi.img を確認できません。frontend_robo/piecar_wifi で python _build.py を実行してください。'
  assert.equal((await writer.list()).error,data.error)
  data.error='プロトコルが一致しません。frontend_robo で python _build.py --target piecar-wifi を実行してください。'
  assert.equal((await writer.list()).error,data.error)
  assert.equal(await writer.write(second.cards[0].key),false)
  delete data.error
  data.sha=''
  assert.match((await writer.list()).error,/_build\.py --check/)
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
  const direct=setup('piecar-wifi',{platform:'linux'})
  assert.equal(await direct.writer.list(),false)
  assert.deepEqual(direct.records.prompts[0].buttons,['閉じる'])
  assert.match(direct.records.prompts[0].message,/Windows PC/)
  assert.equal(direct.records.opened.length,0)
  assert.equal(direct.records.args.length,0)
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
