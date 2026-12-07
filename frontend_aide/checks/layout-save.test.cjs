// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {mkdtempSync,rmSync,readFileSync,writeFileSync,symlinkSync}=require('node:fs');
const {tmpdir}=require('node:os'),{join}=require('node:path');
const {onScreen,applyPlacement,validate,readLayout,writeLayout,createLayoutManager}=require('../デスクトップ/配置保存.cjs');
const {windowBounds}=require('../デスクトップ/window-layout.cjs');
const rect={x:20,y:30,width:400,height:600},initial={x:60,y:70,width:480,height:650};
const renderer=()=>({version:1,viewMode:'3d',navigation:[],space:{explorer:{},viewers:[]}});
const snapshot=()=>({version:1,aide:{bounds:rect,maximized:false},panels:[{kind:'code',bounds:rect,maximized:false}],renderer:renderer()});
function fixture(extra={}){
 const windows=new Map(),owner={kind:'aide',revision:0,pending:new Map()},state={active:true,mode:'online',startedAt:1,project:{path:'/project'}},written=[];
 let saved=snapshot(),manager,gate,avatar=false,captured=renderer(),restored={panels:[]},opening,readError,avatarCapture={windows:[{role:'core',bounds:rect}]},vr=false;
 const screen={getAllDisplays:()=>[{workArea:{x:0,y:0,width:1920,height:1080}}],getDisplayNearestPoint:()=>({workArea:{x:0,y:0,width:1920,height:1080}}),getCursorScreenPoint:()=>({x:100,y:100})};
 function window(record,rectangle=initial){const win=new EventEmitter();Object.assign(win,{rectangle:{...rectangle},isDestroyed:()=>!!win.dead,getBounds:()=>({...win.rectangle}),getNormalBounds:()=>({...win.rectangle}),isMaximized:()=>!!win.maximized,isMinimized:()=>false,unmaximize(){win.maximized=false;},maximize(){win.maximized=true;},setBounds(value){win.rectangle={...value};(win.moves||=[]).push({...value,count:windows.size});},destroy(){win.dead=true;windows.delete(win.webContents);win.emit('closed');},webContents:{send(channel,value){if(channel==='development:layout-request')queueMicrotask(()=>manager.reply({record:owner},{requestId:value.requestId,ok:true,result:value.action==='capture'?captured:restored}));}}});record.window=win;windows.set(win.webContents,record);return record;}
 window(owner);const add=(kind='code',more={})=>window({kind,owner,linkKey:'online:1',...more});
 manager=createLayoutManager({windows,screen,trustedEvent:event=>event.record,readState:async()=>structuredClone(state),sessionKey:s=>s.active?s.mode+':'+s.startedAt:'',allDisplays:{isActive:()=>vr},avatarLauncher:{active:()=>avatar,capture:async()=>avatarCapture,restore:async()=>({ok:true})},
 read:()=>{if(readError)throw readError;return structuredClone(saved);},write:(_project,value,guard)=>{guard();written.push(value);saved=structuredClone(value);},
 openNative:async(_event,panels)=>{opening=(opening||0)+1;if(gate)await gate;return panels.map(p=>add(p.kind,p.kind==='task'?{taskView:p.view}:{}));},timeout:100,stepDelay:0,moveDuration:0,browserURL:record=>record.url,...extra});
 return{manager,owner,state,windows,screen,add,fill:()=>[add(),add(),add()],written,run:action=>manager.handle({record:owner},action),save:value=>saved=value,gate:value=>gate=value,get opening(){return opening||0;},avatar:value=>avatar=value,capture:value=>captured=value,restore:value=>restored=value,readError:value=>readError=value,avatarCapture:value=>avatarCapture=value,vr:value=>vr=value};
}
test('screen coverage accepts negative/adjacent monitors and rejects removed screens, clipped bounds and gaps',()=>{
 const areas=[{x:-1920,y:0,width:1920,height:1080},{x:0,y:0,width:1920,height:1080}];
 assert.equal(onScreen({x:-200,y:20,width:400,height:500},areas),true);
 assert.equal(onScreen({x:-1900,y:20,width:400,height:500},areas.slice(1)),false);
 assert.equal(onScreen({x:1700,y:20,width:400,height:500},areas),false);
 assert.equal(onScreen({x:-100,y:20,width:300,height:500},[{x:-1920,y:0,width:1820,height:1080},areas[1]]),false);
});
test('offscreen saved child keeps initial placement, onscreen restores exact normal and maximized bounds, AIDE uses initial position',()=>{
 const f=fixture(),child=f.add();const out={x:4000,y:0,width:400,height:600};
 assert.equal(applyPlacement(child,{bounds:out,maximized:true},f.screen),false);assert.deepEqual(child.window.getBounds(),initial);assert.equal(child.window.isMaximized(),false);
 assert.equal(applyPlacement(child,{bounds:rect,maximized:true},f.screen),true);assert.deepEqual(child.window.getBounds(),rect);assert.equal(child.window.isMaximized(),true);
 f.owner.window.setBounds(out);applyPlacement(f.owner,{bounds:out,maximized:true},f.screen);assert.equal(onScreen(f.owner.window.getBounds(),f.screen.getAllDisplays().map(d=>d.workArea)),true);assert.notDeepEqual(f.owner.window.getBounds(),out);
});
test('Term restores saved size instead of replacing it with the new 600×400 default',()=>{
 const f=fixture(),child=f.add('term');
 const area={x:0,y:0,width:1920,height:1080};
 const defaults=windowBounds('term',area);
 assert.equal(defaults.width,600);assert.equal(defaults.height,400);
 child.window.setBounds(defaults);
 const saved={x:80,y:100,width:850,height:500};
 assert.equal(applyPlacement(child,{bounds:saved,maximized:false},f.screen),true);
 assert.deepEqual(child.window.getBounds(),saved);
 child.window.setBounds(defaults);
 assert.equal(applyPlacement(child,{bounds:{...saved,x:4000},maximized:false},f.screen),false);
 assert.deepEqual(child.window.getBounds(),defaults);
});
test('project layout round trips atomically, isolates projects and does not persist unknown data',()=>{
 const root=mkdtempSync(join(tmpdir(),'aidiy-layout-'));
 try{const value=snapshot();value.token='secret';value.panels[0].url='http://sensitive.invalid';writeLayout(root,value);assert.deepEqual(readLayout(root),snapshot());assert.equal(readLayout(join(root,'other')),null);const filename=join(root,'_AIDIY/aidiy_aide/window-layout.json');assert.doesNotMatch(readFileSync(filename,'utf8'),/secret|sensitive/);assert.throws(()=>writeLayout(root,value,()=>{throw Error('session changed');}),/session changed/);assert.deepEqual(readLayout(root),snapshot());writeFileSync(filename,'broken');assert.throws(()=>readLayout(root),/読み込めません/);}finally{rmSync(root,{recursive:true,force:true});}
});
test('layout storage rejects symlinked private folders and invalid/unbounded values',()=>{
 const root=mkdtempSync(join(tmpdir(),'aidiy-layout-')),other=mkdtempSync(join(tmpdir(),'aidiy-layout-other-'));
 try{
  // 権限なしでも作れる Windows のジャンクションでディレクトリリンクを検証する。
  symlinkSync(other,join(root,'_AIDIY'),process.platform==='win32'?'junction':'dir');
  assert.throws(()=>writeLayout(root,snapshot()),/リンク/);
 }finally{rmSync(root,{recursive:true,force:true});rmSync(other,{recursive:true,force:true});}
 for(const value of [{}, {...snapshot(),version:2},{...snapshot(),panels:[{kind:'shell',bounds:rect}]},{...snapshot(),aide:{bounds:{...rect,width:Infinity}}},{...snapshot(),panels:Array(101).fill(snapshot().panels[0])}])assert.throws(()=>validate(value));
});
test('Save captures AIDE and owned panels, omits unrelated applications and Task editor data',async()=>{
 const f=fixture();f.fill();f.add('task',{taskView:'dialog',taskPayload:{token:'secret'}});f.add('team',{owner:undefined});
 assert.equal((await f.run('state')).count,3);assert.equal((await f.run('save')).ok,true);assert.deepEqual(f.written[0].panels.map(p=>p.kind),['code','code','code']);assert.deepEqual(f.written[0].aide.bounds,initial);
});
test('Load restores each saved native window and refuses repeat or simultaneous loads',async()=>{
 const f=fixture();let release;f.gate(new Promise(resolve=>release=resolve));const first=f.run('load');await new Promise(resolve=>setImmediate(resolve));assert.equal((await f.run('load')).ok,false);release();assert.equal((await first).ok,true);assert.deepEqual(f.owner.window.getBounds(),rect);assert.equal(f.opening,1);assert.equal((await f.run('load')).ok,false);assert.equal(f.opening,1);
 const child=[...f.windows.values()].find(r=>r.owner===f.owner);assert.deepEqual(child.window.getBounds(),rect);
});
test('empty/missing layouts and offline/foreign requests are rejected without starting apps',async()=>{
 const f=fixture();assert.equal((await f.run('save')).ok,false);f.save(null);assert.equal((await f.run('load')).ok,false);f.state.mode='offline';assert.equal((await f.run('load')).ok,false);assert.equal((await f.manager.handle({record:f.add()},'save')).ok,false);assert.equal(f.opening,0);
});
test('end-session during native restore stops later launches and renderer restore',async()=>{
 const f=fixture();f.save({...snapshot(),panels:[snapshot().panels[0],{kind:'term',bounds:rect}]});let release;f.gate(new Promise(resolve=>release=resolve));const loading=f.run('load');await new Promise(resolve=>setImmediate(resolve));f.owner.revision++;f.state.active=false;release();assert.equal((await loading).ok,false);assert.equal(f.opening,1);
});
test('Save rejects late renderer result after session/project switches without overwriting layout',async()=>{
 const f=fixture();f.fill();f.owner.window.webContents.send=(_channel,value)=>{f.state.project.path='/other';f.manager.reply({record:f.owner},{requestId:value.requestId,ok:true,result:renderer()});};
 assert.equal((await f.run('save')).ok,false);assert.equal(f.written.length,0);
});
test('renderer replies are bound to the trusted AIDE and timeout cannot save partial data',async()=>{
 const f=fixture();f.fill();f.owner.window.webContents.send=(_channel,value)=>f.manager.reply({record:{kind:'aide'}},{requestId:value.requestId,ok:true,result:renderer()});assert.match((await f.run('save')).error,/タイムアウト/);assert.equal(f.written.length,0);
});
test('DOM restored names map to native bounds and Avatar participates in count/capture',async()=>{
 const f=fixture(),value=snapshot();value.panels=[{kind:'panel-navigation',name:'previous',bounds:rect}];value.renderer.navigation=[{name:'previous'}];f.save(value);
 f.owner.window.webContents.send=(_channel,request)=>{const child=f.add('panel-navigation',{name:'next'});f.manager.reply({record:f.owner},{requestId:request.requestId,ok:true,result:{panels:[{previousName:'previous',name:'next'}]}});};
 assert.equal((await f.run('load')).ok,true);assert.deepEqual([...f.windows.values()].find(r=>r.name==='next').window.getBounds(),rect);
 const g=fixture();g.avatar(true);g.add();g.add();assert.equal((await g.run('state')).count,3);assert.equal((await g.run('save')).ok,true);assert.equal(g.written[0].avatar.windows[0].role,'core');
});

