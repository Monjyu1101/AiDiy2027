// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import * as fontFit from '../src/components/ターミナル/横幅フォント.js';
import * as cliTitles from '../src/components/ターミナル/CLIタイトル.js';
import * as keyboard from '../src/components/ターミナル/キー入力.js';
import * as focus from '../src/components/ターミナル/入力フォーカス.js';
import * as imeAnchor from '../src/components/ターミナル/IME入力位置.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import * as completion from '../src/components/ターミナル/コマンド補完.js';
import * as paste from '../src/components/ターミナル/貼り付け.js';
import * as foldTone from '../src/components/ターミナル/折畳配色.js';
const require=createRequire(import.meta.url),vue=require('vue');
const {parse,compileScript,compileStyle}=require('@vue/compiler-sfc'),{transformSync}=require('esbuild');
const {descriptor}=parse(readFileSync(new URL('../src/components/ターミナル/ターミナルパネル.vue',import.meta.url),'utf8'));
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};

// 実Vueのsetupと実FitAddonを通す。文字セルの測定・描画・WebSocketだけを代替する。
async function fixture(t,{desktop=false,linked=false,nativeTitle='',withFocus=false}={}){
 const mounted=[],unmounted=[],observers=new Set(),sockets=[],packets=[],resources={terminals:0,disposed:0};
 const container=new EventTarget();container.clientWidth=344;container.clientHeight=76;
 const timers=new Map();let timerId=0;
 const doc=Object.assign(new EventTarget(),{activeElement:null,visibilityState:'visible',hasFocus:()=>true,getSelection:()=>({isCollapsed:true})});
 const window=Object.assign(new EventTarget(),{getComputedStyle:element=>({getPropertyValue:key=>key==='height'?String(element.clientHeight):key==='width'?String(element.clientWidth):'0'}),setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id)});
 doc.defaultView=window;
 const panel=Object.assign(new EventTarget(),{ownerDocument:doc,isConnected:true,getClientRects:()=>[{}]});
 const fitModule={exports:{}};
 vm.runInNewContext(readFileSync(require.resolve('@xterm/addon-fit'),'utf8'),{window,module:fitModule,exports:fitModule.exports});
 let terminal,titleCalls=0;
 window.aidiyWindow={title:async()=>{titleCalls++;return nativeTitle;}};
 class Terminal{
  cols=80;rows=24;options={scrollback:5000};listeners={};buffer={active:{}};modes={bracketedPasteMode:false};
  paste(text){this.listeners.Data?.(text);}
  parserHandlers=new Map();
  registerParser=(id,callback)=>{const key=JSON.stringify(id);this.parserHandlers.set(key,callback);return{dispose:()=>this.parserHandlers.delete(key)};};
  parser={registerCsiHandler:this.registerParser,registerEscHandler:this.registerParser,registerOscHandler:this.registerParser};
  write(_data,callback){callback?.();}
  _core={_renderService:{dimensions:{css:{cell:{width:8,height:17}}},clear(){}}};
  constructor(){terminal=this;resources.terminals++;}
  open(parent){this.element={parentElement:parent};} loadAddon(addon){addon.activate(this);} attachCustomKeyEventHandler(handler){this.handleKey=handler;} reset(){} clear(){} textarea={closest:()=>null};focusCount=0;hasSelection(){return false;} focus(){this.focusCount++;doc.activeElement=this.textarea;} writeln(){} dispose(){resources.disposed++;}
  resize(cols,rows){this.cols=cols;this.rows=rows;this.listeners.Resize?.({cols,rows});}
 }
 for(const event of ['Data','Key','Resize','CursorMove','Scroll','Render'])Terminal.prototype['on'+event]=function(callback){this.listeners[event]=callback;return{dispose:()=>delete this.listeners[event]};};
 class Socket{
  static OPEN=1;static CLOSED=3;readyState=1;
  constructor(){sockets.push(this);} send(data){packets.push(JSON.parse(data));} close(){this.readyState=3;this.onclose?.();}
  receive(message){this.onmessage({data:JSON.stringify(message)});}
 }
 class ResizeObserver{
  constructor(callback){this.callback=callback;observers.add(this);} observe(target){this.target=target;} disconnect(){observers.delete(this);}
 }
 const modules={'./横幅フォント.js':fontFit,'../コード/パネル表示切替.vue':{},'./CLIタイトル.js':cliTitles,'./キー入力.js':keyboard,'./入力フォーカス.js':focus,'./IME入力位置.js':imeAnchor,'./折畳配色.js':foldTone,'./貼り付け.js':paste,'@xterm/xterm':{Terminal},'@xterm/addon-fit':fitModule.exports,'@xterm/xterm/css/xterm.css':{},'../共通表示/状態バー.vue':{},'../ターミナル/開始表示.vue':{},'../ターミナル/コマンド補完.js':completion};
 const script=compileScript(descriptor,{id:'TermPanel',genDefaultAs:'component'}),module={exports:{}};
 vm.runInNewContext(transformSync(script.content+'\nmodule.exports=component;',{format:'cjs'}).code,{
  module,URL,window,document:doc,WebSocket:Socket,ResizeObserver,location:{href:'http://localhost/'},
  require(id){if(id==='vue')return{...vue,onMounted:callback=>mounted.push(callback),onBeforeUnmount:callback=>unmounted.push(callback)};if(id in modules)return modules[id];throw Error(id);},
 });
 const props=vue.reactive({base:'/',visible:true,desktop,linked}),scope=vue.effectScope(),state=scope.run(()=>module.exports.setup(props,{expose(){}}));
 state.container.value=vue.markRaw(container);if(withFocus)state.panel.value=vue.markRaw(panel);
 let cleaned=false;const dispose=()=>{if(cleaned)return;cleaned=true;for(const callback of unmounted)callback();scope.stop();};
 t.after(dispose);
 for(const callback of mounted)await callback();
 sockets[0].onopen();sockets[0].receive({type:'ready',project:'/fixture',shell:'bash',completion:false});
 return{state,props,terminal,container,sockets,packets,resources,observers,doc,window,timers,flushFocus(){const tasks=[...timers.values()];timers.clear();for(const fn of tasks)fn();},dispose,titleCalls:()=>titleCalls,resize(height,width=344){container.clientHeight=height;container.clientWidth=width;for(const observer of observers)observer.callback();}};
}

