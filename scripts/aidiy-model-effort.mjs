// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import {modelCapability} from '../frontend_diag/diag/モデル情報/model_capabilities.mjs';

export function splitModelEffort(value = '') {
  const text = String(value).trim(), index = text.lastIndexOf(',');
  return index < 0 ? {model: text, effort: ''}
    : {model: text.slice(0, index).trim(), effort: text.slice(index + 1).trim().toLowerCase().replace(/^off$/, 'none')};
}

export function modelEfforts(provider, value, detail) {
  let {model} = splitModelEffort(value);
  if (!model || ['auto', 'same', '__custom__'].includes(model)) return [];
  const engine = provider;
  if (['aidiy_hermes', 'aidiy_pi', 'aidiy_codex'].includes(provider)) {
    const slash = model.indexOf('/');
    if (slash < 0) return [];
    provider = model.slice(0, slash); model = model.slice(slash + 1);
  }
  provider = ({codex_cli: 'openai_oauth', copilot_cli: model.startsWith('claude-') ? 'claude_chat' : model.startsWith('gemini-') ? 'gemini_chat' : 'openai_chat', claude_cli: 'claude_chat',
    agy_cli: 'gemini_chat', gemini_agy: 'gemini_chat'})[provider] || provider;
  // Codexの外部Providerは、実際にエフォートを送信できる経路だけを選択対象にする。
  if (engine === 'aidiy_codex' && !['openai_chat', 'openai_oauth', 'openrt_chat', 'openrt_free'].includes(provider)) return [];
  return modelCapability(provider, model, detail).effort_list || [];
}

export function defaultModelEffort(choices) {
  return choices.includes('medium') ? 'medium' : choices.includes('high') ? 'high' : choices[0] || '';
}

export function modelWithEffort(provider, value, effort, detail) {
  const parsed = splitModelEffort(value), choices = modelEfforts(provider, parsed.model, detail);
  if (!choices.length) return value;
  const selected = effort || parsed.effort || defaultModelEffort(choices);
  return selected ? `${parsed.model},${selected}` : parsed.model;
}
