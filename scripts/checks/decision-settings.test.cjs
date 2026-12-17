// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// Web / Avatar の実SFCをコンパイルし、通信をモックして取得・編集・保存を検証する。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const root = path.resolve(__dirname, '../..');

for (const [project, relative] of [
  ['frontend_web', 'src/components/AiDiy/dialog/AI設定再起動.vue'],
  ['frontend_avatar', 'src/dialog/AI設定再起動.vue'],
]) {
  const req = createRequire(path.join(root, project, 'package.json'));
  const vue = req('vue');
  const {parse, compileScript, compileTemplate} = req('@vue/compiler-sfc');
  const ts = req('typescript');
  const {renderToString} = req('@vue/server-renderer');
  const filename = path.join(root, project, relative);
  const source = fs.readFileSync(filename, 'utf8');
  const {descriptor} = parse(source, {filename});
  const script = compileScript(descriptor, {id: project});
  const template = compileTemplate({source: descriptor.template.content, filename, id: project, compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);

  function fixture(settings = {}, catalogs = {}) {
    const calls = [];
    let saved = {...settings};
    const api = {post: async (url, body) => {
      calls.push({url, body});
      if (url.endsWith('/取得')) return {data: {status: 'OK', data: {モデル設定: {...saved}, available_models: catalogs}}};
      if (body.save) saved = {...saved, ...body.モデル設定};
      return {data: {status: 'OK'}};
    }};
    function evaluate(code) {
      const exports = {};
      const js = ts.transpileModule(code, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
      vm.runInNewContext(js, {exports, require(name) {
        if (name.endsWith('/aidiy-model-effort.mjs')) return require('../aidiy-model-effort.mjs');
        if (name.endsWith('.css')) return {};
        if (name.endsWith('/モデル選択.vue')) {
          const file = path.join(root, 'frontend_aide/src/components/共通表示/モデル選択.vue');
          return evaluate(compileScript(parse(fs.readFileSync(file, 'utf8')).descriptor, {id:'model-effort', inlineTemplate:true}).content);
        }
        if (name === 'vue') return {...vue, onMounted() {}};
        if (name === '@/api/client') return {default: api};
        if (name.includes('qAlert')) return {qConfirm: async () => true, qAlert() {}, qMessage() {}};
        if (name.endsWith('.vue')) return {default: {render: () => null}};
        throw new Error('Unexpected import: ' + name);
      }, console});
      return exports;
    }
    const component = evaluate(script.content).default;
    const scope = vue.effectScope();
    const props = {isOpen: false, sessionId: 'fixture'};
    const bindings = scope.run(() => component.setup(props, {expose() {}, emit() {}}));
    return {bindings, calls, stop: () => scope.stop(), render: async () => {
      const render = evaluate(template.code).render;
      return renderToString(vue.createSSRApp({props: ['isOpen', 'sessionId'], render, setup: () => bindings}, {isOpen: true, sessionId: props.sessionId}));
    }};
  }


  const fields = [
    ['DECISION_OPENAI_MODEL','openai_decisions'], ['DECISION_OPENAI_OAUTH_MODEL','openai_oauth'],
    ['DECISION_GOOGLE_AGY_MODEL','google_agy'], ['DECISION_FREEAI_DECISIONS_MODEL','freeai_decisions'],
    ['DECISION_GOOGLE_DECISIONS_MODEL','google_decisions'], ['DECISION_GOOGLE_MODEL','google_chat'], ['DECISION_FREEAI_MODEL','freeai_chat'],
  ];
  const expectedDefault=key=>/^(DECISION)_(GOOGLE_AGY|GOOGLE|FREEAI)_MODEL$/.test(key)?'gemini-4-hydrogen':'auto';
  test(project + ': 新規5モデルの既定値とCHAT→LIVE→DECISION→CODE→TASK→TEAM順', async () => {
    const f=fixture();
    try {
      const b=f.bindings;await b.loadConfig();
      assert.equal(b.selections.decisionAi,'auto');
      const html=await f.render();
      const visible = ['DECISION_OPENAI_OAUTH_MODEL','DECISION_GOOGLE_AGY_MODEL','DECISION_FREEAI_DECISIONS_MODEL',
        'DECISION_GOOGLE_DECISIONS_MODEL','DECISION_OPENAI_MODEL'];
      assert.deepEqual([...b.decisionAiOptions.value], ['auto','openai_oauth','google_agy','freeai_decisions','google_decisions','openai_decisions']);
      const labels=['CHAT_AI_NAME:','LIVE_AI_NAME:','DECISION_AI_NAME:', ...visible.map(key=>key+':'),'Code AI Setting','TASK_AI_NAME:','TEAM_AI_NAME:'];
      for(let i=1;i<labels.length;i++) assert.ok(html.indexOf(labels[i])>html.indexOf(labels[i-1]),labels[i]);
      for(const [key] of fields){assert.equal(b.decisionModels[key],expectedDefault(key));assert.equal(html.includes('id="config-'+key+'"'), visible.includes(key));}
      const saved=b.buildNextSettings();assert.ok(!('DECISION_AI_MODEL' in saved));
      assert.doesNotMatch(source,/gpt-6-luna|gemini-flash-lite-latest|decision_fixed_models/);
    } finally {f.stop();}
  });
  test(project + ': 方式別の独立候補・保存再取得・再起動要求', async () => {
    const models=Object.fromEntries(fields.map(([key,provider])=>[key,provider+'-saved']));
    const f=fixture({DECISION_AI_NAME:'auto',...models,CUSTOM:'keep'},{decision_models:Object.fromEntries(fields.map(([key,provider])=>[provider,{[provider+'-new']:'retrieved'}]))});
    try {
      const b=f.bindings;await b.loadConfig();
      for(const field of b.decisionFields){
        assert.deepEqual(Array.from(b.decisionModelOptions(field),o=>o.value),['auto',field.provider+'-new',field.provider+'-saved']);
        b.decisionModels[field.key]=field.provider+'-new';
      }
      b.selections.decisionAi='openai_decisions';await b.handleSaveOnly();
      const saved=f.calls.at(-1).body;
      assert.equal(saved.save,true);assert.equal(saved.モデル設定.CUSTOM,undefined);
      assert.ok(Object.values(saved.再起動要求).every(value=>value===false));
      await b.loadConfig();
      for(const [key,provider] of fields){assert.equal(saved.モデル設定[key],provider+'-new');assert.equal(b.decisionModels[key],provider+'-new');}
      b.handleSave();await vue.nextTick();
      assert.equal(f.calls.at(-1).body.再起動要求.reboot_tools,true);
      assert.deepEqual({...f.calls.at(-1).body.モデル設定},{});
    } finally {f.stop();}
  });
  test(project + ': 別名を保持し方式別キーがなければautoで表示する', async () => {
    const f=fixture({DECISION_AI_NAME:'openai_jsonchat',DECISION_OPENAI_MODEL:'auto'}, {decision_models:{openai_oauth:{known:'known'}}});
    try {
      const b=f.bindings;await b.loadConfig();
      assert.ok(b.decisionAiOptions.value.includes('openai_jsonchat'));
      assert.equal(b.decisionModels.DECISION_OPENAI_MODEL,'auto');
      for(const [key] of fields.slice(1))assert.equal(b.decisionModels[key],expectedDefault(key));
      assert.ok(b.decisionModelOptions(b.decisionFields.find(f=>f.key==='DECISION_OPENAI_OAUTH_MODEL')).some(o=>o.value==='known'));
      await b.handleSaveOnly();await b.loadConfig();
      assert.ok(!('DECISION_AI_MODEL' in b.buildNextSettings()));
      assert.equal(b.selections.decisionAi,'openai_jsonchat');
      assert.deepEqual({...b.buildNextSettings()},{});
    } finally {f.stop();}
  });
  test(project + ': 全5方式でDiag候補変更後のモデルを選択・保存・再読込', async () => {
    const catalogs={decision_models:{}};const f=fixture({},catalogs);
    try {
      const b=f.bindings;
      for(const [key,provider] of fields){
        catalogs.decision_models[provider]={'new-from-diag':'retrieved'};
        await b.loadConfig();b.selections.decisionAi=provider;await vue.nextTick();
        assert.ok(b.decisionModelOptions(b.decisionFields.find(f=>f.key===key)).some(o=>o.value==='new-from-diag'));
        assert.doesNotMatch(await f.render(),new RegExp('id="config-'+key+'"[^>]*disabled'));
        b.decisionModels[key]='new-from-diag';await b.handleSaveOnly();await b.loadConfig();
        assert.equal(b.decisionModels[key],'new-from-diag');
      }
    } finally {f.stop();}
  });
  test(project + ': 候補未取得でも他設定・未掲載値を失わない', async () => {
    const settings={CHAT_AI_NAME:'saved-chat',LIVE_AI_NAME:'saved-live',CODE_AI1_NAME:'saved-code',CODE_AI1_MODEL:'saved-model',TASK_AI_NAME:'saved-task',TASK_AI_MODEL_plan:'saved-plan',CUSTOM:'keep',PREDICTION_AIDIY_PI_MODEL:'openai_oauth/pi-retained',PREDICTION_AIDIY_CODEX_MODEL:'openai_oauth/codex-retained',DECISION_AI_NAME:'future-provider',DECISION_FREEAI_MODEL:'future-model'};
    const f=fixture(settings);
    try {
      const b=f.bindings;await b.loadConfig();assert.match(await f.render(),/取得済み候補はありません/);
      b.selections.decisionAi='freeai_chat';await b.handleSaveOnly();
      assert.deepEqual({...f.calls.at(-1).body.モデル設定},{DECISION_AI_NAME:'freeai_chat'});
      await b.loadConfig();assert.equal(b.decisionModels.DECISION_FREEAI_MODEL,'future-model');
    } finally {f.stop();}
  });
  test(project + ': aidiy_geminiを手動で選択・保存・再読込でき、autoでは選ばない', async () => {
    const model = 'google_oauth/gemini-4-neon';
    const key = 'PREDICTION_AIDIY_GEMINI_MODEL';
    const f = fixture({PREDICTION_AI_NAME:'auto'}, {
      prediction_models:{aidiy_gemini:{[model]:'Gemini candidate'}},
    });
    try {
      const b = f.bindings;
      await b.loadConfig();
      assert.equal(b.predictionResolvedAi.value, '');
      assert.ok(b.predictionAiOptions.value.includes('aidiy_gemini'));
      assert.match(await f.render(), /<option value="aidiy_gemini">aidiy_gemini<\/option>/);
      b.selections.predictionAi = 'aidiy_gemini';
      assert.equal(b.predictionResolvedAi.value, 'aidiy_gemini');
      assert.equal(b.predictionHasCandidates.value, true);
      const field = b.predictionFields.find(({key: fieldKey}) => fieldKey === key);
      assert.ok(b.predictionModelOptions(field).some(option => option.value === model));
      b.predictionModels[key] = model;
      await b.handleSaveOnly();
      assert.deepEqual({...f.calls.at(-1).body.モデル設定}, {PREDICTION_AI_NAME:'aidiy_gemini',[key]:model});
      await b.loadConfig();
      assert.equal(b.selections.predictionAi, 'aidiy_gemini');
      assert.equal(b.predictionModels[key], model);
      assert.doesNotMatch(await f.render(), /aidiy_gemini（保持値・未対応）/);
    } finally {f.stop();}
  });
}
