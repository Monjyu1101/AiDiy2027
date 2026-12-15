// AiDiy: provider labels are CLI identifiers, not identifiers sent to Google.
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const AIDIY_GOOGLE_PROVIDERS = [
  'google_oauth',
  'google_chat',
  'freeai_chat',
] as const;
export const AIDIY_MODEL_PROVIDERS = [
  ...AIDIY_GOOGLE_PROVIDERS, 'openai_oauth', 'openai_chat', 'grok_oauth',
  'claude_chat', 'openrt_chat', 'openrt_free', 'ollama_chat', 'local_chat',
  'claude_cli', 'antigravity_cli', 'agy_cli', 'codex_cli', 'copilot_cli',
  'opencode_cli', 'grok_cli', 'muse_cli',
] as const;
export type AiDiyGoogleProvider = (typeof AIDIY_MODEL_PROVIDERS)[number];
export function aidiyBridgeProvider(provider = activeAiDiyGoogleProvider()): boolean {
  return !!provider && !(AIDIY_GOOGLE_PROVIDERS as readonly string[]).includes(provider);
}
type Route = { provider: AiDiyGoogleProvider; model: string; id: string };
type Json = Record<string, unknown>;
const CONFIG_KEYS = {
  google_chat: 'google_key_id',
  freeai_chat: 'freeai_key_id',
} as const;

export function aidiyGeminiRoot(): string | undefined {
  return process.env['AIDIY_GEMINI_ROOT'] || undefined;
}
const object = (x: unknown): Json =>
  x !== null && typeof x === 'object' && !Array.isArray(x) ? (x as Json) : {};
