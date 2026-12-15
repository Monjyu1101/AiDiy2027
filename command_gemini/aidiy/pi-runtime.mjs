// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// AiDiy の公開利用条件は LICENSE を参照。
// Gemini のエージェント処理は維持し、モデル通信だけを同梱 Pi の実装で行う。
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const emptyUsage=()=>({input:0,output:0,cacheRead:0,cacheWrite:0,totalTokens:0,cost:{input:0,output:0,cacheRead:0,cacheWrite:0,total:0}});
const parts=value=>typeof value==='string'?[{text:value}]:Array.isArray(value)?value:value?.parts??(value&&('text' in value||'functionCall' in value||'functionResponse' in value||'inlineData' in value)?[value]:[]);
const signaturePrefix='aidiy-pi:';
function signature(part) {
  if(!part.thoughtSignature?.startsWith(signaturePrefix))return {};
  try{const value=JSON.parse(Buffer.from(part.thoughtSignature.slice(signaturePrefix.length),'base64').toString('utf8'));
    return Object.fromEntries(['textSignature','thinkingSignature','thoughtSignature'].filter(key=>typeof value?.[key]==='string').map(key=>[key,value[key]]));
  }catch{return {};}
}
const pack=value=>signaturePrefix+Buffer.from(JSON.stringify(value),'utf8').toString('base64');

export function geminiContext(request,model) {
  const messages=[], pending=[];
  let sequence=0;
  const input=typeof request.contents==='string'?[{role:'user',parts:[{text:request.contents}]}]:
    Array.isArray(request.contents)?request.contents:[request.contents];
  for(const entry of input) {
    if(!entry)continue;
    const role=entry.role==='model'?'assistant':'user';
    const content=[];
    const flush=()=>{
      if(!content.length)return;
      messages.push(role==='assistant'?{role,content:[...content],api:model.api,provider:model.provider,model:model.id,
        usage:emptyUsage(),stopReason:content.some(part=>part.type==='toolCall')?'toolUse':'stop',timestamp:Date.now()}:
        {role,content:[...content],timestamp:Date.now()});
      content.length=0;
    };
    for(const part of parts(entry)) {
      if(part.functionCall) {
        const call=part.functionCall;
        const id=call.id||`aidiy_call_${++sequence}`;
        pending.push({name:call.name,id});
        content.push({type:'toolCall',id,name:call.name,arguments:call.args??{},...signature(part)});
      } else if(part.functionResponse) {
        flush();
        const result=part.functionResponse;
        const index=pending.findIndex(call=>result.id?call.id===result.id:call.name===result.name);
        if(index<0)throw Error('ツール結果に対応する呼び出しがありません。');
        const call=pending.splice(index,1)[0];
        messages.push({role:'toolResult',toolCallId:call.id,toolName:result.name,
          content:[{type:'text',text:JSON.stringify(result.response??{})}],
          isError:!!result.response?.error,timestamp:Date.now()});
      } else if(typeof part.text==='string') {
        content.push(part.thought&&role==='assistant'?{type:'thinking',thinking:part.text,...signature(part)}:
          {type:'text',text:part.text,...signature(part)});
      } else if(part.inlineData?.mimeType?.startsWith('image/')) {
        content.push({type:'image',data:part.inlineData.data,mimeType:part.inlineData.mimeType});
      } else {
        throw Error('このプロバイダ経路はテキスト・画像・関数呼び出しのみ対応しています。');
      }
    }
    flush();
  }
  const tools=(request.config?.tools??[]).flatMap(tool=>{
    if(!tool.functionDeclarations)throw Error('このプロバイダ経路では関数ツールを指定してください。');
    return tool.functionDeclarations.map(fn=>({name:fn.name,description:fn.description??'',
      parameters:normalizeSchema(fn.parametersJsonSchema??fn.parameters??{type:'object',properties:{}})}));
  });
  let systemPrompt=parts(request.config?.systemInstruction).map(part=>part.text??'').join('\n');
  if(request.config?.responseMimeType==='application/json') {
    systemPrompt+='\nReturn only valid JSON without Markdown fences.';
    const schema=request.config.responseJsonSchema??request.config.responseSchema;
    if(schema)systemPrompt+='\nJSON Schema: '+JSON.stringify(normalizeSchema(schema));
  }
  return {systemPrompt,messages,tools};
}

function normalizeSchema(value) {
  if(Array.isArray(value))return value.map(normalizeSchema);
  if(!value||typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,
    key==='type'&&typeof item==='string'?item.toLowerCase():normalizeSchema(item)]));
}

export function geminiResponse(message) {
  if(['error','aborted'].includes(message.stopReason))throw Error(message.errorMessage||'モデル要求が中止されました。');
  const output=message.content.map(part=>{
    if(part.type==='text')return {text:part.text,...(part.textSignature?{thoughtSignature:pack({textSignature:part.textSignature})}:{})};
    if(part.type==='thinking')return {text:part.thinking,thought:true,...(part.thinkingSignature?{thoughtSignature:pack({thinkingSignature:part.thinkingSignature})}:{})};
    if(part.type==='toolCall')return {functionCall:{id:part.id,name:part.name,args:part.arguments},
      ...(part.thoughtSignature?{thoughtSignature:pack({thoughtSignature:part.thoughtSignature})}:{})};
    throw Error('モデルから未対応の応答形式を受信しました。');
  });
  const usage=message.usage??emptyUsage();
  return {candidates:[{index:0,content:{role:'model',parts:output},finishReason:message.stopReason==='length'?'MAX_TOKENS':'STOP'}],
    usageMetadata:{promptTokenCount:usage.input+usage.cacheRead+usage.cacheWrite,candidatesTokenCount:usage.output,
      totalTokenCount:usage.totalTokens,cachedContentTokenCount:usage.cacheRead},modelVersion:message.model};
}

