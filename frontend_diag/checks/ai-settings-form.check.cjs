// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const req = createRequire(path.join(__dirname, '../ui/package.json'));
const vue = req('vue');
const {parse, compileScript, compileTemplate} = req('@vue/compiler-sfc');
const {transformSync} = req('esbuild');
const source = fs.readFileSync(path.join(__dirname, '../diag/ui/dialog/AI設定再起動.vue'), 'utf8');
function form(request, confirm = () => true) {
  const {descriptor} = parse(source);
  const code = transformSync(compileScript(descriptor, {id:'test'}).content, {format:'cjs'}).code;
  const module = {exports:{}};
  vm.runInNewContext(code, {module, exports:module.exports, window:{confirm}, require: name => name.endsWith('/aidiy-model-effort.mjs') ? require('../../scripts/aidiy-model-effort.mjs') : ({...vue, onBeforeUnmount:()=>{}})});
  const props = vue.reactive({isOpen:true, sessionId:'mock-session', request});
  const events = [];
  const scope = vue.effectScope();
  const state = scope.run(() => module.exports.default.setup(props, {expose(){}, emit:(...e)=>events.push(e)}));
  return {state, props, events, stop:()=>scope.stop()};
}
const tick = async () => { for(let i=0;i<5;i++) await vue.nextTick(); };
const ok = () => ({data:{status:'OK',data:{available_models:{}, モデル設定:{CODE_BASE_PATH:'mock-original'}}}});
test('embedded form compiles and exposes exactly three footer actions', () => {
  const {descriptor,errors}=parse(source);
  assert.equal(errors.length,0);
  assert.equal(compileTemplate({source:descriptor.template.content,id:'test'}).errors.length,0);
  const footer=descriptor.template.content.split('class="config-panel-actions"')[1];
  assert.equal((footer.match(/<button/g)||[]).length,3);
  assert.match(footer,/>書込み<\/button>/);
  assert.doesNotMatch(source,/リセット:\s*true|submitSettings|function handleSave\(/);
});
test('load failure blocks writes, retry succeeds and write preserves saved edits on repeated saves', async () => {
  const calls=[]; let fail=true;
  const f=form(async (p,b)=>{calls.push([p,b]); if(fail) throw Error('private-secret'); return ok();});
  await tick();
  assert.equal(f.state.canSave.value,false);
  assert.doesNotMatch(f.state.errorMessage.value,/private-secret/);
  await f.state.handleSaveOnly(); assert.equal(calls.length,1);
  fail=false; await f.state.loadConfig(); await tick();
  f.state.selections.codeBasePath='mock-new';
  await f.state.handleSaveOnly(); await f.state.handleSaveOnly();
  assert.equal(calls.length,3); // 再押下で未編集の設定を再送しない。
  for(const [,body] of calls.slice(2)) {
    assert.equal(body.モデル設定.CODE_BASE_PATH,'mock-new');
    assert.equal(body.save,true);
    assert.ok(Object.values(body.再起動要求).every(x=>x===false));
  }
  f.stop();
});
test('duplicate writes blocked and session change invalidates pending completion', async () => {
  let resolve; let writes=0;
  const f=form(async (p)=>p.endsWith('取得')?ok(): (writes++, await new Promise(r=>{resolve=r;})));
  await tick();
  f.state.selections.codeBasePath="changed";
  const pending=f.state.handleSaveOnly(); await f.state.handleSaveOnly();
  assert.equal(writes,1);
  assert.equal(f.state.writing.value,true);
  f.state.handleCancel();
  assert.ok(!f.events.some(e=>e[0]==='close'));
  f.props.isOpen=false; resolve(ok()); await pending;
  assert.equal(f.state.notice.value,''); assert.equal(f.state.hasLoadedConfig.value,false);
  f.stop();
});
test('restart requires confirmation and does not persist or reset configured defaults', async () => {
  const calls=[]; let confirmed=false;
  const f=form(async (p,b)=>{calls.push([p,b]); return ok();},()=>confirmed);
  await tick(); await f.state.handleResetReboot(); assert.equal(calls.length,1);
  confirmed=true; await f.state.handleResetReboot();
  const b=calls[1][1];
  assert.equal(b.save,false); assert.equal(b.リセット,undefined);
  assert.equal(Object.keys(b.モデル設定).length,0);
  assert.equal(Object.values(b.再起動要求).length,6);
  assert.ok(Object.values(b.再起動要求).every(x=>x===true));
  assert.ok(f.events.some(e=>e[0]==='saved')); 
  f.stop();
});
test('cancel invalidates delayed load and never writes', async () => {
  let resolve;
  const f=form(()=>new Promise(r=>{resolve=r;}));
  f.state.handleCancel(); resolve(ok()); await tick();
  assert.equal(f.state.hasLoadedConfig.value,false);
  assert.equal(f.events[0][0],'close'); f.stop();
});

test('openrt_free uses an independent setting and keeps paid OpenRouter selections on repeated switches and saves', async () => {
  const settings = {CHAT_AI_NAME:'openrt_chat',CHAT_OPENRT_MODEL:'vendor/paid',CHAT_OPENRT_FREE_MODEL:'auto'};
  const calls=[];
  const f=form(async (p,b)=>{
    calls.push([p,b]);
    if(b?.save) Object.assign(settings,b.モデル設定);
    return {data:{status:'OK',data:{モデル設定:{...settings},available_models:{chat_models:{openrt_chat:{'vendor/paid':'Paid'},openrt_free:{'vendor/new:free':'Free','vendor/other:free':'Other'}}}}}};
  });
  try {
    await tick();
    assert.ok(f.state.chatAiOptions.value.includes('openrt_free'));
    f.state.selections.chatAi='openrt_free';await tick();
    assert.equal(f.state.selections.chatModel,'vendor/new:free');
    f.state.selections.chatModel='vendor/other:free';
    await f.state.handleSaveOnly();
    assert.equal(calls.at(-1)[1].モデル設定.CHAT_OPENRT_FREE_MODEL,'vendor/other:free');
    assert.equal(settings.CHAT_OPENRT_MODEL,'vendor/paid');
    await f.state.loadConfig();await tick();
    assert.equal(f.state.selections.chatAi,'openrt_free');
    assert.equal(f.state.selections.chatModel,'vendor/other:free');
    f.state.selections.chatAi='openrt_chat';await tick();
    assert.equal(f.state.selections.chatModel,'vendor/paid');
    f.state.selections.chatAi='openrt_free';await tick();
    assert.equal(f.state.selections.chatModel,'vendor/other:free');
  } finally {f.stop();}
});
test('missing or empty free catalog follows normal provider selection', async () => {
  for(const free of [{},{openrt_free:{}}]){
    const f=form(async()=>({data:{status:'OK',data:{モデル設定:{CHAT_AI_NAME:'openrt_free',CHAT_OPENRT_FREE_MODEL:'auto',CHAT_OPENRT_MODEL:'vendor/paid'},available_models:{chat_models:{openrt_chat:{'vendor/paid':'Paid'},...free}}}}}));
    try {
      await tick();
      assert.equal(f.state.selections.chatAi,free.openrt_free?'openrt_free':'openrt_chat');
      assert.equal(f.state.selections.chatModel,free.openrt_free?'':'vendor/paid');
      assert.equal(f.state.buildNextSettings().CHAT_OPENRT_FREE_MODEL,undefined);
    } finally {f.stop();}
  }
});

test('google_agy is explicit and an old catalogue cannot replace a saved OAuth model', async () => {
  const fixture = (settings,chat_models) => form(async()=>({data:{status:'OK',data:{モデル設定:settings,available_models:{chat_models}}}}));
  const saved=fixture({CHAT_AI_NAME:'google_agy',CHAT_GOOGLE_AGY_MODEL:'saved-agy'},{google_chat:{api:'API'}});
  const unset=fixture({}, {google_agy:{auto:'AGY'},google_chat:{api:'API'}});
  try {
    await tick();
    assert.equal(saved.state.selections.chatAi,'');
    assert.ok(!saved.state.chatAiOptions.value.includes('google_agy'));
    assert.equal(saved.state.buildNextSettings().CHAT_AI_NAME,undefined);
    assert.equal(saved.state.buildNextSettings().CHAT_GOOGLE_AGY_MODEL,undefined);
    assert.equal(unset.state.selections.chatAi,'google_chat');
  } finally {saved.stop();unset.stop();}
});

test('AGY uses the same slot selector and keeps the default unchanged when the model list is unavailable', async () => {
  const settings={CHAT_AI_NAME:'google_agy',CHAT_GOOGLE_AGY_MODEL:'chat-old',CHAT_GOOGLE_MODEL:'api-saved',
    CODE_AGY_CLI_MODEL:'code-old',CODE_ANTIGRAVITY_CLI_MODEL:'legacy-saved',CODE_AI4_NAME:'antigravity_cli',CODE_AI4_MODEL:'same'};
  let available=true;
  const f=form(async (p,b)=>{
    if(b?.save) Object.assign(settings,b.モデル設定);
    const available_models=available?{chat_models:{google_agy:{'chat-new':'Chat'}},code_models:{antigravity_cli:{same:'Same'},agy_cli:{'code-new':'Code','code-old':'Saved default'}}}:{};
    return {data:{status:'OK',data:{モデル設定:{...settings},available_models}}};
  });
  try {
    await tick();
    assert.doesNotMatch(source,/config-agy-code-model/);
    f.state.selections.chatModel='chat-new';
    assert.equal(f.state.selections.codeModel4,'same');
    assert.deepEqual(Array.from(f.state.codeAiOptions.value), ['antigravity_cli','agy_cli']);
    f.state.selections.codeAi4='agy_cli';
    f.state.handleCodeAiChange(4);
    assert.equal(f.state.selections.codeModel4,'code-old');
    f.state.selections.codeModel4='code-new';
    await f.state.handleSaveOnly();
    assert.equal(settings.CHAT_GOOGLE_AGY_MODEL,'chat-new');
    assert.equal(settings.CODE_AGY_CLI_MODEL,'code-old');
    assert.equal(settings.CODE_AI4_MODEL,'code-new');
    available=false;
    await f.state.loadConfig();
    await f.state.handleSaveOnly();
    assert.equal(settings.CHAT_AI_NAME,'google_agy');
    assert.equal(settings.CHAT_GOOGLE_AGY_MODEL,'chat-new');
    assert.equal(settings.CHAT_GOOGLE_MODEL,'api-saved');
    assert.equal(settings.CODE_AGY_CLI_MODEL,'code-old');
    assert.equal(settings.CODE_AI4_MODEL,'code-new');
    assert.equal(settings.CODE_ANTIGRAVITY_CLI_MODEL,'legacy-saved');
    assert.equal(settings.CODE_AI4_NAME,'agy_cli');
  } finally {f.stop();}
});

test('OpenAI Live persists across a reopen with an older Diag catalog', async () => {
  let settings = {LIVE_AI_NAME:'freeai_live',LIVE_OPENAI_MODEL:'saved-openai',LIVE_OPENAI_VOICE:'marin'};
  let live_models = {freeai_live:{first:'FreeAI'},openai_live:{'saved-openai':'OpenAI'}};
  const f=form(async (path, body)=>{
    if(path.endsWith('/設定')){
      assert.equal(body.save,true);
      assert.equal(body.モデル設定.LIVE_AI_NAME,'openai_live');
      assert.equal(body.モデル設定.LIVE_OPENAI_VOICE,undefined);
      settings={...settings,...body.モデル設定};
      return {data:{status:'OK'}};
    }
    return {data:{status:'OK',data:{モデル設定:{...settings},available_models:{live_models}}}};
  });
  try {
    await tick();
    f.state.selections.liveAi='openai_live';
    await tick();
    await f.state.handleSaveOnly();
    live_models={freeai_live:{first:'FreeAI'}};
    f.props.isOpen=false;
    f.props.isOpen=true;
    await tick();
    assert.equal(f.state.selections.liveAi,'openai_live');
    assert.deepEqual(Array.from(f.state.liveAiOptions.value),['freeai_live','openai_live']);
    assert.equal(settings.LIVE_OPENAI_MODEL,'saved-openai');
  } finally { f.stop(); }
});

test('CODE1–6 keep out-of-catalog saved providers and models visible after reload and preserve them on write',async()=>{
 const providers=['codex_cli','auto','aidiy_pi','antigravity_cli','opencode_cli','agy_cli'];
 const settings=Object.fromEntries(providers.flatMap((provider,i)=>[[`CODE_AI${i+1}_NAME`,provider],[`CODE_AI${i+1}_MODEL`,`retained-${i+1}`]]));
 const f=form(async(p,b)=>{
  if(b?.save) assert.fail('no changes must not write');
  return {data:{status:'OK',data:{モデル設定:{...settings},available_models:{code_models:{codex_cli:{auto:'Auto'}}}}}};
 });
 try {
  await tick();
  await f.state.loadConfig();
  for(let i=1;i<=6;i++){
   assert.equal(f.state.selections[`codeAi${i}`],settings[`CODE_AI${i}_NAME`]);
   assert.equal(f.state.selections[`codeModel${i}`],settings[`CODE_AI${i}_MODEL`]);
   assert.ok(f.state.codeSlotProviders(i).includes(settings[`CODE_AI${i}_NAME`]));
   const model=f.state[`codeModelOptions${i}`].value.find(item=>item.value===settings[`CODE_AI${i}_MODEL`]);
   assert.match(model.label,/設定値・一覧外/);
  }
  await f.state.handleSaveOnly();
  assert.match(f.state.notice.value,/変更はありません/);
 } finally {f.stop();}
});

test('TASK / TEAM round trip retains all phases and does not revert a save from another screen', async () => {
  const settings={TASK_AI_NAME:'agy_cli',TEAM_AI_NAME:'aidiy_pi',LIVE_AI_NAME:'freeai_live',CODE_BASE_PATH:'../'};
  for(const [i,phase] of ['plan','do','check'].entries()){
    settings[`TASK_AI_MODEL_${phase}`]=`agy-saved-${i}`;
    settings[`TEAM_AI_MODEL_${phase}`]=`pi-saved-${i}`;
  }
  const writes=[];
  const request=async (path,body)=>{
    if(body?.save){writes.push(body.モデル設定);Object.assign(settings,body.モデル設定);}
    return {data:{status:'OK',data:{モデル設定:{...settings},available_models:{code_models:{codex_cli:{one:'One',two:'Two',three:'Three'}}}}}};
  };
  const a=form(request), b=form(request);
  try {
    await tick();
    assert.equal(a.state.selections.taskAi,'agy_cli');
    assert.equal(a.state.selections.teamModelDo,'pi-saved-1');
    assert.ok(a.state.taskProviders.value.includes('agy_cli'));
    assert.match(a.state.taskModelOptions.value.find(o=>o.value==='agy-saved-2').label,/一覧外/);
    a.state.selections.taskAi='codex_cli';a.state.handleTaskAiChange();
    Object.assign(a.state.selections,{taskModelPlan:'one',taskModelDo:'two',taskModelCheck:'three',
      teamAi:'aidiy_pi',teamModelPlan:'review-one',teamModelDo:'review-two',teamModelCheck:'review-three'});
    await a.state.handleSaveOnly();
    assert.equal(settings.TASK_AI_NAME,'codex_cli');
    assert.equal(settings.TASK_AI_MODEL_check,'three');
    assert.equal(settings.TEAM_AI_MODEL_do,'review-two');
    b.state.selections.codeBasePath='different';
    await b.state.handleSaveOnly();
    assert.deepEqual({...writes.at(-1)},{CODE_BASE_PATH:'different'});
    await b.state.loadConfig();
    assert.equal(b.state.selections.taskModelDo,'two');
    assert.equal(b.state.selections.teamModelPlan,'review-one');
    assert.equal(b.state.selections.teamModelCheck,'review-three');
  } finally {a.stop();b.stop();}
});

test('aidiy_gemini is selectable for prediction and round-trips without entering auto resolution', async () => {
  const model = 'google_oauth/gemini-4-neon';
  const key = 'PREDICTION_AIDIY_GEMINI_MODEL';
  const settings = {PREDICTION_AI_NAME:'auto'};
  const available_models = {prediction_models:{aidiy_gemini:{[model]:'Gemini candidate'}}};
  const calls = [];
  const f = form(async (url, body) => {
    calls.push([url, body]);
    if (body?.save) Object.assign(settings, body.モデル設定);
    return {data:{status:'OK',data:{モデル設定:{...settings},available_models}}};
  });
  try {
    const b = f.state;
    await tick();
    assert.equal(b.predictionResolvedAi.value, '');
    assert.ok(b.predictionAiOptions.value.includes('aidiy_gemini'));
    assert.ok(b.predictionProviders.includes('aidiy_gemini'));
    b.selections.predictionAi = 'aidiy_gemini';
    assert.equal(b.predictionResolvedAi.value, 'aidiy_gemini');
    assert.equal(b.predictionHasCandidates.value, true);
    const field = b.predictionFields.find(({key: fieldKey}) => fieldKey === key);
    assert.ok(b.predictionModelOptions(field).some(option => option.value === model));
    b.predictionModels[key] = model;
    await b.handleSaveOnly();
    assert.deepEqual({...calls.at(-1)[1].モデル設定}, {PREDICTION_AI_NAME:'aidiy_gemini',[key]:model});
    await b.loadConfig();
    assert.equal(b.selections.predictionAi, 'aidiy_gemini');
    assert.equal(b.predictionModels[key], model);
  } finally {f.stop();}
});
