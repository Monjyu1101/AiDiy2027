// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { grokAccessToken, grokBuildInstalled, grokOAuthConfigured } from "./aidiy-oauth.ts";

// OAuth と Pi の登録判断を、配布用モデルデータ・ネットワークに依存せず確認する。
const substitutes: Record<string, string> = {
	"@earendil-works/pi-ai": "export const createProvider = value => value;",
	"@earendil-works/pi-ai/compat": [
		"anthropicMessagesApi", "googleGenerativeAIApi", "openAICodexResponsesApi",
		"openAICompletionsApi", "openAIResponsesApi",
	].map((name) => `export const ${name} = () => ({});`).join("\n"),
	"@earendil-works/pi-ai/providers/all": "export const getBuiltinModels = () => [];",
	"./aidiy-cli.ts": 'export const CLI_PROVIDERS = ["grok_cli"]; export const registerCliProviders = () => {};',
};
const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		const source = substitutes[specifier];
		return source ? { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true } : nextResolve(specifier, context);
	},
});
const { aidiyProviders, readPiCatalog, readPiModels } = await import("./aidiy-providers.ts");
hooks.deregister();

const models = {
	grok_oauth: { grok: "Grok OAuth" },
	grok_cli: { grok: "Grok Build" },
	local_chat: { local: "Local" },
};
const executable = process.platform === "win32" ? "grok.exe" : "grok";
const entry = "https://auth.x.ai::b1a00492-073a-47ea-816f-4c329264a828";

test("Grok Build がなければ、旧一覧と期限切れ認証があっても登録も更新もしない", async (t) => {
	const fixture = mkdtempSync(join(tmpdir(), "aidiy-pi-grok-"));
	const home = join(fixture, "test-home");
	const custom = join(fixture, "custom auth");
	const bin = join(fixture, "PATH fixture");
	const catalog = join(fixture, "aidiy_pi_models_info.json");
	const auth = join(custom, "auth.json");
	const env = { HOME: home, USERPROFILE: home, GROK_HOME: custom, PATH: `"${bin}"` };
	const previous = Object.entries(env).map(([key]) => [key, process.env[key]] as const);
	Object.assign(process.env, env);
	t.after(() => {
		for (const [key, value] of previous) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
		rmSync(fixture, { recursive: true, force: true });
	});
	mkdirSync(custom, { recursive: true });
	mkdirSync(bin, { recursive: true });
	writeFileSync(catalog, JSON.stringify(Object.fromEntries(Object.entries(models).map(([id, models]) => [id, { models }]))));
	writeFileSync(auth, JSON.stringify({ [entry]: {
		key: "fixture-access", refresh_token: "fixture-refresh", expires_at: "2000-01-01T00:00:00Z",
	} }));
	const fetch = t.mock.method(globalThis, "fetch", async () => new Response("", { status: 400 }));
	// 同名のディレクトリは実行ファイルではない。
	mkdirSync(join(bin, executable));
	assert.equal(grokBuildInstalled(), false);
	assert.equal(grokOAuthConfigured(), false);
	assert.deepEqual(Object.keys(readPiModels(catalog)), ["local_chat"]);
	assert.deepEqual(aidiyProviders(models, {}).map(({ id }) => id), ["local_chat"]);
	assert.equal(await grokAccessToken(), undefined);
	assert.equal(fetch.mock.callCount(), 0);

	// PATH 外の公式配置でも認識。期限切れでも一覧チェックでは更新しない。
	const defaultBin = join(home, ".grok", "bin");
	mkdirSync(defaultBin, { recursive: true });
	writeFileSync(join(defaultBin, executable), "fixture only", { mode: 0o700 });
	assert.equal(grokBuildInstalled(), true);
	assert.deepEqual(readPiModels(catalog), models);
	const provider = aidiyProviders(models, {}).find(({ id }) => id === "grok_oauth");
	const apiKey = provider?.auth.apiKey;
	assert.ok(apiKey?.check);
	const input = { ctx: {} as never, signal: new AbortController().signal };
	assert.equal((await apiKey.check(input))?.type, "api_key");
	assert.equal(fetch.mock.callCount(), 0);
	await assert.rejects(apiKey.resolve(input), /HTTP 400.*ログインし直してください/);
	assert.equal(fetch.mock.callCount(), 1);

	// 導入済みでも認証なし・破損時は OAuth だけ除外される。
	for (const data of ["{}", "invalid json"]) {
		writeFileSync(auth, data);
		assert.equal(await apiKey.check(input), undefined);
		assert.deepEqual(Object.keys(readPiModels(catalog)), ["grok_cli", "local_chat"]);
	}
	rmSync(join(defaultBin, executable));
	rmSync(join(bin, executable), { recursive: true });
	writeFileSync(join(bin, executable), "fixture only", { mode: 0o700 });
	assert.equal(grokBuildInstalled(), true);
});

test("Diagのモデル能力は区分・モデルIDで結合し、出力上限を上書きしない", (t) => {
	const fixture = mkdtempSync(join(tmpdir(), "aidiy-pi-model-capabilities-"));
	t.after(() => rmSync(fixture, { recursive: true, force: true }));
	const catalog = join(fixture, "aidiy_pi_models_info.json");
	const row = (max_tokens: number, effort_list?: string[]) => ({ label: "無視する表示名", max_tokens, effort_list });
	writeFileSync(catalog, JSON.stringify({
		openai_oauth: { models: { gpt: "OAuth" }, model_info: { gpt: row(272000, ["low", "high"]), not_listed: row(1000000) } },
		openai_chat: { models: { gpt: "API", legacy: "旧形式" }, model_info: { gpt: row(1050000, ["medium", "max"]), legacy: row(-1) } },
		gemini_chat: { models: { "gemini-4-hydrogen": "Gemini" }, model_info: { "gemini-4-hydrogen": row(1048576, ["high", "xhigh"]) } },
		claude_chat: { models: { "claude-opus-4-5": "Claude", "claude-opus-4-8": "Claude newer" }, model_info: {
			"claude-opus-4-5": row(200000, ["low", "medium", "high"]), "claude-opus-4-8": row(1000000, ["low", "max"]),
		} },
	}));
	assert.deepEqual(readPiModels(catalog).openai_oauth, { gpt: "OAuth" });
	const providers = aidiyProviders(readPiCatalog(catalog), {});
	const model = (provider: string, id: string) =>
		(providers.find((item) => item.id === provider) as unknown as { models: Record<string, unknown>[] })
			.models.find((item) => item.id === id)!;
	const oauth = model("openai_oauth", "gpt");
	assert.equal(oauth.name, "OAuth");
	assert.equal(oauth.contextWindow, 272000);
	assert.equal(oauth.maxTokens, 16384);
	assert.deepEqual(oauth.thinkingLevelMap, { off: null, minimal: null, low: "low", medium: null, high: "high", xhigh: null, max: null });
	assert.equal(model("openai_chat", "gpt").contextWindow, 1050000);
	assert.equal(model("openai_chat", "legacy").contextWindow, 128000);
	assert.equal(model("gemini_chat", "gemini-4-hydrogen").contextWindow, 1048576);
	assert.equal((model("gemini_chat", "gemini-4-hydrogen").thinkingLevelMap as Record<string, unknown>).xhigh, "xhigh");
	assert.equal(model("claude_chat", "claude-opus-4-5").compat, undefined);
	assert.equal((model("claude_chat", "claude-opus-4-8").compat as Record<string, unknown>).forceAdaptiveThinking, true);
});