export async function loadPiRuntime(root) {
  const load=file=>import(pathToFileURL(join(root,'command_pi',file)).href);
  try {
    await load('packages/coding-agent/src/experimental/source-resolver.ts');
    const [ai,providers,cli]=await Promise.all([load('packages/ai/src/index.ts'),load('aidiy/aidiy-providers.ts'),load('aidiy/aidiy-cli.ts')]);
    return {ai,providers,cli};
  } catch {
    throw Error('共通モデル通信の実行環境がありません。Node.js 22.18以降と command_pi のセットアップを確認してください。');
  }
}

function connectionTimeout(error) {
  // Pi の一部アダプターは例外を AssistantMessage.errorMessage に変換する。
  const code = /\bUND_ERR_CONNECT_TIMEOUT\b|Connect Timeout Error/i;
  for (let current = error, depth = 0; current && depth < 4; current = current.cause, depth++) {
    if (current.code === 'UND_ERR_CONNECT_TIMEOUT' || code.test(typeof current === 'string' ? current : current.message ?? '')) return true;
  }
  return false;
}

function modelHost(baseUrl) {
  try {
    const url = new URL(baseUrl);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.host : '';
  } catch { return ''; }
}

export async function createPiRuntime(root,{runtime}={}) {
  const {ai,providers,cli}=runtime??await loadPiRuntime(root);
  return {
    async generate(request,{provider,model:requested,project,allowCli=false,reasoning}) {
      const signal=request.config?.abortSignal;
      signal?.throwIfAborted();
      const data=JSON.parse(readFileSync(join(root,'_AIDIY/aidiy_diag/aidiy_gemini_models_info.json'),'utf8').replace(/^\uFEFF/,''));
      if(data.形式!==1||data.専用!=='aidiy_gemini')throw Error('Diag の Gemini モデル一覧を再生成してください。');
      const rows=Object.entries(data.models??{}).filter(([id,label])=>id.startsWith(provider+'/')&&typeof label==='string');
      const selected=requested==='auto'&&!rows.some(([id])=>id===provider+'/auto')?
        rows.find(([id])=>!id.endsWith('/same'))?.[0].slice(provider.length+1):requested;
      const id=provider+'/'+selected;
      if(!Object.hasOwn(data.models??{},id))throw Error('指定モデルが Diag の Gemini 一覧にありません。');
      const entry={label:data.models[id],...data.model_info?.[id]};
      const catalog={[provider]:{[selected]:entry}};
      const options={signal,transport:'sse',
        // Codex OAuthはtemperatureを受け付けない。Geminiの既定値も転送しない。
        ...(provider!=='openai_oauth'&&request.config?.temperature!==undefined?{temperature:request.config.temperature}:{}),
        ...(reasoning&&entry.effort_list?.includes(reasoning)?{reasoning:reasoning==='none'?'off':reasoning}:{}),
        ...(request.config?.maxOutputTokens?{maxTokens:request.config.maxOutputTokens}:{})};
      let stream, host = '';
      if(cli.CLI_PROVIDERS.includes(provider)) {
        if(!allowCli)throw Error('外部 CLI 委譲は通常の YOLO モード専用です。Navi・入力予測・読み取り専用では API/OAuth モデルを選択してください。');
        let definition;
        cli.registerCliProviders({on:(name,callback)=>{if(name==='before_agent_start')callback({}, {cwd:project});},
          registerProvider:(name,value)=>{if(name===provider)definition=value;}},root,catalog);
        if(!definition)throw Error('外部 CLI のプロバイダを初期化できません。');
        const model={...definition.models[0],provider,api:definition.api,baseUrl:definition.baseUrl};
        const context=geminiContext(request,model);
        if(context.messages.some(message=>Array.isArray(message.content)&&message.content.some(part=>part.type==='image')))
          throw Error('外部 CLI 委譲はテキスト入力のみ対応しています。');
        stream=definition.streamSimple(model,ai.normalizeContext(context),options);
      } else {
        const models=ai.createModels();
        for(const definition of providers.aidiyProviders(catalog))models.setProvider(definition);
        const model=models.getModel(provider,selected);
        if(!model)throw Error('プロバイダを利用できません。共通設定・共有ログインを確認してください。');
        host = modelHost(model.baseUrl);
        stream=models.streamSimple(model,geminiContext(request,model),options);
      }
      // 関数引数と署名を完成したメッセージ単位で返し、Gemini のツールループへ渡す。
      try {
        const result=await stream.result();
        signal?.throwIfAborted();
        return geminiResponse(result);
      } catch (error) {
        signal?.throwIfAborted();
        if (!host || !connectionTimeout(error)) throw error;
        throw Error(`「${id}」の接続先 ${host} への接続がタイムアウトしました（UND_ERR_CONNECT_TIMEOUT）。HTTP応答を受信していません。同じ端末から接続先への通信または設定済みプロキシを確認してください。別のモデルへは切り替えていません。`);
      }
    },
  };
}
