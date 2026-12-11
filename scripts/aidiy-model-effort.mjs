// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import {modelCapability} from '../frontend_diag/diag/モデル情報/model_capabilities.mjs';

export function splitModelEffort(value = '') {
  const text = String(value).trim(), index = text.lastIndexOf(',');
  return index < 0 ? {model: text, effort: ''}
    : {model: text.slice(0, index).trim(), effort: text.slice(index + 1).trim().toLowerCase().replace(/^off$/, 'none')};
}

function modelRoute(provider, model) {
  if (['aidiy_hermes', 'aidiy_pi', 'aidiy_gemini', 'aidiy_codex'].includes(provider)) {
    const slash = model.indexOf('/');
    if (slash >= 0) return {provider: model.slice(0, slash), model: model.slice(slash + 1)};
  }
  return {provider, model};
}

export function modelEfforts(provider, value, detail) {
  let {model} = splitModelEffort(value);
  if (!provider || !model || ['auto', 'same', '__custom__'].includes(model)) return [];
  const engine = provider;
  ({provider, model} = modelRoute(provider, model));
  // CLI と API で同名のモデルでも、指定可能なエフォートは別。
  if (provider.endsWith('_cli')) return modelCapability(provider, model).effort_list || [];
  if (engine === 'aidiy_gemini') {
    if (!['google_oauth','google_chat','freeai_chat'].includes(provider)) return [];
    return (modelCapability(provider==='freeai_chat'?'freeai_chat':'google_chat',model,detail).effort_list || [])
      .filter(value=>['minimal','low','medium','high'].includes(value));
  }
  if (provider === 'google_agy') provider = 'google_chat';
  // Codexの外部Providerは、実際にエフォートを送信できる経路だけを選択対象にする。
  if (engine === 'aidiy_codex' && !['openai_chat', 'openai_oauth', 'openrt_chat', 'openrt_free'].includes(provider)) return [];
  return modelCapability(provider, model, detail).effort_list || [];
}

export function defaultModelEffort(choices) {
  return choices.includes('medium') ? 'medium' : choices.includes('high') ? 'high' : choices[0] || '';
}

// 保存済みのモデルIDを変更せず、外部CLIで使えないサフィックスだけ除く。
export function normalizeCliModelEffort(provider, value) {
  const parsed = splitModelEffort(value), route = modelRoute(provider, parsed.model).provider;
  return route.endsWith('_cli') && parsed.effort && !modelEfforts(provider, parsed.model).includes(parsed.effort)
    ? parsed.model : value;
}

export function modelWithEffort(provider, value, effort, detail) {
  const parsed = splitModelEffort(value), choices = modelEfforts(provider, parsed.model, detail);
  const route = modelRoute(provider || '', parsed.model).provider;
  if (route.endsWith('_cli')) {
    if (!choices.length) return parsed.model;
    const selected = [effort, parsed.effort].find(level => choices.includes(level)) || defaultModelEffort(choices);
    return selected ? `${parsed.model},${selected}` : parsed.model;
  }
  if (!choices.length) return value;
  const selected = effort || parsed.effort || defaultModelEffort(choices);
  return selected ? `${parsed.model},${selected}` : parsed.model;
}
