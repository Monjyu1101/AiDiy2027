// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {modelEfforts} from './aidiy-model-effort.mjs';

// 候補一覧を増減せず、Diagで確認済みの能力情報だけを付加する。
export function withModelEfforts(provider, items, directory) {
  const engine={aidiy_hermes:'hermes',aidiy_pi:'pi',aidiy_codex:'aidiy_codex'}[provider]||'pi';
  let catalog;
  try {catalog=JSON.parse(readFileSync(join(directory,`${engine}_models_info.json`),'utf8').replace(/^\uFEFF/,''));}
  catch {return items;}
  return items.map(item=>{
    let route=provider,id=item.id;
    if(provider.startsWith('aidiy_')){const slash=id.indexOf('/');route=id.slice(0,slash);id=id.slice(slash+1);}
    route=({codex_cli:'openai_oauth',copilot_cli:id.startsWith('claude-')?'claude_chat':id.startsWith('gemini-')?'gemini_chat':'openai_chat',claude_cli:'claude_chat',agy_cli:'gemini_chat'})[route]||route;
    const entry=catalog[route];
    if(!Object.hasOwn(entry?.models||{},id))return item;
    const detail=entry.model_info?.[id] || (typeof entry.models[id]==='object'?entry.models[id]:undefined);
    const levels=modelEfforts(provider,item.id,detail);
    return {...item,effort_list:levels,...(Number.isSafeInteger(detail?.max_tokens)&&detail.max_tokens>0?{max_tokens:detail.max_tokens}:{})};
  });
}
