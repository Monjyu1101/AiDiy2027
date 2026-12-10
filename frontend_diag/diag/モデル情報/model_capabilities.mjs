// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import {readFileSync} from 'node:fs';

// CLI-specific levels are also checked by the shared Python delegation entry point.
const cliCatalog = JSON.parse(readFileSync(new URL('../../../scripts/cli-effort-catalog.json', import.meta.url), 'utf8'));
// These are capabilities, not availability. Only annotate existing catalog IDs.
// https://developers.openai.com/api/docs/models
// https://platform.claude.com/docs/en/build-with-claude/effort
// https://aistudio.google.com/docs/thinking#thinking-levels
const base = ['low', 'medium', 'high'];
const openaiEfforts = [...base, 'xhigh', 'max'];
const openaiStandard = ['none', ...base, 'xhigh'];
const claude46 = [...base, 'max'];
const groups = {
  openai_chat: [
    [1050000, openaiEfforts, 'gpt-6.2-astra gpt-6.2-sol gpt-6.1-sol gpt-6-astra'],
    [1050000, ['none', ...openaiEfforts], 'gpt-6.1-terra gpt-6-luna gpt-6-sol'],
    [1050000, openaiStandard, 'gpt-5.5 gpt-5.4'],
    [400000, openaiStandard, 'gpt-5.4-mini gpt-5.4-nano gpt-5.2'],
    [400000, [...base, 'xhigh'], 'gpt-5.3-codex'],
    [1047576, [], 'gpt-4.1 gpt-4.1-mini gpt-4.1-nano gpt-4.1-2025-04-14 gpt-4.1-mini-2025-04-14 gpt-4.1-nano-2025-04-14'],
  ],
  // Codex 0.174 defaults and effort levels, used only when unavailable above.
  openai_oauth: [
    [500000, openaiEfforts, 'gpt-6.2-sol gpt-6.1-terra'],
    [272000, openaiEfforts, 'gpt-6.2-astra gpt-6-luna'],
    [272000, [...base, 'xhigh'], 'gpt-5.5'],
  ],
  claude_chat: [
    [1000000, openaiEfforts, 'claude-fable-5-2 claude-mythos-5-2 claude-fable-5-1 claude-mythos-5-1 claude-fable-5 claude-mythos-5 claude-opus-5-5 claude-opus-5 claude-opus-4-8 claude-opus-4-7 claude-sonnet-5-5 claude-sonnet-5 claude-haiku-5-5'],
    [1000000, claude46, 'claude-opus-4-6 claude-sonnet-4-6 claude-mythos-preview'],
    [200000, base, 'claude-opus-4-5 claude-opus-4-5-20251101'],
    [200000, [], 'claude-haiku-4-5 claude-haiku-4-5-20251001'],
  ],
  gemini_chat: [
    [1048576, base, 'gemini-4-carbon gemini-3.8-flash gemini-3.1-pro-preview'],
    [1048576, [...base, 'xhigh'], 'gemini-4-neon gemini-4-hydrogen'],
    [1048576, ['minimal', ...base], 'gemini-3.6-flash gemini-3.5-flash-lite gemini-3.1-flash-lite gemini-3-flash-preview'],
    [1048576, ['low', 'high'], 'gemini-3-pro-preview'],
  ],
};
const catalog = new Map(Object.entries(groups).map(([provider, entries]) => [provider,
  new Map(entries.flatMap(([max_tokens, effort_list, ids]) => ids.split(' ').map(id => [id, {max_tokens, effort_list}]))),
]));
const efforts = new Set(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']);
function positiveTokens(value) {
  const count = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(count) && count > 0 ? count : undefined;
}
export function modelCapability(provider, id, detail) {
  const cliLevels = Object.hasOwn(cliCatalog, provider) && Object.hasOwn(cliCatalog[provider], id)
    ? cliCatalog[provider][id] : null;
  if (cliLevels) return {effort_list: [...cliLevels]};
  const route = provider === 'freeai_chat' ? 'gemini_chat' : provider;
  const dynamicRoute = ['openrt_chat', 'openrt_free', 'grok_oauth'].includes(route);
  if ((!catalog.has(route) && !dynamicRoute) || ['auto', 'same', 'openrouter/auto', 'openrouter/free'].includes(id)) return {};
  const known = catalog.get(route)?.get(id);
  // トークン数 is provider-supplied only on the Gemini route; for the other
  // routes the old display may come from OpenRouter, so don't inherit it.
  // Known matching OpenAI IDs share the documented API window by policy,
  // even when OAuth advertises less. Efforts still come from the actual route.
  const sharedOpenAIWindow = route === 'openai_oauth' ? catalog.get('openai_chat').get(id)?.max_tokens : undefined;
  const max_tokens = sharedOpenAIWindow
    ?? positiveTokens(detail?.max_tokens ?? (route === 'gemini_chat' || dynamicRoute ? detail?.トークン数 : undefined))
    ?? known?.max_tokens;
  const raw = Array.isArray(detail?.effort_list) ? detail.effort_list : known?.effort_list;
  const effort_list = raw ? [...new Set(raw.filter(level => efforts.has(level)))] : undefined;
  return {...(max_tokens ? {max_tokens} : {}), ...(effort_list?.length || Array.isArray(detail?.effort_list) ? {effort_list} : {})};
}
export function modelLabel(value) {
  return typeof value === 'string' ? value : typeof value?.label === 'string' ? value.label : undefined;
}