test('Term: 数行の初期サイズ・縮小・拡大・最下行が実FitAddonとresize送信へ反映する',async t=>{
 const f=await fixture(t);
 assert.deepEqual(f.packets[0],{type:'start',cols:41,rows:4});
 assert.equal(f.terminal.rows*17<=f.container.clientHeight,true);
 for(const [height,rows] of [[51,3],[17,1],[85,5],[510,30],[76,4]]){
  f.resize(height);assert.deepEqual(f.packets.at(-1),{type:'resize',cols:41,rows});
  assert.ok(f.terminal.rows*17<=height);
 }
 const count=f.packets.length;f.resize(76);assert.equal(f.packets.length,count,'同じサイズは再送しない');
 f.resize(0);f.resize(76,0);assert.equal(f.packets.length,count,'0サイズはPTYへ送らない');
 f.resize(76);f.terminal.listeners.Data('日本語\r');assert.deepEqual(f.packets.at(-1),{type:'input',data:'日本語\r'});
});

test('Term: 小さな画面の入力・表示クリア・タブ往復・再起動でも同じ端末を維持する',async t=>{
 const f=await fixture(t);assert.equal(f.state.inputStarted.value,false);
 f.terminal.listeners.Key();await vue.nextTick();assert.equal(f.state.inputStarted.value,true);
 await f.state.clearDisplay();assert.equal(f.state.inputStarted.value,false);assert.equal(f.terminal.rows,4);
 const before=f.packets.length;f.props.visible=false;await vue.nextTick();f.resize(51);assert.equal(f.packets.length,before);
 f.props.visible=true;await flush();assert.equal(f.terminal.rows,3);
 f.container.dispatchEvent(new Event('paste'));await vue.nextTick();assert.equal(f.state.inputStarted.value,true);
 f.state.connect();f.sockets.at(-1).onopen();assert.deepEqual(f.packets.at(-1),{type:'start',cols:41,rows:3});
 assert.equal(f.state.inputStarted.value,false);assert.equal(f.resources.terminals,1);assert.equal(f.observers.size,1);
});

