// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// AiDiy の公開利用条件は LICENSE を参照。
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {modelCapability} from './model_capabilities.mjs';
export const AIDIY_GEMINI_MODELS_FILE = 'aidiy_gemini_models_info.json';

export async function aidiyGeminiInstalled(root=fileURLToPath(new URL('../../../',import.meta.url))) {
  try {
    return (await Promise.all(['aidiy/aidiy_gemini.mjs','bundle/gemini.js']
      .map(file=>stat(path.join(root,'command_gemini',file))))).every(file=>file.isFile());
  } catch { return false; }
}

const supported = new Set(['minimal','low','medium','high']);
export function aidiyGeminiModelsInfo({oauthInfo, googleChat, freeaiChat, googleDetails=[], freeaiDetails=[]}) {
  const oauth = oauthInfo?.プロバイダ === 'google_oauth' &&
    oauthInfo?.専用 === 'aidiy_gemini' && oauthInfo.状態 === 'OK' ? oauthInfo.models : {};
  const models = {}, model_info = {};
  const details = {
    google_chat: new Map(googleDetails.map(detail=>[detail.model_id ?? detail.モデルID ?? detail.モデル, detail])),
    freeai_chat: new Map(freeaiDetails.map(detail=>[detail.model_id ?? detail.モデルID ?? detail.モデル, detail])),
  };
  for (const [provider, entries] of [['google_oauth',oauth],['google_chat',googleChat?.models],['freeai_chat',freeaiChat?.models]]) {
    const source = entries && typeof entries === 'object' && !Array.isArray(entries) ? entries : {};
    for (const [id,label] of Object.entries(source)) {
      // モデル名とプロバイダを別々に検証し、他の CLI や合成済みパスを持ち込まない。
      if (typeof label !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(id) || ['auto','same'].includes(id)) continue;
      const name = `${provider}/${id}`;
      models[name] = label;
      const capability = modelCapability(provider === 'freeai_chat' ? 'freeai_chat' : 'google_chat',id,details[provider]?.get(id));
      const effort_list = (capability.effort_list ?? []).filter(value=>supported.has(value));
      if (capability.max_tokens || effort_list.length) model_info[name] = {
        ...(capability.max_tokens ? {max_tokens:capability.max_tokens} : {}),
        ...(effort_list.length ? {effort_list} : {}),
      };
    }
  }
  return {形式:1,専用:'aidiy_gemini',models,...(Object.keys(model_info).length ? {model_info} : {})};
}