test('SVとLDはCode／Naviの連携オン・オフをそれぞれの復元先に対応させる',async()=>{
 const links=[];
 const f=fixture({captureHubLink:record=>record.linkFixture===true,restoreHubLink:async(record,linked,guard)=>{
  guard();links.push([record.kind,record.name,linked,{...record.window.getBounds()}]);
 }});
 const nav=f.add('panel-navigation',{name:'navi-before',linkFixture:true}),on=f.add('code',{name:'code-on',linkFixture:true}),
  off=f.add('code',{name:'code-off'}),hub=f.add('hub',{linkFixture:true});
 f.capture({...renderer(),navigation:[{name:'navi-before',code:true}]});
 assert.equal((await f.run('save')).ok,true);
 const value=f.written[0];
 assert.deepEqual(value.panels.map(p=>[p.kind,p.hubLinked]),[['panel-navigation',true],['code',true],['code',false],['hub',undefined]]);
 assert.deepEqual(validate(value),value);
 assert.throws(()=>validate({...value,panels:[{kind:'code',bounds:rect,hubLinked:'yes'}]}),/連携状態/);
 for(const r of [nav,on,off,hub])r.window.destroy();
 f.owner.window.webContents.send=(_channel,request)=>{
  const panels=request.payload?.navigation.length?[{previousName:'navi-before',name:'navi-after'}]:[];
  if(panels.length)f.add('panel-navigation',{name:'navi-after'});
  f.manager.reply({record:f.owner},{requestId:request.requestId,ok:true,result:{panels}});
 };
 assert.equal((await f.run('load')).ok,true);
 assert.deepEqual(links,[['panel-navigation','navi-after',true,initial],['code',undefined,true,initial],['code',undefined,false,initial]]);
});
test('corrupt stored layout still reports children so Save can repair it',async()=>{
 const f=fixture();f.fill();f.readError(Error('broken'));const state=await f.run('state');assert.equal(state.ok,true);assert.equal(state.count,3);assert.equal(state.saved,false);assert.equal((await f.run('save')).ok,true);
});
test('owned Avatar capture failure preserves the last saved layout',async()=>{
 const f=fixture();f.avatar(true);f.add();f.add();f.avatarCapture(null);assert.equal((await f.run('save')).ok,false);assert.equal(f.written.length,0);
});
test('VR starting while capture is pending cannot save virtual desktop bounds',async()=>{
 const f=fixture();f.fill();f.owner.window.webContents.send=(_channel,value)=>{f.vr(true);f.manager.reply({record:f.owner},{requestId:value.requestId,ok:true,result:renderer()});};assert.match((await f.run('save')).error,/VR/);assert.equal(f.written.length,0);
});
test('ending the AIDE session cancels renderer wait and releases the operation lock immediately',async()=>{
 const f=fixture();f.fill();let request;f.owner.window.webContents.send=(_channel,value)=>request=value;const saving=f.run('save');await new Promise(resolve=>setImmediate(resolve));assert.ok(request);f.owner.revision++;f.manager.invalidate(f.owner);assert.equal((await saving).ok,false);assert.equal((await f.run('state')).busy,false);assert.equal(f.written.length,0);
});

