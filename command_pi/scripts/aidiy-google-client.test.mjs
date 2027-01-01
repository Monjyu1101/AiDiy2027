// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import assert from "node:assert/strict";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { googleAiUltraProvider } from "@earendil-works/pi-ai/providers/google-ai-ultra";

test("Pi と Roam の Google クライアントは認証時だけ設定を要求する", async () => {
	let reads = 0;
	const provider = googleAiUltraProvider(() => {
		reads++;
		throw new Error("fixture: no client configured");
	});
	assert.equal(provider.id, "google-ai-ultra");
	assert.equal(reads, 0);
	await assert.rejects(provider.auth.oauth.login({}), /fixture: no client configured/);
	assert.equal(reads, 1);
	const { loadProvider } = await import("../apps/roam/src/api/v1/shared/providers.ts");
	assert.equal((await loadProvider("google-ai-ultra")).id, "google-ai-ultra");
});

test("Roam の xai は同梱 Grok の認証を使い、カタログの ID を維持する", async () => {
	const { loadProvider } = await import("../apps/roam/src/api/v1/shared/providers.ts");
	const { grokProvider } = await import("@earendil-works/pi-ai/providers/grok");
	const standard = grokProvider();
	const alias = await loadProvider("xai");
	assert.equal(standard.id, "grok");
	assert.equal(alias.id, "xai");
	assert.ok(alias.auth.oauth);
	assert.ok(alias.getModels().length);
	assert.deepEqual(alias.getModels().map(model => model.id), standard.getModels().map(model => model.id));
	assert.ok(alias.getAllModels().every(model => model.provider === "xai"));
	assert.ok(standard.getModels().every(model => model.provider === "grok"));
});

test("隔離した AiDiy_key.json だけを使い、雛形や不正な JSON をエラーに転載しない", async t => {
	const root = await mkdtemp(join(tmpdir(), "aidiy-pi-client-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const module = "packages/ai/src/utils/aidiy-google-client.ts";
	const file = join(root, "command_pi", module);
	const config = join(root, "_config", "AiDiy_key.json");
	await mkdir(dirname(file), { recursive: true });
	await mkdir(dirname(config), { recursive: true });
	await copyFile(new URL("../" + module, import.meta.url), file);
	const { aidiyGoogleOAuthClient: client } = await import(pathToFileURL(file).href);
	const missing = error => /google_oauth_client_id.*google_oauth_client_secret/.test(error.message)
		&& !error.message.includes("fixture") && !error.message.includes(root);
	assert.throws(client, missing);
	for (const data of ["fixture invalid", "null", "{}", '{"google_oauth_client_id":"fixture"}',
		'{"google_oauth_client_id":"fixture","google_oauth_client_secret":"<your secret>"}']) {
		await writeFile(config, data);
		assert.throws(client, missing);
	}
	await writeFile(config, "\uFEFF" + JSON.stringify({
		google_oauth_client_id: " fixture-id ", google_oauth_client_secret: " fixture-value ", unrelated: "omit",
	}));
	assert.deepEqual(client(), { clientId: "fixture-id", clientSecret: "fixture-value" });
});
