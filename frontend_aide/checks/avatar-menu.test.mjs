// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../src/App.vue',import.meta.url),'utf8');
function fixture(){
 const context={layoutBusy:{value:false},hubError:{value:''},openProjectHub(){},gitItem:()=>({key:'git',text:'Git',run(){}}),ref:value=>({value}),desktop:false,window:{},cpuOpen:{value:false},runningApps:{value:[]},openCpu(){},computed:fn=>({get value(){return fn();}}),launching:{value:''},state:{value:{mode:'online'}},liveOpen:{value:false},browserAvailable:{value:true},panelOpen:{value:false},tab:{value:'code'},openNavigation(){},openWindow(){},openPanel(){}};
 vm.runInNewContext(source.slice(source.indexOf('const launchText='),source.indexOf('async function openWindow'))+';globalThis.desktop=desktopLaunchItems;globalThis.web=panelLaunchItems;',context);return context;
}
test('AIDEメニュー: Term → Browser と Live → HUB → TASK → TEAM → Avatar、起動中は両方を除き終了後復元',()=>{
 const f=fixture(),keys=()=>Array.from(f.desktop.value,item=>item.key);
 assert.deepEqual(keys(),['term','browser','navigation','code','live','hub','task','team','avatar','git','cpu']);
 assert.equal(f.desktop.value.find(x=>x.key==='avatar').text,'Avatar');
 for(const kind of ['live','avatar']){f.launching.value=kind;assert.ok(!keys().includes('live'));assert.ok(!keys().includes('avatar'));}f.launching.value='';
 f.liveOpen.value=true;assert.deepEqual(keys(),['term','browser','navigation','code','hub','task','team','git','cpu']);
 f.liveOpen.value=false;assert.ok(keys().includes('live'));assert.ok(keys().includes('avatar'));
 f.state.value.mode='offline';assert.deepEqual(keys(),['term','browser','code','git','cpu']);
});
test('Web AIDEはプロセス起動のAvatarを表示せず、既存Liveタブと順序を保つ',()=>{
 const f=fixture();assert.deepEqual(Array.from(f.web.value,x=>x.key),['term','browser','navigation','code','live','git','cpu']);
 f.liveOpen.value=true;assert.ok(f.web.value.some(x=>x.key==='live'));
});
test('VR起動列もTerm直後Browser、Liveの後にHUB / TASK / TEAM、CPUは最後',()=>{
 const toolbar=source.slice(source.indexOf('<div class="all-launchers">'),source.indexOf('<div v-if="allBusy"'));
 const labels=Array.from(toolbar.matchAll(/@click="(openWindow\('([^']+)'|openNavigation)/g),m=>m[2]||'navigation');
 assert.deepEqual(labels,['term','browser','navigation','code','live','avatar','cpu']);
 const anchors=["openWindow('live',toolbar.displayId)",'@click="openProjectHub"', "openWindow(type,toolbar.displayId)", "openWindow('avatar',toolbar.displayId)"];
 assert.ok(anchors.every((anchor,i)=>toolbar.includes(anchor)&&(!i||toolbar.indexOf(anchor)>toolbar.indexOf(anchors[i-1]))));
 assert.ok(toolbar.includes("['task','team'].filter(type=>!runningApps.includes(type))"));
 assert.ok(toolbar.includes("v-if=\"!runningApps.includes('cpu')\""));
 assert.match(toolbar,/v-if="state.mode==='online'&&!liveOpen[^"]*"[^\n]+openWindow\('avatar'/);
});

test('起動中のTask / Team / CPUだけメニューから外し、終了後に戻す',()=>{
 const f=fixture();
 const keys=()=>Array.from(f.desktop.value,item=>item.key);
 for(const kind of ['task','team','cpu']){
  const initial=keys();
  f.runningApps.value=[kind];assert.deepEqual(keys(),initial.filter(key=>key!==kind));
  f.runningApps.value=[];assert.deepEqual(keys(),initial);
 }
 f.state.value.mode='offline';f.runningApps.value=['cpu'];assert.deepEqual(keys(),['term','browser','code','git']);
 f.cpuOpen.value=true;assert.ok(!f.web.value.some(item=>item.key==='cpu'));
 f.cpuOpen.value=false;assert.equal(f.web.value.at(-1).run,f.openCpu);
});