test('Save requires three owned panels and never counts the AIDE or unrelated apps',async()=>{
 const f=fixture();f.add('team',{owner:undefined});
 for(let n=0;n<3;n++){assert.equal((await f.run('state')).count,n);assert.equal((await f.run('save')).ok,false);f.add();}
 assert.equal((await f.run('save')).ok,true);assert.equal(f.written.length,1);
});

test('Load applies the AIDE position and normal size before child launch, including saved maximized state',async()=>{
 const f=fixture(),value=snapshot(),saved={x:300,y:120,width:950,height:800};
 value.aide={bounds:saved,maximized:true};f.save(value);let release;f.gate(new Promise(resolve=>release=resolve));
 const loading=f.run('load');await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.opening,1);assert.deepEqual(f.owner.window.getBounds(),saved);assert.equal(f.owner.window.isMaximized(),true);
 release();assert.equal((await loading).ok,true);assert.deepEqual(f.owner.window.getBounds(),saved);
});
test('Load uses the exact existing initial AIDE placement when its saved display is gone',async()=>{
 const f=fixture(),value=snapshot();value.aide={bounds:{x:-1800,y:50,width:1000,height:800},maximized:true};f.save(value);
 const expected=windowBounds('aide',f.screen.getDisplayNearestPoint(f.screen.getCursorScreenPoint()).workArea);
 assert.equal((await f.run('load')).ok,true);assert.deepEqual(f.owner.window.getBounds(),expected);assert.equal(f.owner.window.isMaximized(),false);
});
test('Load opens panels in the + menu order and moves them only after every panel is open',async()=>{
 const f=fixture(),far={x:900,y:300,width:800,height:500};
 f.save({...snapshot(),panels:[{kind:'cpu',bounds:rect,maximized:false},{kind:'code',bounds:far,maximized:false},{kind:'viewer',path:'a.txt',bounds:rect,maximized:false},{kind:'browser',bounds:rect,maximized:false},{kind:'term',bounds:rect,maximized:false}]});
 assert.equal((await f.run('load')).ok,true);
 const children=[...f.windows.values()].filter(record=>record.owner===f.owner);
 assert.deepEqual(children.map(record=>record.kind),['viewer','term','browser','code','cpu']);
 for(const child of children)assert.ok(child.window.moves.every(move=>move.count===f.windows.size),child.kind);
 assert.deepEqual(children.find(record=>record.kind==='code').window.getBounds(),far);
 assert.deepEqual(children.find(record=>record.kind==='cpu').window.getBounds(),rect);
});
test('Load moves position and size together in 20 steps, so farther windows take larger steps',async()=>{
 const f=fixture(),far={x:860,y:270,width:880,height:750};
 f.save({...snapshot(),aide:{bounds:far,maximized:false},panels:[{kind:'code',bounds:far,maximized:false},{kind:'hub',bounds:far,maximized:false},{kind:'term',bounds:{...initial,x:initial.x+40},maximized:false}]});
 assert.equal((await f.run('load')).ok,true);
 const moves=kind=>[...f.windows.values()].find(record=>record.kind===kind).window.moves;
 for(const kind of ['aide','code','hub']){
  const list=moves(kind);assert.equal(list.length,20,kind);
  assert.deepEqual({x:list[0].x,y:list[0].y,width:list[0].width,height:list[0].height},{x:100,y:80,width:500,height:655});
  assert.deepEqual({...list[19],count:undefined},{...far,count:undefined});
 }
 const near=moves('term');assert.equal(near.length,20);assert.equal(near[0].x-initial.x,2);assert.equal(moves('code')[0].x-initial.x,40);
});
test('Save writes panels in the order Load opens them, keeping same-kind panels in opened order',async()=>{
 const f=fixture();
 f.add('cpu');f.add('viewer',{viewerPath:'b.txt'});f.add('code');f.add('panel-navigation',{name:'navi-1'});f.add('viewer',{viewerPath:'a.txt'});f.add('term');f.add('explorer',{name:'explorer-1'});
 assert.equal((await f.run('save')).ok,true);
 assert.deepEqual(f.written[0].panels.map(panel=>panel.kind),['explorer','viewer','viewer','term','panel-navigation','code','cpu']);
 assert.deepEqual(f.written[0].panels.filter(panel=>panel.kind==='viewer').map(panel=>panel.path),['b.txt','a.txt']);
});
test('Save keeps the Browser URL and the Navi Code switch, and Load passes the URL back to the Browser',async()=>{
 const f=fixture();f.add('browser',{url:'http://127.0.0.1:8090/page?x=1'});f.add('browser',{url:'about:blank'});f.add('code',{url:'http://sensitive.invalid'});
 f.capture({version:1,viewMode:'3d',navigation:[{name:'navi-a',code:true},{name:'navi-b',code:false,goal:'secret'}],space:{explorer:{},viewers:[]}});
 assert.equal((await f.run('save')).ok,true);
 assert.deepEqual(f.written[0].panels.map(panel=>[panel.kind,panel.url]),[['browser','http://127.0.0.1:8090/page?x=1'],['browser',undefined],['code',undefined]]);
 assert.deepEqual(f.written[0].renderer.navigation,[{name:'navi-a',code:true},{name:'navi-b'}]);
 assert.deepEqual(validate(f.written[0]),f.written[0]);
 assert.throws(()=>validate({...snapshot(),panels:[{kind:'browser',bounds:rect,url:5}]}));
});


