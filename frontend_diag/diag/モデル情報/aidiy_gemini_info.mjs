// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// AiDiy の公開利用条件は LICENSE を参照。
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {piModelsInfo} from './pi_info.mjs';
export const AIDIY_GEMINI_MODELS_FILE = 'aidiy_gemini_models_info.json';

export async function aidiyGeminiInstalled(root=fileURLToPath(new URL('../../../',import.meta.url))) {
  try {
    return (await Promise.all(['aidiy/aidiy_gemini.mjs','bundle/gemini.js']
      .map(file=>stat(path.join(root,'command_gemini',file))))).every(file=>file.isFile());
  } catch { return false; }
}

// Pi と同じ入力・候補・能力を使い、Gemini の経路付き形式へ変換する。
export function aidiyGeminiModelsInfo(input = {}) {
  const models = {}, model_info = {};
  for (const [provider, entry] of Object.entries(piModelsInfo(input))) {
    for (const [id, label] of Object.entries(entry.models)) {
      const name = `${provider}/${id}`;
      models[name] = label;
      if (entry.model_info?.[id]) model_info[name] = {...entry.model_info[id]};
    }
  }
  return {形式:1,専用:'aidiy_gemini',models,...(Object.keys(model_info).length ? {model_info} : {})};
}
