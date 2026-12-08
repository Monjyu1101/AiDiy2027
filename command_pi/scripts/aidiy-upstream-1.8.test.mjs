import test from "node:test";
import assert from "node:assert/strict";

await import("../packages/coding-agent/src/experimental/source-resolver.ts");
const { DISPLAY_VERSION, VERSION } = await import("../packages/coding-agent/src/config.ts");
const { Input } = await import("../packages/tui/src/components/input.ts");
const { estimateTokens } = await import("../packages/coding-agent/src/core/compaction/compaction.ts");
const { isContextOverflow } = await import("../packages/ai/src/utils/overflow.ts");
const google = await import("../packages/ai/src/api/google-shared.ts");

test("release label identifies the AiDiy target without changing the package provenance", () => {
	assert.equal(DISPLAY_VERSION, "1.8.0+aidiy");
	assert.equal(VERSION, "1.5.2");
});

test("prefilled dialogs append text, support modifyOtherKeys and preserve undo", () => {
	const input = new Input();
	input.setValue("son");
	input.handleInput("net");
	assert.equal(input.getValue(), "sonnet");
	input.handleInput("\x1b[27;2;58~");
	assert.equal(input.getValue(), "sonnet:");
	input.handleInput("\x1b[127;2u");
	assert.equal(input.getValue(), "sonnet");
	const old = new Input();
	old.setValue("first");
	old.setValue("second");
	old.handleInput("\x1b[45;5u"); // ctrl+- (undo)
	assert.equal(old.getValue(), "first");
});

test("Gemini 4 xhigh is a native SDK enum, and newly known provider stop reasons map to errors", () => {
	const model = { id: "gemini-4-neon", provider: "google", thinkingLevelMap: { xhigh: "xhigh" } };
	assert.equal(google.resolveGoogleThinkingLevel(model, "xhigh"), "xhigh");
	assert.equal(google.toGoogleThinkingLevel("xhigh"), "XHIGH");
	assert.equal(google.toGoogleSdkThinkingLevel("XHIGH"), "XHIGH");
	assert.equal(google.mapStopReason("MALFORMED_RESPONSE"), "error");
});

test("local-only shell output does not consume context and a provider byte cap is context overflow", () => {
	const local = { role: "bashExecution", command: "list", output: "x".repeat(100_000), excludeFromContext: true };
	assert.equal(estimateTokens(local), 0);
	assert.ok(estimateTokens({ ...local, excludeFromContext: false }) > 0);
	assert.ok(isContextOverflow({ stopReason: "error", errorMessage: "400: decoded body exceeds 50331648 bytes" }));
});
