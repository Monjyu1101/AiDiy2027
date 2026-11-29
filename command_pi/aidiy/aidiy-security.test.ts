import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { protectAiDiyPayload, redactAiDiyText } from "../packages/coding-agent/src/core/aidiy-security.ts";

test("overlapping strings, case and Unicode lengths", () => {
	assert.equal(redactAiDiyText("aba😀鍵! ABA", ["aba", "a😀", "😀鍵"]), "*****! ABA");
	assert.equal(redactAiDiyText("aaaa", ["aa"]), "****");
});

test("on-disk project isolation, live replacement and corrupt configuration", () => {
	const dir = mkdtempSync(join(tmpdir(), "aidiy-sec-"));
	try {
		const project = join(dir, "開発");
		const other = join(dir, "別");
		const security = join(dir, ".aidiy", "security");
		mkdirSync(project); mkdirSync(other); mkdirSync(security, { recursive: true });
		let path = realpathSync.native(project);
		if (process.platform === "win32") path = path.replaceAll("\\", "/").toLowerCase();
		const file = join(security, createHash("sha256").update(path).digest("hex") + ".json");
		const input = { messages: [{ role: "user", content: "ask fake😀key" }], image_url: "data:fake😀key" };
		assert.equal(protectAiDiyPayload(input, project, dir), input);
		writeFileSync(file, JSON.stringify({ 形式: 1, 更新版: "1", 文字列: [{ id: "x", 値: "fake😀key" }] }));
		assert.deepEqual(protectAiDiyPayload(input, project, dir), {
			messages: [{ role: "user", content: "ask ********" }], image_url: input.image_url,
		});
		const arg = String.raw`{"name":"fake\uD83D\uDE00key"}`;
		const tool = {
			messages: [
				{ role: "assistant", function: { name: "fake😀key", arguments: arg } },
				{ role: "tool", content: arg },
			],
		};
		const masked = protectAiDiyPayload(tool, project, dir);
		assert.equal(masked.messages[0]?.function?.name, "fake😀key");
		assert.deepEqual(JSON.parse(masked.messages[0]?.function?.arguments ?? ""), { name: "********" });
		assert.deepEqual(JSON.parse(masked.messages[1]?.content ?? ""), { name: "********" });
		assert.equal(tool.messages[1]?.content, arg);
		writeFileSync(file, JSON.stringify({ 形式: 1, 更新版: "2", 文字列: [{ id: "x", 値: "fake😀key", 無効: true }] }));
		assert.equal(protectAiDiyPayload(input, project, dir), input);
		assert.equal(protectAiDiyPayload(input, other, dir), input);
		assert.equal(input.messages[0]?.content, "ask fake😀key");
		writeFileSync(file, "{");
		assert.equal(protectAiDiyPayload(input, project, dir), input);
	} finally { rmSync(dir, { recursive: true, force: true }); }
});