test('Term: 内側の領域を原点に補完候補を置き、最後の表示行で切り詰める',async t=>{
 const f=await fixture(t),text='PS X> codex';
 const line={length:f.terminal.cols,isWrapped:false,translateToString:()=>text,getCell:x=>({getChars:()=>text[x]||'',isItalic:()=>false})};
 const buffer=f.terminal.buffer.active={type:'normal',baseY:10,viewportY:10,cursorX:text.length,cursorY:3,getLine:row=>row===10+buffer.cursorY?line:undefined};
 f.container.getBoundingClientRect=()=>({left:108,top:216,width:344,height:f.container.clientHeight});
 f.container.querySelector=()=>({getBoundingClientRect:()=>({left:108,top:216,width:f.terminal.cols*8,height:f.terminal.rows*17})});
 f.sockets[0].receive({type:'ready',project:'/fixture',shell:'powershell',completion:true});
 f.state.updateCompletion();
 assert.equal(f.state.ghostRows.value.length,1);
 assert.equal(f.state.ghostRows.value[0].style.left,`${(text.length+1)*8}px`);
 assert.equal(f.state.ghostRows.value[0].style.top,'51px');
 assert.equal(f.state.ghostRows.value[0].style.height,'17px');
 assert.equal(f.state.ghostRows.value[0].text.length,f.terminal.cols-text.length-1);
 f.resize(51);buffer.cursorY=2;f.state.updateCompletion();
 assert.equal(f.state.ghostRows.value.length,1);assert.equal(f.state.ghostRows.value[0].style.top,'34px');
 f.props.visible=false;f.state.updateCompletion();assert.equal(f.state.ghostRows.value.length,0);
});

test('Term: agy.exe の候補は agy と同じ引数を表示する',()=>{
 const 表示=command=>{
  const text='PS X> '+command;
  const line={length:text.length,isWrapped:false,translateToString:()=>text};
  return completion.termCompletion({type:'normal',baseY:0,cursorY:0,cursorX:text.length,getLine:y=>y===0?line:undefined});
 };
 const options=completion.cliCompletions.agy.options;
 assert.equal(completion.cliCompletions['agy.exe'].options,options);
 assert.equal(表示('agy'),'agy '+options);
 assert.equal(表示('agy.exe'),'agy.exe '+options);
 for(const command of ['agy.exe --help','other.exe','./agy.exe','agy.exe;']) assert.equal(表示(command),'');
});