test('Browser Load allows exactly 10px at each horizontal edge while keeping its header visible',()=>{
 const f=fixture();
 for(const target of [
  {x:-10,y:0,width:1940,height:1200},
  {x:-10,y:980,width:900,height:1200},
  {x:1030,y:0,width:900,height:1200},
 ]){
  const browser=f.add('browser');
  assert.equal(applyPlacement(browser,{bounds:target},f.screen),true);
  assert.deepEqual(browser.window.getBounds(),target);
 }
 for(const target of [
  {x:-11,y:0,width:1940,height:1200},
  {x:-10,y:0,width:1941,height:1200},
  {x:-10,y:-1,width:1940,height:1200},
  {x:-10,y:981,width:1940,height:1200},
  {x:4000,y:0,width:900,height:1200},
 ]){
  const browser=f.add('browser');
  assert.equal(applyPlacement(browser,{bounds:target,maximized:true},f.screen),false);
  assert.deepEqual(browser.window.getBounds(),initial);
  assert.equal(browser.window.isMaximized(),false);
 }
 for(const kind of ['code','live','term','cpu','task','team','viewer','explorer','panel-navigation']){
  const panel=f.add(kind);
  assert.equal(applyPlacement(panel,{bounds:{x:-1,y:0,width:900,height:600}},f.screen),false,kind);
  assert.deepEqual(panel.window.getBounds(),initial);
 }
});

