import * as modelEffort from '../../scripts/aidiy-model-effort.mjs';
// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import * as ime from '../src/components/ターミナル/IME入力位置.js';
import * as fontFit from '../src/components/ターミナル/横幅フォント.js';
import * as cliTitles from '../src/components/ターミナル/CLIタイトル.js';
import test from 'node:test';
import * as keyboard from '../src/components/ターミナル/キー入力.js';
import * as focus from '../src/components/ターミナル/入力フォーカス.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import * as paste from '../src/components/ターミナル/貼り付け.js';
import * as foldTone from '../src/components/ターミナル/折畳配色.js';
const require=createRequire(import.meta.url),vue=require('vue');
const {parse,compileScript,compileTemplate}=require('@vue/compiler-sfc'),{transformSync}=require('esbuild');
const flush=async()=>{for(let n=0;n<10;n++)await Promise.resolve();};
function fixture({desktop=true,linked=true,title=()=>Promise.resolve('AiDiy AIDE / Term 3')}={}){
 const mounted=[],unmounted=[];let calls=0;
 const source=readFileSync(new URL('../src/components/ターミナル/ターミナルパネル.vue',import.meta.url),'utf8');
 const {descriptor,errors}=parse(source);assert.deepEqual(errors,[]);
 const script=compileScript(descriptor,{id:'term',genDefaultAs:'component'});
 const template=compileTemplate({source:descriptor.template.content,filename:'TermPanel.vue',id:'term',compilerOptions:{bindingMetadata:script.bindings}});assert.deepEqual(template.errors,[]);
 const noop=()=>{},subscription=()=>({dispose:noop});
 class Terminal{constructor(options){this.options=options;}parser={registerCsiHandler:subscription,registerEscHandler:subscription,registerOscHandler:subscription};loadAddon(){}open(){}attachCustomKeyEventHandler(){}reset(){}dispose(){}onData=subscription;onKey=subscription;onResize=subscription;onCursorMove=subscription;onScroll=subscription;onRender=subscription;}
 const module={exports:{}};
 vm.runInNewContext(transformSync(script.content+'\n'+template.code+'\ncomponent.render=render;module.exports=component;',{format:'cjs'}).code,{
  module,console,URL,document:new EventTarget(),window:{addEventListener(){},removeEventListener(){},aidiyWindow:{title:()=>{calls++;return title();}}},location:{href:'http://localhost/'},ResizeObserver:class{observe(){}disconnect(){}},WebSocket:class{close(){}},
  require: id => id.endsWith('/aidiy-model-effort.mjs') ? modelEffort : id==='./IME入力位置.js'?ime:id==='./横幅フォント.js'?fontFit:id==='./折畳配色.js'?foldTone:id==='./貼り付け.js'?paste:id==='./CLIタイトル.js'?cliTitles:id==='./キー入力.js'?keyboard:id==='./入力フォーカス.js'?focus:id==='vue'?{...vue,onMounted:fn=>mounted.push(fn),onBeforeUnmount:fn=>unmounted.push(fn)}:id==='@xterm/xterm'?{Terminal}:id==='@xterm/addon-fit'?{FitAddon:class{proposeDimensions(){return{cols:80,rows:24};}fit(){}}}:id==='../ターミナル/コマンド補完.js'?{cliCompletions:{}}:{},
 });
 const scope=vue.effectScope(),component=module.exports,props={desktop,linked,visible:true,base:'/term/'};
 const state=scope.run(()=>component.setup(props,{expose(){}}));state.container.value={addEventListener:noop,removeEventListener:noop};
 // 実テンプレートのStatusBarへ渡るタイトルを検証する。
 const heading=()=>component.render({},[],props,vue.proxyRefs(state),{},{}).children[0].props.title;
 for(const fn of mounted)fn();
 return{state,heading,calls:()=>calls,dispose(){for(const fn of unmounted)fn();scope.stop();}};
}
test('Term見出し: ホストの番号付きOSタイトルを実テンプレートへ反映する',async()=>{
 const f=fixture();try{assert.equal(f.heading(),'AiDiy AIDE / Term');await flush();assert.equal(f.state.windowTitle.value,'AiDiy AIDE / Term 3');assert.equal(f.heading(),'AiDiy AIDE / Term 3');assert.equal(f.calls(),1);}finally{f.dispose();}
});
test('Term見出し: 単独・Webは問い合わせず従来表示を維持する',async()=>{
 for(const [desktop,linked,expected] of [[true,false,'AiDiy Term'],[false,true,'AiDiy AIDE / Term'],[false,false,'AiDiy Term']]){
  const f=fixture({desktop,linked});try{await flush();assert.equal(f.calls(),0);assert.equal(f.heading(),expected);}finally{f.dispose();}
 }
});
test('Term見出し: IPC失敗・不正応答は従来表示へ、破棄後の遅延応答は無視する',async()=>{
 for(const title of [()=>Promise.reject(Error('unavailable')),()=>Promise.resolve(undefined),()=>Promise.resolve(123)]){
  const f=fixture({title});try{await flush();assert.equal(f.heading(),'AiDiy AIDE / Term');}finally{f.dispose();}
 }
 let resolve;const f=fixture({title:()=>new Promise(done=>{resolve=done;})});f.dispose();resolve('AiDiy AIDE / Term 9');await flush();assert.equal(f.state.windowTitle.value,'');
});


test('Hermes見出し: 正式名とIDを保ったまま実テンプレートのタイトルだけ短縮する',async()=>{
 const f=fixture({desktop:true,linked:false,title:()=>Promise.resolve('AiDiy Term / Hermes')});
 try{
  f.state.cli.value={id:'aidiy_hermes',name:'AiDiy Hermes'};await flush();
  assert.equal(f.heading(),'AiDiy Term / Hermes');assert.equal(f.calls(),0);
  assert.equal(f.state.cli.value.name,'AiDiy Hermes');
 }finally{f.dispose();}
});
