import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  readFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  aidiyGeminiMcpServers,
  aidiyGeminiModelArgument,
  aidiyGeminiSelectableModels,
  aidiyGeminiThinking,
  aidiyGoogleApiKey,
  aidiyGoogleOAuthApplication,
  aidiyGoogleModels,
  displayAiDiyGoogleModel,
  parseAiDiyGoogleModel,
  oauthCatalogIds,
  rememberAiDiyGoogleModel,
  selectAiDiyGoogleModel,
} from './routes.js';
import { protectAiDiyPayload } from './security.js';

describe('AiDiy Gemini model routes', () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'aidiy-gemini-'));
    vi.stubEnv('AIDIY_GEMINI_ROOT', root);
    vi.stubEnv('AIDIY_GEMINI_PROVIDER', 'google_chat');
    vi.stubEnv('HOME', root);
    vi.stubEnv('USERPROFILE', root);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });
  function json(file: string, value: unknown) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '\ufeff' + JSON.stringify(value));
  }
  it('separates the provider from the Google wire model', () => {
    expect(parseAiDiyGoogleModel('google_oauth/gemini-4-neon')).toEqual({
      provider: 'google_oauth',
      model: 'gemini-4-neon',
      id: 'google_oauth/gemini-4-neon',
    });
    expect(
      parseAiDiyGoogleModel('models/gemini-4-neon', 'freeai_chat').id,
    ).toBe('freeai_chat/gemini-4-neon');
    for (const id of [
      'openrouter/model',
      'google_oauth/',
      'google_chat/../path',
      'google_chat/a,b',
    ])
      expect(() => parseAiDiyGoogleModel(id)).toThrow();
    expect(displayAiDiyGoogleModel('gemini-4-neon')).toBe(
      'google_chat/gemini-4-neon',
    );
  });
  it('accepts Pi model routes and reasoning levels without borrowing Google credentials', () => {
    expect(parseAiDiyGoogleModel('openai_oauth/gpt-6.2-sol').provider).toBe('openai_oauth');
    expect(parseAiDiyGoogleModel('openrt_chat/openai/gpt-6.2-sol').model).toBe('openai/gpt-6.2-sol');
    expect(parseAiDiyGoogleModel('openai/gpt-6.2-sol','openrt_chat').id).toBe('openrt_chat/openai/gpt-6.2-sol');
    expect(parseAiDiyGoogleModel('ollama_chat/qwen:latest').model).toBe('qwen:latest');
    expect(parseAiDiyGoogleModel('codex_cli/same').model).toBe('same');
    expect(aidiyGoogleApiKey('openai_oauth')).toBeUndefined();
    const id='openai_oauth/gpt-6.2-sol';
    json('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json',{
      形式:1,専用:'aidiy_gemini',models:{[id]:'OAuth'},model_info:{[id]:{effort_list:['low','high','xhigh']}}
    });
    expect(selectAiDiyGoogleModel().id).toBe(id);
    vi.stubEnv('AIDIY_GEMINI_PROVIDER','openai_oauth');
    expect(aidiyGoogleModels('openai_oauth')).toEqual(['gpt-6.2-sol']);
    expect(aidiyGeminiModelArgument(id+',xhigh')).toBe(id);
    expect(aidiyGeminiThinking({model:'gpt-6.2-sol'})).toEqual({model:'gpt-6.2-sol'});
    expect(()=>aidiyGeminiModelArgument(id+',max')).toThrow();
  });
  it('lists all dedicated provider routes, including CLI only when allowed', () => {
    const api = ['openai_oauth/openai-fixture', 'claude_chat/claude-fixture',
      'openrt_chat/vendor/model', 'local_chat/qwen:latest', 'google_chat/gemini-fixture'];
    const cli = ['codex_cli/same', 'copilot_cli/copilot-fixture'];
    const models = Object.fromEntries([...api, ...cli, 'unknown/provider',
      'google_chat/../invalid', 'openai_oauth/same'].map(id => [id, 'fixture']));
    json('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json', {形式: 1, 専用: 'aidiy_gemini', models});
    expect(aidiyGeminiSelectableModels(true)).toEqual([...api, ...cli]);
    expect(aidiyGeminiSelectableModels(false)).toEqual(api);
  });
  it('reads OAuth application credentials only from the common JSON', () => {
    vi.stubEnv('AIDIY_GOOGLE_OAUTH_CLIENT_ID', 'env-id');
    vi.stubEnv('AIDIY_GOOGLE_OAUTH_CLIENT_SECRET', 'env-secret');
    expect(aidiyGoogleOAuthApplication()).toEqual({clientId: undefined, clientSecret: undefined});
    json('_config/AiDiy_key.json', {google_oauth_client_id: 'json-id', google_oauth_client_secret: 'json-secret'});
    expect(aidiyGoogleOAuthApplication()).toEqual({clientId: 'json-id', clientSecret: 'json-secret'});
    expect(process.env['AIDIY_GOOGLE_OAUTH_CLIENT_SECRET']).toBe('env-secret');
  });
  it('reads only the selected key and never copies it into environment or state', () => {
    json('_config/AiDiy_key.json', {
      google_key_id: '< placeholder >',
      freeai_key_id: 'fake-free',
    });
    vi.stubEnv('GEMINI_API_KEY', 'fake-env');
    expect(() => aidiyGoogleApiKey('google_chat')).toThrow('google_key_id');
    expect(aidiyGoogleApiKey('freeai_chat')).toBe('fake-free');
    expect(aidiyGoogleApiKey('google_oauth')).toBeUndefined();
    expect(process.env['GEMINI_API_KEY']).toBe('fake-env');
  });
  it('persists qualified model selections and accepts old unqualified input in the saved route', () => {
    expect(selectAiDiyGoogleModel().id).toBe('google_chat/auto');
    expect(rememberAiDiyGoogleModel('gemini-4-neon')).toBe(true);
    expect(
      JSON.parse(readFileSync(join(root, '.aidiy/gemini/model.json'), 'utf8')),
    ).toEqual({ model: 'google_chat/gemini-4-neon' });
    expect(selectAiDiyGoogleModel('gemini-4-hydrogen').id).toBe(
      'google_chat/gemini-4-hydrogen',
    );
    expect(
      selectAiDiyGoogleModel('freeai_chat/gemini-4-hydrogen').provider,
    ).toBe('freeai_chat');
  });
  it('reads only the dedicated combined catalog and filters by qualified route', () => {
    json('_AIDIY/aidiy_diag/chat_models_info.json', {
      google_chat: { models: { 'gemini-raw-api': 'Do not read' } },
    });
    json('_AIDIY/aidiy_diag/google_oauth_models_info.json', {
      プロバイダ: 'google_oauth',
      専用: 'aidiy_gemini',
      状態: 'OK',
      models: { 'gemini-raw-oauth': 'Do not read' },
    });
    expect(aidiyGoogleModels('google_oauth')).toEqual([]);
    expect(aidiyGoogleModels('google_chat')).toEqual(['auto']);
    json('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json', {
      形式: 1,
      専用: 'aidiy_gemini',
      models: {
        'google_oauth/gemini-4-neon': 'Neon',
        'google_chat/gemini-paid': 'Paid',
        'freeai_chat/gemini-free': 'Free',
        'google_agy/gemini-agy': 'Not supported here',
        'gemini-unqualified': 'Missing provider',
        'google_oauth/models/gemini-prefixed': 'Not a catalog ID',
      },
    });
    expect(aidiyGoogleModels('google_oauth')).toEqual([
      'auto',
      'gemini-4-neon',
    ]);
    expect(aidiyGoogleModels('google_chat')).toEqual(['auto', 'gemini-paid']);
    expect(aidiyGoogleModels('freeai_chat')).toEqual(['auto', 'gemini-free']);
  });
  it('rejects catalogs not intended for aidiy_gemini or with an unsupported schema', () => {
    for (const [consumer, format] of [
      ['aidiy_gemini', 2],
      ['aidiy_pi', 1],
    ]) {
      json('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json', {
        形式: format,
        専用: consumer,
        models: { 'google_oauth/gemini-unavailable': 'No' },
      });
      expect(aidiyGoogleModels('google_oauth')).toEqual([]);
    }
  });
  it('uses and remembers an explicit effort only for its qualified model', () => {
    const id = 'google_chat/gemini-selected';
    json('_AIDIY/aidiy_diag/aidiy_gemini_models_info.json', {
      形式: 1, 専用: 'aidiy_gemini', models: {[id]:'Selected'},
      model_info: {[id]: {max_tokens:1000, effort_list:['high']}},
    });
    vi.stubEnv('AIDIY_GEMINI_EFFORT', '');
    vi.stubEnv('AIDIY_GEMINI_EFFORT_MODEL', '');
    expect(aidiyGeminiModelArgument(id+',high')).toBe(id);
    expect(aidiyGeminiThinking({model:'gemini-selected',config:{thinkingConfig:{thinkingBudget:22}}})).toEqual({
      model:'gemini-selected',config:{thinkingConfig:{thinkingLevel:'HIGH'}},
    });
    expect(aidiyGeminiThinking({model:'gemini-other'})).toEqual({model:'gemini-other'});
    expect(rememberAiDiyGoogleModel('gemini-selected')).toBe(true);
    expect(JSON.parse(readFileSync(join(root,'.aidiy/gemini/model.json'),'utf8'))).toEqual({model:id,effort:'high'});
    expect(aidiyGeminiModelArgument()).toBeUndefined();
    expect(process.env['AIDIY_GEMINI_EFFORT']).toBe('high');
    expect(() => aidiyGeminiModelArgument(id+',low')).toThrow();
    expect(() => aidiyGeminiModelArgument('not_a_provider/invalid,high')).toThrow();
    expect(process.env['AIDIY_GEMINI_EFFORT_MODEL']).toBe(id);
    expect(aidiyGeminiThinking({ model: 'gemini-selected' })).toEqual({
      model: 'gemini-selected',
      config: { thinkingConfig: { thinkingLevel: 'HIGH' } },
    });
    expect(aidiyGeminiModelArgument(id)).toBe(id);
    expect(aidiyGeminiThinking({ model: 'gemini-selected' })).toEqual({
      model: 'gemini-selected',
    });
  });

  it('keeps only actual Gemini quota model IDs, in observed order', () => {
    expect(
      oauthCatalogIds([
        { modelId: 'gemini-4-neon' },
        { modelId: 'https://bad' },
        { modelId: 'gemini-4-neon' },
        {},
      ]),
    ).toEqual(['gemini-4-neon']);
    expect(oauthCatalogIds(undefined)).toEqual([]);
  });
  it('imports only AiDiy local HTTP endpoints, not stdio or remote entries', () => {
    json('_config/AiDiy_mcp.json', {
      mcpServers: {
        aidiy_valid: { url: 'http://127.0.0.1:8095/aidiy_valid/sse' },
        aidiy_remote: { url: 'https://example.org/mcp' },
        aidiy_exec: { command: 'node' },
        other: { url: 'http://localhost:8095/mcp' },
      },
    });
    expect(aidiyGeminiMcpServers()).toEqual({
      aidiy_valid: { httpUrl: 'http://127.0.0.1:8095/aidiy_valid/mcp' },
    });
  });
  it('redacts only a cloned outgoing payload and preserves structured protocol fields', () => {
    const secret = 'SYNTHETIC-secret';
    const payload = {
      model: 'gemini-4-neon',
      contents: [
        {
          role: 'user',
          parts: [
            { text: secret },
            {
              functionResponse: {
                name: 'read',
                response: { data: { value: secret } },
              },
            },
          ],
        },
      ],
    };
    const masked = protectAiDiyPayload(payload, new Map([[secret, '試験']]));
    expect(JSON.stringify(masked)).not.toContain(secret);
    expect(JSON.stringify(masked)).toContain(
      '*****試験は保護されています*****',
    );
    expect(JSON.stringify(payload)).toContain(secret);
    expect(masked.model).toBe(payload.model);
  });
});