test('Browser header coverage preserves adjacent negative monitors and rejects gaps or removed displays',()=>{
 const f=fixture(),left={x:-1920,y:0,width:1920,height:1080},right={x:0,y:0,width:1920,height:1080};
 const restore=(target,areas)=>{
  f.screen.getAllDisplays=()=>areas.map(workArea=>({workArea}));
  return applyPlacement(f.add('browser'),{bounds:target},f.screen);
 };
 assert.equal(restore({x:-1930,y:0,width:3860,height:1500},[left,right]),true);
 assert.equal(restore({x:-1931,y:0,width:3860,height:1500},[left,right]),false);
 assert.equal(restore({x:-200,y:0,width:400,height:1500},[left,right]),true);
 assert.equal(restore({x:-200,y:0,width:400,height:1500},[{...left,width:1919},right]),false);
 assert.equal(restore({x:-200,y:0,width:400,height:1500},[left,{...right,y:1}]),false);
 assert.equal(restore({x:-1930,y:0,width:1940,height:1500},[right]),false);
});

test('Load glides Browser to accepted saved FHD bounds and keeps rejected Browser at its initial position',async()=>{
 for(const [x,accepted] of [[-10,true],[-11,false]]){
  const f=fixture(),target={x,y:0,width:1940,height:1200};
  f.save({...snapshot(),panels:[{kind:'browser',bounds:target,maximized:false}]});
  assert.equal((await f.run('load')).ok,true);
  const browser=[...f.windows.values()].find(record=>record.kind==='browser');
  assert.deepEqual(browser.window.getBounds(),accepted?target:initial);
  assert.equal(!!browser.window.moves?.length,accepted);
 }
});

