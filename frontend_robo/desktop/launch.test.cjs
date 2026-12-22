const {test} = require('node:test')
const assert = require('node:assert/strict')
const {EventEmitter} = require('node:events')
const {spawn,spawnSync} = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const vm = require('node:vm')

function fixture(command,args=[],response={windowShown:true}) {
  const proc={argv:['node','launch',...args],env:{ELECTRON_RUN_AS_NODE:'1',KEEP:'yes'},exitCode:0}
  const logs=[],errors=[]
  let child,options
  const module={exports:{}}
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'launch.cjs'),'utf8'),{
    module,__dirname,process:proc,console:{log:x=>logs.push(x),error:x=>errors.push(x)},
    setTimeout,clearTimeout,
    require(name){
      if (name==='node:child_process') return {spawn(executable,params,opts) {
        options=opts
        child=Object.assign(new EventEmitter(),{connected:true,unref(){this.unreferenced=true},
          disconnect(){this.connected=false;this.emit('disconnect')},kill(){this.killed=true}})
        if (response) queueMicrotask(()=> response instanceof Error ? child.emit('error',response) : child.emit('message',response))
        return child
      }}
      if(name==='node:fs') return {readFileSync:()=> 'electron.exe',statSync:()=>({isFile:()=>true})}
      if(name.endsWith('package.json')) return {version:'44.13.3'}
      return require(name)
    }
  })
  const result=module.exports.launch({command,appDir:'/app',environment:'/runtime',allowDiagnostics:command!=='aidiy_piecar_direct'})
  return {result,proc,logs,errors,get child(){return child},get options(){return options}}
}

for (const command of ['aidiy_tinybit','aidiy_piecar_bt','aidiy_piecar_direct']) {
  test(command+' waits for window, then releases the caller and IPC',async()=>{
    const f=fixture(command,[],null)
    const child=f.child
    assert.equal(f.options.detached,true)
    assert.equal(f.options.windowsHide,false)
    assert.equal(Array.from(f.options.stdio).join(','),'ignore,ignore,ignore,ipc')
    assert.equal(f.options.env.ELECTRON_RUN_AS_NODE,undefined)
    assert.equal(f.options.env.KEEP,'yes')
    assert.equal(child.unreferenced,undefined)
    assert.equal(f.logs.length,0)
    child.emit('message',{windowShown:true})
    await f.result
    assert.equal(child.connected,false)
    assert.equal(child.unreferenced,true)
    assert.equal(child.killed,undefined)
    assert.equal(f.proc.exitCode,0)
    assert.match(f.logs[0],/起動しました/)
  })
}

test('existing instance is successful; startup failure and early exit are not',async()=>{
  const existing=fixture('aidiy_tinybit',[],{alreadyRunning:true})
  await existing.result
  assert.equal(existing.child.unreferenced,true)
  assert.match(existing.logs[0],/すでに起動中/)
  const failed=fixture('aidiy_piecar_bt',[],{launchError:'fixture error'})
  await failed.result
  assert.equal(failed.child.killed,true)
  assert.equal(failed.proc.exitCode,1)
  assert.match(failed.errors[0],/fixture error/)
  const exit=fixture('aidiy_piecar_direct',[],null)
  exit.child.emit('exit',9)
  await exit.result
  assert.equal(exit.proc.exitCode,1)
  assert.match(exit.errors[0],/終了コード: 9/)
  const disconnected=fixture('aidiy_tinybit',[],null)
  disconnected.child.emit('disconnect')
  await disconnected.result
  assert.equal(disconnected.proc.exitCode,1)
})

test('foreground and wait retain the caller; check/help do not start Electron',()=>{
  for (const flag of ['--foreground','--wait']) {
    const f=fixture('aidiy_piecar_direct',[flag],null)
    assert.equal(f.options.stdio,'inherit')
    assert.equal(f.options.detached,undefined)
    f.child.emit('exit',7)
    assert.equal(f.proc.exitCode,7)
    assert.equal(f.child.unreferenced,undefined)
  }
  for (const flag of ['--check','--help']) {
    const f=fixture('aidiy_piecar_direct',[flag])
    assert.equal(f.child,undefined)
    assert.equal(f.proc.exitCode,0)
  }
})

test('real child process outlives caller after ready (no actual Electron/radio)',{skip:process.platform==='win32'},async()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'robo-launch-'))
  const marker=path.join(folder,'finished')
  const stop=path.join(folder,'stop')
  const runtime=path.join(folder,'node_modules/electron')
  const executable=path.join(runtime,'dist','electron')
  fs.mkdirSync(path.dirname(executable),{recursive:true})
  fs.writeFileSync(path.join(runtime,'path.txt'),'electron')
  fs.writeFileSync(executable,`#!/usr/bin/env node
const fs=require('node:fs');
const stop=${JSON.stringify(stop)},marker=${JSON.stringify(marker)};
process.send?.({windowShown:true});
const started=Date.now();
const timer=setInterval(()=>{if(fs.existsSync(stop)||Date.now()-started>3000){clearInterval(timer);if(fs.existsSync(stop))fs.writeFileSync(marker,'ok');}},20);
`,{mode:0o755})
  const entry=path.join(folder,'entry.cjs')
  fs.writeFileSync(entry,`require(${JSON.stringify(path.join(__dirname,'launch.cjs'))}).launch({command:'aidiy_tinybit',appDir:__dirname,environment:__dirname,appFiles:[]})`)
  try {
    const out=spawnSync(process.execPath,[entry],{timeout:2000,encoding:'utf8'})
    assert.equal(out.status,0,out.stderr)
    assert.match(out.stdout,/起動しました/)
    assert.equal(fs.existsSync(marker),false)
    fs.writeFileSync(stop,'')
    for(let i=0;i<50&&!fs.existsSync(marker);i++) await new Promise(resolve=>setTimeout(resolve,20))
    assert.equal(fs.readFileSync(marker,'utf8'),'ok')
  } finally {
    fs.writeFileSync(stop,'')
    fs.rmSync(folder,{force:true,recursive:true})
  }
})
