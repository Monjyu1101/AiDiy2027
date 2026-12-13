// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// Compile both actual settings dialogs and exercise Vue's native-select change binding.
// API responses are synthetic. No services, AI, configuration files or desktop windows are used.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../..');
const flush = async () => { for (let n = 0; n < 30; n++) await Promise.resolve(); };
const copy = value => JSON.parse(JSON.stringify(value));
function fixture(project) {
  const local = createRequire(path.join(root, project, 'package.json'));
  const vue = local('vue'), { parse, compileScript, compileTemplate } = local('@vue/compiler-sfc'), ts = local('typescript');
  const filename = project === 'frontend_web' ? 'src/components/AiDiy/dialog/AI設定再起動.vue' : 'src/dialog/AI設定再起動.vue';
  const settings = { CHAT_AI_NAME: 'openai_chat', CHAT_OPENAI_MODEL: 'chat-one', CHAT_GOOGLE_MODEL: 'gemini-one', CHAT_GOOGLE_AGY_MODEL: 'auto',
    CODE_AGY_CLI_MODEL: 'saved-code-override', CODE_ANTIGRAVITY_CLI_MODEL: 'old-antigravity',
    LIVE_AI_NAME: 'freeai_live', LIVE_FREEAI_MODEL: 'freeai-one', LIVE_FREEAI_VOICE: 'voice-one',
    LIVE_OPENAI_MODEL: 'openai-one', LIVE_OPENAI_VOICE: 'voice-one', DECISION_AI_NAME: 'auto',
    CODE_CODEX_CLI_MODEL: 'auto', CODE_AIDIY_HERMES_MODEL: 'openai_oauth/one', CODE_BASE_PATH: '../', CODE_PERMISSIONS: 'auto',
    TASK_AI_NAME: 'codex_cli', TEAM_AI_NAME: 'codex_cli' };
  for (let i = 1; i <= 6; i++) Object.assign(settings, { [`CODE_AI${i}_NAME`]: 'codex_cli', [`CODE_AI${i}_MODEL`]: 'same' });
  for (const family of ['TASK', 'TEAM']) for (const phase of ['plan', 'do', 'check']) settings[`${family}_AI_MODEL_${phase}`] = 'same';
  for (const field of ['OPENAI', 'OPENAI_OAUTH', 'GOOGLE_AGY', 'GOOGLE', 'FREEAI']) settings[`DECISION_${field}_MODEL`] = 'retained-model';
  const available_models = {
    chat_models: { openai_chat: {'chat-one': 'One', 'chat-two': 'Two'}, google_chat: {'gemini-one': 'One', 'gemini-two': 'Two'}, google_agy: {auto: 'Auto', 'agy-chat': 'Chat'} },
    live_models: { freeai_live: {'freeai-one': 'One', 'freeai-two': 'Two'}, openai_live: {'openai-one': 'One', 'openai-two': 'Two'} },
    live_voices: { freeai_live: {'voice-one': 'One', 'voice-two': 'Two'}, openai_live: {'voice-one': 'One', 'voice-two': 'Two'} },
    code_models: { agy_cli: {auto: 'Auto', 'agy-code': 'Code', 'saved-code-override': 'Saved default'}, codex_cli: {auto: 'Auto', same: 'Same', custom: 'Custom'}, aidiy_hermes: {'openai_oauth/one': 'One', 'openai_oauth/two': 'Two'} },
    decision_models: Object.fromEntries(['openai_decisions', 'openai_oauth', 'google_agy', 'google_chat', 'freeai_chat'].map(id => [id, {'decision-one': 'One', 'decision-two': 'Two'}])),
  };
  const calls = [], emitted = [], module = {exports: {}}, props = { isOpen: false, sessionId: 'fixture' };
  // 共通のモデル選択も実物をコンパイルし、子のchangeと親のv-modelを一緒に検証する。
  const pickerFile = path.join(root, 'frontend_aide/src/components/共通表示/モデル選択.vue');
  const picker = compileScript(parse(fs.readFileSync(pickerFile, 'utf8')).descriptor,
    {id:'model-picker-test', inlineTemplate:true, genDefaultAs:'picker'});
  const pickerJs = ts.transpileModule(picker.content + '\nmodule.exports=picker;', {
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
  }).outputText;
  let slots;
  const child = {exports:{}};
  vm.runInNewContext(pickerJs, {module:child,exports:child.exports,require(id){
    if (id === 'vue') return {...vue,useSlots:()=>slots,renderSlot:(s,name)=>s[name]()};
    if (id.endsWith('.css')) return {};
    if (id.endsWith('/scripts/aidiy-model-effort.mjs')) return require('../../scripts/aidiy-model-effort.mjs');
    throw Error(`Unexpected picker dependency: ${id}`);
  }});
  const { descriptor } = parse(fs.readFileSync(path.join(root, project, filename), 'utf8'));
  const script = compileScript(descriptor, {id: 'settings-popup-test', genDefaultAs: 'component'});
  const template = compileTemplate({source: descriptor.template.content, filename, id: 'settings-popup-test', compilerOptions: {bindingMetadata: script.bindings}});
  assert.deepEqual(template.errors, []);
  const compiled = ts.transpileModule(`${script.content}\n${template.code}\ncomponent.render=render;module.exports=component;`, { compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS} }).outputText;
  vm.runInNewContext(compiled, { module, exports: module.exports, console,
    require(id) {
      if (id === 'vue') return {...vue, onMounted() {}, withDirectives: node => node};
      if (id.endsWith('/api/client')) return {default: {post: async (url, body) => {
        calls.push({url, body: copy(body)});
        if (url.endsWith('/設定') && body.save) Object.assign(settings, body.モデル設定);
        return {data: {status: 'OK', data: {available_models, モデル設定: copy(settings)}}};
      }}};
      if (id.endsWith('/utils/qAlert')) return {qAlert: async () => {}, qMessage: async () => {}, qConfirm: async () => true};
      if (id.endsWith('/モデル選択.vue')) return {default: child.exports};
      if (id.endsWith('.vue')) return {default: {render: () => null}};
      if (id.endsWith('/scripts/aidiy-model-effort.mjs')) return require('../../scripts/aidiy-model-effort.mjs');
      throw Error(`Unexpected dependency: ${id}`);
    },
  });
  const scope = vue.effectScope(), component = module.exports;
  const data = scope.run(() => component.setup(props, {expose() {}, emit: (...args) => emitted.push(args)}));
  const walk = (node, predicate) => {
    if (predicate(node)) return node;
    const children = Array.isArray(node?.children) ? node.children : node?.children?.default?.() || [];
    for (const child of children) {const found = walk(child, predicate);if (found) return found;}
  };
  const render = () => component.render({}, [], {...props, isOpen: true}, vue.proxyRefs(data), {}, {});
  const control = id => {
    const node = walk(render(), node => node?.props?.id === id && (node.type === 'select' || node.type === child.exports));
    if (node?.type !== child.exports) return node;
    slots = node.children;
    const emit = (event,value) => node.props[event === 'change' ? 'onChange' : 'onUpdate:modelValue']?.(value);
    const draw = scope.run(()=>child.exports.setup(node.props,{emit,expose(){}}));
    const model = draw({$attrs:{id,disabled:node.props.disabled},$slots:slots},[]).children[0];
    return {...model,children:slots.default(),picker:true};
  };
  return { data, calls, emitted, render, control, settings, available_models,
    async load() {await data.loadConfig();await flush();assert.equal(data.errorMessage.value, '');},
    async choose(id, value) {
      const node = control(id);assert.ok(node, id);assert.ok(!node.props.disabled, id);
      const el = new EventTarget(), options = [];
      walk(node, child => {if (child?.type === 'option') options.push({_value: child.props.value, selected: false});return false;});
      Object.assign(el, {options, multiple: false});
      Object.defineProperty(el, 'selectedIndex', {get: () => options.findIndex(o => o.selected), set: index => options.forEach((o, i) => o.selected = i === index)});
      if (node.picker) Object.defineProperty(el,'value',{get:()=>options[el.selectedIndex]?._value});
      else {
        vue.vModelSelect.created(el, {value: '', modifiers: {}}, node);
        vue.vModelSelect.mounted(el, {value: '', modifiers: {}});
      }
      el.addEventListener('change', event => {for (const fn of [node.props.onChange].flat().filter(Boolean)) fn(event);});
      el.selectedIndex = options.findIndex(o => o._value === value);assert.notEqual(el.selectedIndex, -1, `${id}: ${value}`);
      el.dispatchEvent(new Event('change'));await flush();
    },
    async save() {await data.handleSaveOnly();await flush();return calls.filter(c => c.url.endsWith('/設定')).at(-1)?.body;},
    close() {scope.stop();},
  };
}
for (const project of ['frontend_web', 'frontend_avatar']) {
  test(`${project}: native select events commit Chat, Live, voice and all five Decision model fields`, async () => {
    const f = fixture(project);
    try {
      await f.load();
      await f.choose('config-chat-ai-select', 'google_chat');await f.choose('config-chat-model-select', 'gemini-two');
      await f.choose('config-live-ai-select', 'openai_live');await f.choose('config-live-model-select', 'openai-two');await f.choose('config-live-voice-select', 'voice-two');
      await f.choose('config-decision-ai-select', 'openai_oauth');
      for (const field of ['OPENAI', 'OPENAI_OAUTH', 'GOOGLE_AGY', 'GOOGLE', 'FREEAI']) await f.choose(`config-DECISION_${field}_MODEL`, 'decision-two');
      const sent = (await f.save()).モデル設定;
      assert.equal(sent.CHAT_AI_NAME, 'google_chat');assert.equal(sent.CHAT_GOOGLE_MODEL, 'gemini-two');
      assert.equal(sent.LIVE_AI_NAME, 'openai_live');assert.equal(sent.LIVE_OPENAI_MODEL, 'openai-two');assert.equal(sent.LIVE_OPENAI_VOICE, 'voice-two');
      assert.equal(sent.DECISION_AI_NAME, 'openai_oauth');
      for (const field of ['OPENAI', 'OPENAI_OAUTH', 'GOOGLE_AGY', 'GOOGLE', 'FREEAI']) assert.equal(sent[`DECISION_${field}_MODEL`], 'decision-two');
    } finally {f.close();}
  });
  test(`${project}: every Code slot and Task/Team phase commits via its actual select event`, async () => {
    const f = fixture(project);
    try {
      await f.load();
      for (let i = 1; i <= 6; i++) {
        await f.choose(`config-code-ai${i}-select`, 'aidiy_hermes');
        await f.choose(`config-code-model${i}-select`, 'openai_oauth/two');
      }
      for (const family of ['task', 'team']) {
        await f.choose(`config-${family}-ai-select`, 'aidiy_hermes');
        for (const phase of ['plan', 'do', 'check']) await f.choose(`config-${family}-model-${phase}-select`, 'openai_oauth/two');
      }
      const sent = (await f.save()).モデル設定;
      for (let i = 1; i <= 6; i++) {assert.equal(sent[`CODE_AI${i}_NAME`], 'aidiy_hermes');assert.equal(sent[`CODE_AI${i}_MODEL`], 'openai_oauth/two');}
      for (const family of ['TASK', 'TEAM']) {assert.equal(sent[`${family}_AI_NAME`], 'aidiy_hermes');for (const phase of ['plan', 'do', 'check']) assert.equal(sent[`${family}_AI_MODEL_${phase}`], 'openai_oauth/two');}
    } finally {f.close();}
  });
  test(`${project}: independent OAuth models save and reload without changing API or legacy settings`, async () => {
    const f = fixture(project);
    try {
      await f.load();
      assert.equal(f.calls[0].body.保存済み, true);
      assert.equal(f.control('config-agy-code-model'), undefined);
      await f.choose('config-chat-ai-select', 'google_agy');
      await f.choose('config-chat-model-select', 'agy-chat');
      assert.equal(f.data.selections.codeModel4, 'same');
      await f.choose('config-code-ai4-select', 'agy_cli');
      assert.equal(f.data.selections.codeModel4, 'saved-code-override');
      await f.choose('config-code-model4-select', 'agy-code');
      const sent = (await f.save()).モデル設定;
      assert.equal(sent.CHAT_AI_NAME, 'google_agy');
      assert.equal(sent.CHAT_GOOGLE_AGY_MODEL, 'agy-chat');
      assert.equal(sent.CHAT_GOOGLE_MODEL, undefined);
      assert.equal(sent.CODE_AGY_CLI_MODEL, undefined);
      assert.equal(sent.CODE_ANTIGRAVITY_CLI_MODEL, undefined);
      assert.equal(sent.CODE_AI4_NAME, 'agy_cli');
      assert.equal(sent.CODE_AI4_MODEL, 'agy-code');
      await f.choose('config-chat-ai-select', 'google_chat');
      await f.choose('config-chat-ai-select', 'google_agy');
      assert.equal(f.data.selections.chatModel, 'agy-chat');
      await f.load();
      assert.equal(f.data.selections.chatAi, 'google_agy');
      assert.equal(f.data.selections.codeAi4, 'agy_cli');
      assert.equal(f.data.selections.codeModel4, 'agy-code');
    } finally {f.close();}
  });
  test(`${project}: cancel after selecting a model does not send a save request`, async () => {
    const f = fixture(project);
    try {
      await f.load();await f.choose('config-chat-model-select', 'chat-two');
      f.data.handleCancel();await flush();
      assert.equal(f.calls.filter(c => c.url.endsWith('/設定')).length, 0);
      assert.ok(f.emitted.some(([name]) => name === 'close'));
    } finally {f.close();}
  });
}

for (const project of ['frontend_web', 'frontend_avatar']) {
  test(`${project}: stale settings screen cannot restore older TASK or TEAM preferences`, async () => {
    const f=fixture(project);
    try {
      await f.load();
      Object.assign(f.settings,{TASK_AI_NAME:'agy_cli',TASK_AI_MODEL_plan:'missing-task', TEAM_AI_NAME:'aidiy_pi',TEAM_AI_MODEL_check:'missing-team'});
      delete f.available_models.code_models.agy_cli;
      await f.choose('config-chat-model-select','chat-two');
      const saved=(await f.save()).モデル設定;
      assert.deepEqual(saved,{CHAT_OPENAI_MODEL:'chat-two'});
      await f.load();
      assert.equal(f.data.selections.taskAi,'agy_cli');
      assert.equal(f.data.selections.teamAi,'aidiy_pi');
      assert.equal(f.data.selections.taskModelPlan,'missing-task');
      assert.equal(f.data.selections.teamModelCheck,'missing-team');
      await f.choose('config-team-model-check-select','missing-team');
    } finally {f.close();}
  });
}
