// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {splitModelEffort, modelEfforts, modelWithEffort, defaultModelEffort} from '../aidiy-model-effort.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const req=createRequire(path.join(root,'frontend_diag/ui/package.json'));
const {compileScript,compileStyle,parse}=req('@vue/compiler-sfc');
const {transformSync}=req('esbuild');
const {chromium}=req(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const vue=await readFile(req.resolve('vue/dist/vue.global.prod.js'),'utf8');
const dir='frontend_aide/src/components/共通表示/';
const picker=await compile(dir+'モデル選択.vue','picker');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
async function compile(relative,id) {
  const filename=path.join(root,relative);
  const {descriptor,errors}=parse(await readFile(filename,'utf8'),{filename});
  assert.deepEqual(errors,[]);
  const css=descriptor.styles.map(s=>compileStyle({source:s.content,filename,id:'data-v-'+id,scoped:s.scoped}).code).join('\n');
  return {js:transformSync(compileScript(descriptor,{id,inlineTemplate:true}).content,{loader:'ts',format:'cjs'}).code,css};
}
try {
  for(const relative of [
    'frontend_diag/diag/ui/dialog/AI設定再起動.vue',
    'frontend_web/src/components/AiDiy/dialog/AI設定再起動.vue',
    'frontend_avatar/src/dialog/AI設定再起動.vue',
  ]) {
    const form=await compile(relative,'effort-test');
    const page=await browser.newPage();
    await page.route('**/*',route=>route.abort());
    await page.setContent('<meta charset="utf-8"><div id="app"></div>');
    await page.addStyleTag({content:form.css+await readFile(path.join(root,dir+'モデル選択.css'),'utf8')});
    await page.addScriptTag({content:vue});
    await page.addScriptTag({content:`
    let saved={CHAT_AI_NAME:'openai_chat',CHAT_OPENAI_MODEL:'reasoner,high'};
    const catalog={chat_models:{openai_chat:{reasoner:'Reasoner',ordinary:'Ordinary'}},
      model_efforts:{openai_chat:{reasoner:['low','medium','high'],ordinary:[]}}};
    const api={post:async(url,body)=>{if(url.endsWith('/取得'))return {data:{status:'OK',data:{モデル設定:{...saved},available_models:catalog}}};if(body.save)saved={...body.モデル設定};return {data:{status:'OK'}}}};
    const effort={splitModelEffort:${splitModelEffort},modelEfforts:${modelEfforts},modelWithEffort:${modelWithEffort},defaultModelEffort:${defaultModelEffort}};
    function load(name,source){const mod={exports:{}};new Function('module','exports','require',source)(mod,mod.exports,key=>{
      if(key==='vue')return Vue;if(key==='@/api/client')return api;if(key.includes('qAlert'))return {qMessage(){},qAlert(){},qConfirm:async()=>true};
      if(key.endsWith('aidiy-model-effort.mjs'))return effort;if(key.endsWith('モデル選択.vue'))return picker;if(key.endsWith('.css'))return {};
      if(key.endsWith('.vue'))return {render:()=>null};throw Error(name+': '+key);
    });return mod.exports.default}
    const picker=load('picker',${JSON.stringify(picker.js)}), form=load('form',${JSON.stringify(form.js)});
    form.__scopeId='data-v-effort-test';
    let app;window.current=()=>saved.CHAT_OPENAI_MODEL;
    window.mount=()=>{app?.unmount();app=Vue.createApp(form,{isOpen:true,sessionId:'test',request:api.post});app.mount('#app')};mount();
    `});
    const model=page.locator('#config-chat-model-select');
    const effort=page.locator('.model-effort-picker:has(#config-chat-model-select) select[aria-label="エフォート"]');
    const save=page.locator('button.save');
    await effort.waitFor();
    assert.equal(await model.inputValue(),'reasoner');
    assert.equal(await effort.inputValue(),'high');
    assert.deepEqual(await effort.locator('option').evaluateAll(os=>os.map(o=>o.value)),['','low','medium','high']);
    for(const width of [1280,390]) {
      await page.setViewportSize({width,height:850});
      const m=await model.boundingBox(), e=await effort.boundingBox();
      assert.ok(e.x>=m.x+m.width-1 && Math.abs(e.y-m.y)<4,`${relative} ${width}`);
    }
    await effort.selectOption('low'); await save.click();
    await page.waitForFunction(()=>window.current()==='reasoner,low');
    await page.evaluate(()=>window.mount()); await effort.waitFor();
    assert.equal(await effort.inputValue(),'low');
    await effort.selectOption(''); await save.click();
    await page.waitForFunction(()=>window.current()==='reasoner');
    await model.selectOption('ordinary'); await effort.waitFor({state:'detached'});
    await model.selectOption('reasoner'); await effort.waitFor();
    assert.equal(await effort.inputValue(),'');
    console.log(relative+': OK');await page.close();
  }
} finally {await browser.close();}