test('AIDE collapsed bounds cannot be saved/restored and layout work advertises its native guard',async()=>{
 const f=fixture();f.owner.panelCollapsed=true;
 assert.equal((await f.run('load')).ok,false);assert.equal((await f.run('save')).ok,false);assert.equal(f.opening,0);
 assert.equal((await f.run('state')).ok,true);f.owner.panelCollapsed=false;
 let release;f.gate(new Promise(resolve=>release=resolve));const loading=f.run('load');
 assert.equal(f.owner.layoutBusy,true);release();assert.equal((await loading).ok,true);assert.equal(f.owner.layoutBusy,false);
});

test('fold flags validate without changing old v1 snapshots',()=>{
 assert.deepEqual(validate(snapshot()),snapshot());
 for(const collapsed of [true,false]){const value=snapshot();value.panels[0].collapsed=collapsed;assert.equal(validate(value).panels[0].collapsed,collapsed);}
 const invalid=snapshot();invalid.panels[0].collapsed='true';assert.throws(()=>validate(invalid),/折りたたみ/);
 const routes=snapshot();routes.renderer.space.explorer.routesExpanded=true;assert.equal(validate(routes).renderer.space.explorer.routesExpanded,true);
 routes.renderer.space.explorer.routesExpanded='false';assert.throws(()=>validate(routes),/軌跡バー/);
});
test('SV captures expanded bounds instead of title height and preserves per-panel fold state',async()=>{
 const f=fixture({captureCollapse:record=>record.panelCollapsed?{bounds:rect,maximized:true,collapsed:true}:null});
 const [first]=f.fill();first.panelCollapsed=true;first.window.rectangle.height=31;
 assert.equal((await f.run('save')).ok,true);
 assert.deepEqual(f.written[0].panels[0],{kind:'code',bounds:rect,maximized:true,collapsed:true,hubLinked:false});
 assert.equal(f.written[0].panels[1].collapsed,false);
});
test('SV during animation rejects rather than overwrites a good layout',async()=>{
 const f=fixture({captureCollapse:record=>{if(record.kind==='code')throw Error('パネルの開閉完了をお待ちください。');return null;}});f.fill();
 const result=await f.run('save');assert.equal(result.ok,false);assert.match(result.error,/開閉完了/);assert.equal(f.written.length,0);assert.equal(f.owner.layoutBusy,false);
});
test('LD applies expanded placement before collapse, preserves legacy expanded windows, reports failures',async()=>{
 const calls=[];const f=fixture({restoreCollapse:async(record,value)=>{calls.push({kind:record.kind,value,bounds:record.window.getBounds(),locked:record.layoutRestoringFold});return{ok:record.kind!=='live'};}});
 const value=snapshot();value.panels=[{kind:'code',bounds:rect,maximized:false,collapsed:true},{kind:'term',bounds:rect,maximized:false},{kind:'live',bounds:rect,maximized:false,collapsed:true}];f.save(value);
 const result=await f.run('load');assert.equal(result.ok,false);assert.match(result.error,/live.*折りたたみ/);assert.equal(result.restored,3);
 assert.deepEqual(calls.map(v=>v.kind),['code','live']);for(const call of calls){assert.deepEqual(call.bounds,rect);assert.equal(call.locked,true);assert.equal(call.value,true);}
 for(const record of f.windows.values())assert.ok(!record.layoutRestoringFold);
});

