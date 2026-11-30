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
const { aidiyProviders, readPiModels } = await import("./aidiy-providers.ts");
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
	const catalog = join(fixture, "pi_models_info.json");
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