function read(path: string): Json {
  try {
    return object(
      JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, '')),
    );
  } catch {
    return {};
  }
}
export function parseAiDiyGoogleModel(
  input: string,
  provider: AiDiyGoogleProvider = 'google_oauth',
): Route {
  const value = input.trim();
  // The official SDK also accepts a models/ prefix; it is not a provider.
  const clean = value.replace(/^models\//, '');
  const firstSlash = clean.indexOf('/');
  const split = firstSlash >= 0 && aidiyBridgeProvider(provider) &&
    !(AIDIY_MODEL_PROVIDERS as readonly string[]).includes(clean.slice(0, firstSlash)) ? -1 : firstSlash;
  const selected = split < 0 ? provider : clean.slice(0, split);
  const model = (split < 0 ? clean : clean.slice(split + 1)).replace(
    /^models\//,
    '',
  );
  if (
    !(AIDIY_MODEL_PROVIDERS as readonly string[]).includes(selected) ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,299}$/.test(model) ||
    model.split('/').some(part => !part || part === '.' || part === '..') ||
    ((AIDIY_GOOGLE_PROVIDERS as readonly string[]).includes(selected) && model.includes('/'))
  ) {
    throw new Error(
      'モデルは Diag の一覧にある <プロバイダ>/<モデルID> の形式で指定してください。',
    );
  }
  return {
    provider: selected as AiDiyGoogleProvider,
    model,
    id: `${selected}/${model}`,
  };
}
export function activeAiDiyGoogleProvider(): AiDiyGoogleProvider | undefined {
  if (!aidiyGeminiRoot()) return undefined;
  const value = process.env['AIDIY_GEMINI_PROVIDER'];
  return AIDIY_MODEL_PROVIDERS.find((provider) => provider === value);
}
export function displayAiDiyGoogleModel(model: string): string {
  const provider = activeAiDiyGoogleProvider();
  return provider ? `${provider}/${model}` : model;
}
const state = () => join(homedir(), '.aidiy', 'gemini', 'model.json');
export function selectAiDiyGoogleModel(explicit?: string): Route {
  const saved = read(state())['model'];
  const ids = Object.keys(object(dedicatedModelCatalog()['models']));
  const fallback = ids.find(id => id.startsWith('openai_oauth/')) ??
    ids.find(id => id.startsWith('google_chat/')) ?? 'google_chat/auto';
  const previous = typeof saved === 'string' && saved ? saved : fallback;
  let persisted: Route;
  try {
    persisted = parseAiDiyGoogleModel(previous);
  } catch {
    persisted = parseAiDiyGoogleModel(fallback);
  }
  return explicit
    ? parseAiDiyGoogleModel(explicit, persisted.provider)
    : persisted;
}
export function rememberAiDiyGoogleModel(model: string): boolean {
  const provider = activeAiDiyGoogleProvider();
  if (!provider) return false;
  const id = parseAiDiyGoogleModel(model, provider).id;
  const effort = process.env['AIDIY_GEMINI_EFFORT_MODEL'] === id ? process.env['AIDIY_GEMINI_EFFORT'] : undefined;
  const file = state(),
    tmp = `${file}.${randomUUID()}.tmp`;
  mkdirSync(join(homedir(), '.aidiy', 'gemini'), { recursive: true });
  try {
    writeFileSync(tmp, JSON.stringify({ model: id, ...(effort ? { effort } : {}) }) + '\n', {
      mode: 0o600,
      flag: 'wx',
    });
    renameSync(tmp, file);
  } finally {
    rmSync(tmp, { force: true });
  }
  return true;
}
export function aidiyGoogleApiKey(
  provider = activeAiDiyGoogleProvider(),
): string | undefined {
  const root = aidiyGeminiRoot();
  if (!root || (provider !== 'google_chat' && provider !== 'freeai_chat')) return undefined;
  const value = read(join(root, '_config', 'AiDiy_key.json'))[
    CONFIG_KEYS[provider]
  ];
  const key = typeof value === 'string' ? value.trim() : '';
  if (!key || key.startsWith('<'))
    throw new Error(
      `AiDiy_key.json の ${CONFIG_KEYS[provider]} を設定してください。`,
    );
  return key;
}
// AiDiy: OAuth アプリの秘密も共通 JSON だけから取得する。
export function aidiyGoogleOAuthApplication() {
  const root = aidiyGeminiRoot();
  const config = root ? read(join(root, '_config', 'AiDiy_key.json')) : {};
  const value = (name: string) => {
    const key = typeof config[name] === 'string' ? config[name].trim() : '';
    return key && !key.startsWith('<') ? key : undefined;
  };
  return { clientId: value('google_oauth_client_id'), clientSecret: value('google_oauth_client_secret') };
}
const MODEL_EFFORTS = ['none', 'off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;
export function aidiyGeminiReadOnly(): boolean {
  return !!aidiyGeminiRoot() && process.env['AIDIY_GEMINI_READ_ONLY'] === '1';
}

function dedicatedModelCatalog(): Json {
  const root = aidiyGeminiRoot();
  if (!root) return {};
  const catalog = read(join(root, '_AIDIY', 'aidiy_diag', 'aidiy_gemini_models_info.json'));
  return catalog['形式'] === 1 && catalog['専用'] === 'aidiy_gemini' ? catalog : {};
}

export function aidiyGeminiModelInfo(id: string): Json {
  const catalog = dedicatedModelCatalog();
  return Object.hasOwn(object(catalog['models']), id) ? object(object(catalog['model_info'])[id]) : {};
}

export function aidiyGeminiModelArgument(requested?: string): string | undefined {
  const clearEffort = () => {
    delete process.env['AIDIY_GEMINI_EFFORT'];
    delete process.env['AIDIY_GEMINI_EFFORT_MODEL'];
  };
  if (!requested || requested === 'same') {
    clearEffort();
    const saved = read(state());
    if (typeof saved['model'] === 'string' && typeof saved['effort'] === 'string' &&
        aidiyGeminiEfforts(saved['model']).includes(saved['effort'])) {
      process.env['AIDIY_GEMINI_EFFORT'] = saved['effort'];
      process.env['AIDIY_GEMINI_EFFORT_MODEL'] = saved['model'];
    }
    return undefined;
  }
  if (!requested.includes(',')) {
    clearEffort();
    return requested;
  }
  const [model, effort, ...extra] = requested.split(',');
  const id = selectAiDiyGoogleModel(model).id;
  const supported = aidiyGeminiModelInfo(id)['effort_list'];
  if (!model || !effort || extra.length || !(MODEL_EFFORTS as readonly string[]).includes(effort) ||
      !Array.isArray(supported) || !supported.includes(effort)) {
    throw new Error('この Gemini モデルでは指定したエフォートを使用できません。Diag で一覧を確認してください。');
  }
  process.env['AIDIY_GEMINI_EFFORT'] = effort;
  process.env['AIDIY_GEMINI_EFFORT_MODEL'] = id;
  return model;
}

export function aidiyGeminiEfforts(id: string): string[] {
  const levels = aidiyGeminiModelInfo(id)['effort_list'];
  return Array.isArray(levels) ? MODEL_EFFORTS.filter(level => levels.includes(level)) : [];
}

export function aidiyGeminiThinking<T>(request: T): T {
  const provider = activeAiDiyGoogleProvider();
  const effort = process.env['AIDIY_GEMINI_EFFORT'];
  if (!provider || aidiyBridgeProvider(provider) || !effort || !(MODEL_EFFORTS as readonly string[]).includes(effort)) return request;
  const args = object(request);
  const model = typeof args['model'] === 'string' ? args['model'].replace(/^models\//, '') : '';
  const id = `${provider}/${model}`;
  if (id !== process.env['AIDIY_GEMINI_EFFORT_MODEL']) return request;
  const supported = aidiyGeminiModelInfo(id)['effort_list'];
  if (!Array.isArray(supported) || !supported.includes(effort)) return request;
  const config = object(args['config']);
  const { thinkingBudget: _legacyBudget, ...current } = object(config['thinkingConfig']);
  return { ...args, config: { ...config, thinkingConfig: { ...current, thinkingLevel: effort.toUpperCase() } } } as T;
}

export function aidiyGoogleModels(provider: AiDiyGoogleProvider): string[] {
  const root = aidiyGeminiRoot();
  if (!root) return [];
  const report = read(
    join(root, '_AIDIY', 'aidiy_diag', 'aidiy_gemini_models_info.json'),
  );
  const models = new Set<string>();
  if (report['形式'] !== 1 || report['専用'] !== 'aidiy_gemini')
    return provider === 'google_chat' || provider === 'freeai_chat' ? ['auto'] : [];
  for (const [id, label] of Object.entries(object(report['models']))) {
    if (typeof label !== 'string') continue;
    try {
      const value = parseAiDiyGoogleModel(id);
      if (
        value.id === id &&
        value.provider === provider &&
        (value.model !== 'same' || provider.endsWith('_cli'))
      )
        models.add(value.model);
    } catch {
      /* Ignore malformed catalog records. */
    }
  }
  return aidiyBridgeProvider(provider) ? [...models] : provider === 'google_oauth' && models.size === 0 ? [] : [...new Set(['auto', ...models])];
}
// /model と補完で同じ経路付き一覧を使用する。CLI は書込可能な YOLO 時だけ選択可能。
export function aidiyGeminiSelectableModels(allowCli: boolean): string[] {
  const models = object(dedicatedModelCatalog()['models']);
  return Object.entries(models).filter(([id, label]) => {
    try {
      const { provider, model, id: canonical } = parseAiDiyGoogleModel(id);
      return canonical === id &&
        (allowCli || !provider.endsWith('_cli')) &&
        (model !== 'same' || provider.endsWith('_cli')) &&
        typeof label === 'string';
    } catch {
      return false;
    }
  }).map(([id]) => id);
}

export function aidiyGeminiMcpServers(): Record<string, { httpUrl: string }> {
  const root = aidiyGeminiRoot();
  if (!root) return {};
  const entries = object(
    read(join(root, '_config', 'AiDiy_mcp.json'))['mcpServers'],
  );
  const result: Record<string, { httpUrl: string }> = Object.create(null);
  for (const [name, input] of Object.entries(entries)) {
    const e = object(input),
      url = e['httpUrl'] ?? e['url'];
    if (!/^aidiy_[a-zA-Z0-9_-]+$/.test(name) || typeof url !== 'string')
      continue;
    try {
      const endpoint = new URL(url.trim());
      if (
        !['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname) ||
        !['http:', 'https:'].includes(endpoint.protocol) ||
        endpoint.username ||
        endpoint.password ||
        endpoint.search ||
        endpoint.hash
      )
        continue;
      endpoint.pathname = endpoint.pathname.replace(/\/sse\/?$/, '/mcp');
      if (!/\/mcp\/?$/.test(endpoint.pathname)) continue;
      result[name] = { httpUrl: endpoint.href };
    } catch {
      /* Ignore malformed entries; do not launch stdio programs. */
    }
  }
  return result;
}

export function oauthCatalogIds(
  buckets: readonly { modelId?: string }[] | undefined,
): string[] {
  return [
    ...new Set(
      (buckets ?? []).flatMap(({ modelId }) =>
        typeof modelId === 'string' &&
        /^(?:gemini|gemma)-[a-zA-Z0-9][a-zA-Z0-9._-]{0,190}$/.test(modelId)
          ? [modelId]
          : [],
      ),
    ),
  ].slice(0, 500);
}
