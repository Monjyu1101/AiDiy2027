// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {modelEfforts} from './aidiy-model-effort.mjs';

// 候補一覧を増減せず、Diagで確認済みの能力情報だけを付加する。
export function withModelEfforts(provider, items, directory) {
  const engine=['aidiy_hermes','aidiy_pi','aidiy_gemini','aidiy_codex'].includes(provider) ? provider : 'aidiy_pi';
  let catalog;
  try {catalog=JSON.parse(readFileSync(join(directory,`${engine}_models_info.json`),'utf8').replace(/^\uFEFF/,''));}
  catch {return items;}
  return items.map(item=>{
    if(provider==='aidiy_gemini'){
      const info=catalog.専用==='aidiy_gemini' && Object.hasOwn(catalog.models ?? {},item.id) ? catalog.model_info?.[item.id] : null;
      return !info ? item : {...item,effort_list:modelEfforts(provider,item.id,info),
        ...(Number.isSafeInteger(info.max_tokens)&&info.max_tokens>0?{max_tokens:info.max_tokens}:{})};
    }
    let route=provider,id=item.id;
    if(provider.startsWith('aidiy_')){const slash=id.indexOf('/');route=id.slice(0,slash);id=id.slice(slash+1);}
    route=({google_agy:'google_chat'})[route]||route;
    const entry=catalog[route];
    if(!Object.hasOwn(entry?.models||{},id))return route.endsWith('_cli') ? {...item,effort_list:modelEfforts(provider,item.id)} : item;
    const detail=entry.model_info?.[id] || (typeof entry.models[id]==='object'?entry.models[id]:undefined);
    const levels=modelEfforts(provider,item.id,detail);
    return {...item,effort_list:levels,...(Number.isSafeInteger(detail?.max_tokens)&&detail.max_tokens>0?{max_tokens:detail.max_tokens}:{})};
  });
}