test('Term CSS: 高さ240以下だけ案内を畳み、余白なしの内側へfitする',()=>{
 const css=descriptor.styles[0].content,result=compileStyle({source:css,id:'data-v-term',scoped:true});
 assert.deepEqual(result.errors,[]);
 assert.match(css,/\.term-component\{[^}]*container:term-panel \/ size/);
 assert.match(css,/@container term-panel \(max-height:240px\)\{\s*\.term-welcome\{display:none\}\s*\.term-waiting \.term-screen\{flex:1;height:auto;max-height:none;border-top:0\}/);
 assert.match(css,/\.term-viewport\{[^}]*height:100%;[^}]*min-height:0/);
 assert.match(descriptor.template.content,/<div class="term-screen"[^>]*><div ref="container" class="term-viewport">/);
 assert.match(css,/\.term-error\{flex:none;max-height:1\.65em;overflow:auto/);
 assert.match(css,/\.term-meta>span:first-child\{[^}]*white-space:nowrap/);
});


test('CLI Term: 開始時から全体表示、モード保持、クリア・再接続・起動エラー',async t=>{
 const f=await fixture(t),cli={id:'copilot',name:'GitHub Copilot CLI',mode:'YOLO',autoApprove:true};
 f.sockets[0].receive({type:'ready',project:'/fixture 日本語',shell:cli.name,cli,state:'running',completion:false});
 await vue.nextTick();assert.equal(f.state.inputStarted.value,true);assert.equal(f.state.connected.value,true);assert.equal(f.state.cli.value.mode,'YOLO');
 await f.state.clearDisplay();assert.equal(f.state.inputStarted.value,true,'CLI画面を小さな初期表示へ戻さない');
 f.state.connect();f.sockets.at(-1).onopen();f.sockets.at(-1).receive({type:'ready',project:'/fixture 日本語',shell:cli.name,cli,state:'exited',completion:false});
 assert.equal(f.state.connected.value,false);assert.equal(f.state.inputStarted.value,true);assert.equal(f.state.status.value,'終了');
 f.sockets.at(-1).receive({type:'error',message:'起動失敗fixture'});assert.equal(f.state.error.value,'起動失敗fixture');assert.equal(f.state.status.value,'エラー');
 assert.match(descriptor.template.content,/モデル指定なし/);assert.match(descriptor.template.content,/再接続/);
});


test('Term入力: 修飾EnterはWebSocketへ一度だけ送信し、Ctrl+Cはボタンだけで送る',async t=>{
 const f=await fixture(t);
 const event=(key,extra={})=>({type:'keydown',key,preventDefault(){},stopPropagation(){},...extra});
 let count=f.packets.length;
 assert.equal(f.terminal.handleKey(event('c',{ctrlKey:true})),false);
 assert.equal(f.terminal.handleKey(event('v',{ctrlKey:true})),false);
 assert.equal(f.packets.length,count);
 for(const [extra,data] of [[{shiftKey:true},'\x1b[13;2u'],[{altKey:true},'\x1b\r']]){
  f.terminal.handleKey(event('Enter',extra));
  assert.deepEqual(f.packets.at(-1),{type:'input',data});
  count=f.packets.length;f.terminal.handleKey(event('Enter',{...extra,type:'keyup'}));assert.equal(f.packets.length,count);
 }
 f.state.interrupt();assert.deepEqual(f.packets.at(-1),{type:'input',data:'\x03'});
 f.sockets[0].receive({type:'exit',exitCode:0});count=f.packets.length;
 f.state.interrupt();f.terminal.handleKey(event('Enter',{shiftKey:true}));assert.equal(f.packets.length,count);
});


test('Term実setup: ConPTY要求はクリアで保持し、再接続で解除・破棄で購読を解放する',async t=>{
 const f=await fixture(t),e={type:'keydown',key:'Enter',shiftKey:true,preventDefault(){},stopPropagation(){}};
 const enable=()=>f.terminal.parserHandlers.get(JSON.stringify({prefix:'?',final:'h'}))([9001]);
 const check=data=>{f.terminal.handleKey(e);assert.deepEqual(f.packets.at(-1),{type:'input',data});};
 // ConPTY要求の3件と、折畳アイコン用のOSC 133（コマンド開始・終了）1件。
 assert.equal(f.terminal.parserHandlers.size,4);enable();check('\x1b[13;28;13;1;16;1_\x1b[13;28;13;0;16;1_');
 await f.state.clearDisplay();check('\x1b[13;28;13;1;16;1_\x1b[13;28;13;0;16;1_');
 f.state.connect();f.sockets.at(-1).onopen();f.sockets.at(-1).receive({type:'ready',project:'/fixture',shell:'bash'});
 check('\x1b[13;2u');assert.equal(f.terminal.parserHandlers.size,4);
 f.sockets.at(-1).receive({type:'keyboard-mode',win32InputMode:true});check('\x1b[13;28;13;1;16;1_\x1b[13;28;13;0;16;1_');
 f.sockets.at(-1).receive({type:'keyboard-mode',win32InputMode:false});check('\x1b[13;2u');
 f.dispose();assert.equal(f.terminal.parserHandlers.size,0);
});

test('Term再接続: 実xtermの未解析出力を排出してから最新のPTYだけを開始する',async t=>{
 const f=await fixture(t),{Terminal}=require('@xterm/xterm'),parserTerminal=new Terminal();
 t.after(()=>parserTerminal.dispose());
 // 描画用fixtureを保ちつつ、出力キューとparserは実xtermを使う。
 parserTerminal.parser.registerCsiHandler({prefix:'?',final:'h'},params=>f.terminal.parserHandlers.get(JSON.stringify({prefix:'?',final:'h'}))?.(params)||false);
 f.terminal.write=(data,callback)=>parserTerminal.write(data,callback);
 f.terminal.reset=()=>parserTerminal.reset();
 const old=f.sockets[0],before=f.packets.length;
 old.receive({type:'data',data:'\x1b[?9001h'});
 f.state.connect();f.sockets.at(-1).onopen();
 f.state.connect();f.sockets.at(-1).onopen();
 assert.equal(f.packets.length,before,'旧出力の排出前にはstartを送らない');
 old.receive({type:'data',data:'\x1b[?9001h'}); // 古い接続からの追加出力は捨てる。
 await new Promise(resolve=>parserTerminal.write('',resolve));
 assert.deepEqual(f.packets.slice(before),[{type:'start',cols:41,rows:4}],'重なった再接続は最新の一つだけ開始する');
 f.sockets.at(-1).receive({type:'ready',project:'/fixture',shell:'bash'});
 f.terminal.handleKey({type:'keydown',key:'Enter',shiftKey:true,preventDefault(){},stopPropagation(){}});
 assert.deepEqual(f.packets.at(-1),{type:'input',data:'\x1b[13;2u'});
 f.state.connect();f.sockets.at(-1).onopen();const count=f.packets.length;f.dispose();
 await new Promise(resolve=>parserTerminal.write('',resolve));assert.equal(f.packets.length,count,'破棄後の排出完了でPTYを開始しない');
});

test('Term welcome: styles target the current term kind', () => {
 const css = readFileSync(new URL('../src/components/共通表示/会話表示.css', import.meta.url), 'utf8');
 assert.match(css, /\.terminal-welcome\.term h1/);
 assert.doesNotMatch(css, /\.terminal-welcome\.console[ .{]/);
});


test('Term title: CLI display name is appended once, survives reconnect and exit, and leaves project unchanged',async t=>{
 const f=await fixture(t);
 assert.equal(f.state.title.value,'AiDiy Term');
 for(const name of ['Claude Code','Codex CLI','GitHub Copilot CLI','Antigravity CLI','Grok Build','Muse Code','OpenCode','AiDiy Hermes']){
  const ready={type:'ready',project:'/日本語 プロジェクト',shell:'fixture',cli:{name},state:'running'};
  f.sockets[0].receive(ready);f.sockets[0].receive(ready);
  assert.equal(f.state.title.value,`AiDiy Term / ${name}`);
  assert.equal(f.state.projectName.value,'日本語 プロジェクト');
  f.sockets[0].receive({type:'exit',code:0});assert.equal(f.state.title.value,`AiDiy Term / ${name}`);
 }
 f.sockets[0].receive({type:'ready',project:'/fixture',shell:'bash'});
 f.props.linked=true;f.state.windowTitle.value='AiDiy AIDE / Term 2';
 assert.equal(f.state.title.value,'AiDiy AIDE / Term 2');
});


test('desktop CLI Term does not append its native suffix twice; linked Term still reads its numbered native title',async t=>{
 const cli=await fixture(t,{desktop:true,nativeTitle:'AiDiy Term / Codex CLI'});
 cli.sockets[0].receive({type:'ready',project:'/fixture',shell:'codex',cli:{name:'Codex CLI'},state:'running'});
 await flush();
 assert.equal(cli.titleCalls(),0,'standalone Term uses terminal metadata, not the already-suffixed native title');
 assert.equal(cli.state.title.value,'AiDiy Term / Codex CLI');
 const linked=await fixture(t,{desktop:true,linked:true,nativeTitle:'AiDiy AIDE / Term 2'});
 await flush();assert.equal(linked.titleCalls(),1);assert.equal(linked.state.title.value,'AiDiy AIDE / Term 2');
});


test('Hermes Term title omits repeated AiDiy without changing CLI metadata or project',async t=>{
 const f=await fixture(t,{desktop:true,nativeTitle:'AiDiy Term / Hermes'});
 const cli={id:'aidiy_hermes',name:'AiDiy Hermes',mode:'YOLO'};
 for(let i=0;i<2;i++)f.sockets[0].receive({type:'ready',project:'/日本語 プロジェクト',shell:'AiDiy Hermes',cli,state:'running'});
 await flush();assert.equal(f.state.title.value,'AiDiy Term / Hermes');
 assert.equal(f.state.cli.value.name,'AiDiy Hermes');assert.equal(f.state.cli.value.id,'aidiy_hermes');
 assert.equal(f.state.projectName.value,'日本語 プロジェクト');assert.equal(f.titleCalls(),0);
});


test('Term実setup: ready・窓復帰・タブ復帰と非表示/破棄の遅延フォーカス境界',async t=>{
 const f=await fixture(t,{withFocus:true});
 f.flushFocus();assert.equal(f.terminal.focusCount,1);assert.equal(f.doc.activeElement,f.terminal.textarea);
 f.doc.activeElement=null;f.window.dispatchEvent(new Event('focus'));f.flushFocus();assert.equal(f.terminal.focusCount,2);
 f.props.visible=false;await flush();f.doc.activeElement=null;f.window.dispatchEvent(new Event('focus'));f.flushFocus();assert.equal(f.terminal.focusCount,2);
 f.props.visible=true;await flush();f.flushFocus();assert.equal(f.terminal.focusCount,3);
 f.props.visible=false;await flush();f.props.visible=true;await flush();f.props.visible=false;await flush();f.flushFocus();assert.equal(f.terminal.focusCount,3,'newer hide cancels pending tab focus');
 f.props.visible=true;await flush();f.dispose();f.flushFocus();assert.equal(f.terminal.focusCount,3,'unmount cancels pending tab focus');
 f.window.dispatchEvent(new Event('focus'));assert.equal(f.timers.size,0);
});

 test('Term collapse preserves the PTY and skips tiny resizes until expansion',async t=>{
 const f=await fixture(t),socket=f.sockets[0],rows=f.terminal.rows;
 f.state.panelCollapsed.value=true;await vue.nextTick();f.resize(1);assert.equal(f.terminal.rows,rows);assert.equal(socket.readyState,1);
 f.state.panelHidden.value=true;f.state.panelCollapsed.value=false;f.state.panelHidden.value=false;f.container.clientHeight=510;await vue.nextTick();await flush();f.resize(510);
 assert.equal(f.terminal.rows,30);assert.equal(f.sockets.length,1);assert.equal(f.resources.disposed,0);
});

test('Electron Term: ロック復帰・接続断を見ても開始要求を重ねず、終了時は再実行しない', async t => {
 const f=await fixture(t,{desktop:true});
 f.doc.hidden=true;
 f.sockets[0].close();
 assert.equal(f.state.status.value,'切断');
 f.window.dispatchEvent(new Event('focus'));
 assert.equal(f.sockets.length,1,'非表示では復帰イベントを無視');
 f.doc.hidden=false;f.doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(f.sockets.length,2);
 f.window.dispatchEvent(new Event('online')); f.flushFocus();
 assert.equal(f.sockets.length,2,'復帰通知が重なっても二重接続しない');
 f.sockets[1].onopen();
 assert.equal(f.packets.filter(packet=>packet.type==='start').length,2);
 assert.equal(f.packets.at(-1).restart,undefined);
 f.sockets[1].receive({type:'ready',project:'/fixture',shell:'bash',state:'running',windowOwned:true});
 f.terminal.listeners.Data('replay-response');
 assert.equal(f.packets.some(packet=>packet.data==='replay-response'),false);
 f.sockets[1].receive({type:'keyboard-mode',win32InputMode:false});
 f.terminal.listeners.Data('fresh-input');
 assert.equal(f.packets.at(-1).data,'fresh-input');
 f.sockets[1].close();
 f.flushFocus();
 assert.equal(f.sockets.length,3,'復帰通知がない場合も再接続を試す');
 f.sockets[2].onopen();
 f.sockets[2].receive({type:'ready',project:'/fixture',shell:'bash',state:'exited'});
 f.sockets[2].receive({type:'exit',exitCode:7});
 f.sockets[2].close();f.window.dispatchEvent(new Event('focus'));f.flushFocus();
 assert.equal(f.sockets.length,3,'終了済みシェルの自動再起動はしない');
 f.state.connect(true);f.sockets[3].onopen();
 assert.equal(f.packets.at(-1).restart,true);
 f.sockets[3].close();f.dispose();f.flushFocus();
 assert.equal(f.sockets.length,4,'破棄後は保留中の再接続を取り消す');
});


test('Term右クリック: 取得待ちに接続が変わったら貼り付けを破棄する', async t => {
 const f=await fixture(t,{desktop:true});
 let reply; f.window.aidiyWindow.readTermClipboard=()=>new Promise(resolve=>{reply=resolve;});
 const right={isTrusted:true,button:2,preventDefault(){},stopPropagation(){}};
 const input=()=>f.packets.filter(packet=>packet.type==='input').map(packet=>packet.data);
 const pending=f.state.右クリック貼り付け(right);
 f.state.connect();
 f.sockets[1].onopen();
 f.sockets[1].receive({type:'ready',project:'/fixture',shell:'bash'});
 reply('前の端末'); await pending;
 assert.deepEqual(input(),[]);
 f.window.aidiyWindow.readTermClipboard=async()=> '日本語\n';
 await f.state.右クリック貼り付け(right);
 assert.deepEqual(input(),['日本語']);
});