test('Browser旧保存の小さい通常寸法を最小寸法へ広げてから復元する',()=>{
 const f=fixture(),browser=f.add('browser');
 browser.window.getMinimumSize=()=>[800,400];
 assert.equal(applyPlacement(browser,{bounds:{x:0,y:0,width:600,height:300}},f.screen),true);
 assert.deepEqual(browser.window.getBounds(),{x:0,y:0,width:800,height:400});
 browser.window.getMinimumSize=()=>[624,344];
 assert.equal(applyPlacement(browser,{bounds:{x:0,y:0,width:400,height:200}},f.screen),true);
 assert.deepEqual(browser.window.getBounds(),{x:0,y:0,width:624,height:344});
});

test('project Save file keeps explicit Avatar panels, accepts legacy geometry and rejects unknown roles',()=>{
 const root=mkdtempSync(join(tmpdir(),'aidiy-layout-avatar-'));
 try{
  const value={...snapshot(),avatar:{windows:[{role:'core',bounds:rect},{role:'code2',bounds:rect}],visiblePanels:['code2'],coreDisplay:'カレンダーα'}};
  writeLayout(root,value);
  assert.deepEqual(readLayout(root).avatar,value.avatar);
  assert.deepEqual(validate({...value,avatar:{windows:value.avatar.windows}}).avatar,{windows:value.avatar.windows});
  assert.throws(()=>validate({...value,avatar:{...value.avatar,visiblePanels:['settings']}}),/Avatar/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test('Sv and Ld transfer the same Avatar panel selection through the owned process',async()=>{
 const avatar={windows:[{role:'core',bounds:rect},{role:'chat',bounds:initial},{role:'code3',bounds:rect}],visiblePanels:['chat','code3'],coreDisplay:'カレンダー'};
 const restored=[];let owned=true;
 const f=fixture({
  avatarLauncher:{owned:()=>owned,capture:async()=>avatar,restore:async(owner,value)=>{restored.push({owner,value});return {ok:true};}},
  openNative:async(_event,panels)=>panels.map(panel=>{
   if(panel.kind==='avatar'){owned=true;return undefined;}
   return f.add(panel.kind);
  }),
 });
 const children=[f.add('code'),f.add('term')];
 assert.equal((await f.run('save')).ok,true);
 assert.deepEqual(f.written[0].avatar,avatar);
 for(const child of children)child.window.destroy();
 owned=false;
 assert.equal((await f.run('load')).ok,true);
 assert.deepEqual(restored,[{owner:f.owner,value:avatar}]);
});

test('Ld displays Task request/flow/detail, Team and Avatar at default bounds before shared 20-step position and size changes',async()=>{
 const {taskWindowBounds}=require('../デスクトップ/task-windows.cjs');
 const {createLayoutController,showInitialPanels}=require('../../frontend_avatar/electron/AIDE窓配置.cjs');
 const savedAvatar={windows:[{role:'core',bounds:{x:320,y:340,width:700,height:680}},{role:'chat',bounds:{x:600,y:120,width:650,height:650}}],visiblePanels:['chat'],coreDisplay:'カレンダー'};
 const avatarWindows=[{role:'core',rectangle:{x:1200,y:380,width:520,height:620},shown:true,moves:[]},{role:'chat',rectangle:{x:180,y:200,width:520,height:620},shown:false,moves:[]}].map(w=>Object.assign(w,{isDestroyed:()=>false,isVisible:()=>w.shown,getBounds:()=>w.rectangle,setBounds:b=>{w.moves.push(b);w.rectangle=b;}}));
 const ready=[];let selected=null,motion,owned=false;
 const group=[...['request','flow','detail'].map((view,i)=>({kind:'task',view,bounds:{x:70+i*155,y:200,width:660,height:710}})),{kind:'team',bounds:{x:850,y:200,width:790,height:730}}];
 const f=fixture({
  avatarLauncher:{owned:()=>owned,restore:async(owner,snapshot,value)=>{
   assert.equal(owner,f.owner);assert.deepEqual(snapshot,savedAvatar);motion=value;
   assert.deepEqual(ready,['avatar','request','flow','detail','team']);
   assert.equal(selected,'カレンダー'); assert.ok(avatarWindows.every(w=>w.moves.length===0&&w.shown));
   const controller=createLayoutController({windows:()=>avatarWindows,roleOf:w=>w.role,screen:f.screen});
   return {ok:await controller.restore(snapshot,motion)};
  }},
  openNative:async(_event,panels)=>{
   if(panels[0].kind==='avatar'){
    const snapshot=panels[0].snapshot;
    selected=snapshot.coreDisplay;
    assert.equal(await showInitialPanels(snapshot,{
     show:role=>{const win=avatarWindows.find(w=>w.role===role);assert.equal(win.moves.length,0);win.shown=true;},
     isVisible:role=>avatarWindows.some(w=>w.role===role&&w.shown),
    }),true);
    ready.push('avatar');owned=true;return [];
   }
   const area=f.screen.getAllDisplays()[0].workArea;
   return panels.map(panel=>{
    const record=f.add(panel.kind,...(panel.view?[{taskView:panel.view}]:[]));
    const {x,y,width,height}=panel.kind==='task'?taskWindowBounds(panel.view,area):windowBounds('team',area);
    record.window.rectangle={x,y,width,height};
    record.window.initial={...record.window.rectangle};
    ready.push(panel.view||panel.kind);return record;
   });
  },
 });
 f.save({...snapshot(),panels:group,avatar:savedAvatar});
 const result=await f.run('load');
 assert.equal(result.ok,true);assert.equal(result.restored,5);
 assert.equal(motion.steps,20);assert.ok(Number.isSafeInteger(motion.startAt));
 for(const item of group){
  const {window}=Array.from(f.windows.values()).find(r=>r.kind===item.kind&&r.taskView===item.view);
  assert.equal(window.moves.length,20);
  const fields=['x','y','width','height'];
  assert.deepEqual(Object.fromEntries(fields.map(key=>[key,window.moves[0][key]])),
   Object.fromEntries(fields.map(key=>[key,Math.round(window.initial[key]+(item.bounds[key]-window.initial[key])/20)])));
  assert.deepEqual(window.getBounds(),item.bounds);
 }
 for(const win of avatarWindows){
  assert.equal(win.moves.length,20);
  assert.deepEqual(win.getBounds(),savedAvatar.windows.find(w=>w.role===win.role).bounds);
 }
});


test('独立HUBをSVで保存し、LDで再作成して折りたたみと座標を復元する',async()=>{
 const folded=[],f=fixture({captureCollapse:r=>r.kind==='hub'?{bounds:rect,collapsed:true,maximized:false}:null,restoreCollapse:async(r,value)=>{folded.push([r.kind,value]);return{ok:true};}});
 const hub=f.add('hub'),others=[f.add('code'),f.add('term')];const saved=await f.run('save');assert.equal(saved.ok,true,saved.error);
 assert.equal(f.written[0].panels.find(p=>p.kind==='hub').collapsed,true);
 hub.window.destroy();others.forEach(r=>r.window.destroy());const loaded=await f.run('load');assert.equal(loaded.ok,true,loaded.error);
 const restored=[...f.windows.values()].find(r=>r.kind==='hub');assert.ok(restored);assert.deepEqual(restored.window.getBounds(),rect);assert.deepEqual(folded,[['hub',true]]);
});
