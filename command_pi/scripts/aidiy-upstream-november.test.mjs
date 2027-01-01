import test from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { Readable } from "node:stream";

await import("../packages/coding-agent/src/experimental/source-resolver.ts");
const { buildContextEntries, loadEntriesFromFile } = await import("../packages/coding-agent/src/core/session-manager.ts");
const { attachJsonlLineReader } = await import("../packages/coding-agent/src/modes/rpc/jsonl.ts");
const { truncateTail } = await import("../packages/coding-agent/src/core/tools/truncate.ts");
const { exportFromFile } = await import("../packages/coding-agent/src/core/export-html/index.ts");
const { convertMessages, requiresToolCallId, usesGoogleThinkingLevel } = await import("../packages/ai/src/api/google-shared.ts");
const { getBuiltinModel } = await import("../packages/ai/src/providers/all.ts");
const { normalizeContext } = await import("../packages/ai/src/utils/transcript.ts");
const { isRetryableAssistantError } = await import("../packages/ai/src/utils/retry.ts");
const shell = await import("../packages/coding-agent/src/utils/shell.ts");

test("after compaction, a long session retains every later entry in order", () => {
	const kept = { type: "message", id: "kept", parentId: null, message: { role: "user", content: "hello" } };
	const compact = { type: "compaction", id: "compaction", parentId: "kept", firstKeptEntryId: "kept" };
	const entries = [kept, compact];
	for (let i = 0; i < 160_000; i++) {
		entries.push({ type: "custom", id: String(i), parentId: entries.at(-1).id });
	}
	const context = buildContextEntries(entries);
	assert.equal(context.length, entries.length);
	assert.equal(context[0], compact);
	assert.equal(context[1], kept);
	assert.equal(context.at(-1).id, "159999");
});

test("JSONL preserves split UTF-8, CRLF, Unicode separators, and final unterminated record", async () => {
	const long = JSON.stringify({ text: "日本語\u2028".repeat(30_000) });
	const lines = [long, '{"id":2}', '{"id":3}'];
	const bytes = Buffer.from(lines.join("\r\n"));
	const chunks = [];
	for (let p = 0; p < bytes.length; p += 511) chunks.push(bytes.subarray(p, p + 511));
	const stream = Readable.from(chunks);
	const received = [];
	await new Promise((resolve, reject) => {
		attachJsonlLineReader(stream, (line) => received.push(line));
		stream.on("end", resolve);
		stream.on("error", reject);
	});
	assert.deepEqual(received, lines);
});

test("load and export a session with a long line without changing embedded dollar signs", async () => {
	const dir = await mkdtemp(join(tmpdir(), "aidiy-pi-nov-"));
	try {
		const source = join(dir, "input.jsonl");
		const output = join(dir, "output.html");
		const timestamp = new Date().toISOString();
		const text = "日本語".repeat(40_000);
		const entries = [
			{ type: "session", version: 3, id: "fixture", timestamp, cwd: dir },
			{ type: "message", id: "last", parentId: null, timestamp, message: { role: "user", content: text } },
		];
		await writeFile(source, entries.map((entry) => JSON.stringify(entry)).join("\r\n"));
		assert.deepEqual(loadEntriesFromFile(source), entries);
		await exportFromFile(source, output);
		const html = await readFile(output, "utf8");
		assert.ok(html.includes("$${totalCost.toFixed(3)}"));
		assert.ok(!html.includes("{{HIGHLIGHT_JS}}"));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("bash keeps a UTF-8 tail before trailing blank lines and stays within the byte limit", () => {
	const result = truncateTail("字".repeat(30_000) + "last marker\n\n ", { maxBytes: 100 });
	assert.ok(result.content.includes("last marker"));
	assert.ok(!result.content.includes("\uFFFD"));
	assert.ok(Buffer.byteLength(result.content) <= 100);
	assert.equal(result.lastLinePartial, true);
});

test("same-model Google thinking signature is retained, but not carried to a different model", () => {
	const model = { id: "gemini-helium", api: "google-generative-ai", provider: "google", input: ["text"] };
	const signature = "Zm9v_-ab";
	const transcript = normalizeContext({ messages: [
		{ role: "user", content: "hi", timestamp: 1 },
		{ role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: [{ type: "toolCall", id: "call_1", name: "read", arguments: {}, thoughtSignature: signature }],
			stopReason: "toolUse", timestamp: 2 },
		{ role: "toolResult", toolCallId: "call_1", toolName: "read", content: [{ type: "text", text: "ok" }],
			isError: false, timestamp: 3 },
	] });
	const parts = (target) => convertMessages(target, transcript).flatMap((entry) => entry.parts ?? []);
	assert.ok(parts(model).some((part) => part.functionCall && part.thoughtSignature === signature));
	assert.ok(!parts({ ...model, id: "gemini-4-neon" }).some((part) => part.thoughtSignature === signature));
});

test("Gemini Helium keeps Gemini 3+ behavior although its ID has no version number", () => {
	const helium = getBuiltinModel("google", "gemini-helium");
	assert.ok(helium);
	assert.ok(requiresToolCallId(helium));
	assert.ok(usesGoogleThinkingLevel(helium));
	assert.ok(!requiresToolCallId({ id: "gemini-2.5-flash" }));
	assert.ok(!usesGoogleThinkingLevel({ id: "gemini-2.5-flash" }));
});

test("retries transient gateway and Google stops, not malformed tool calls or quota failures", () => {
	const retry = (errorMessage, stopReason = "error") => isRetryableAssistantError({ errorMessage, stopReason });
	assert.ok(retry("upstream_error: upstream SSE stream failed"));
	assert.ok(retry("Provider stopped with: MALFORMED_RESPONSE"));
	assert.ok(!retry("Provider stopped with: MALFORMED_FUNCTION_CALL"));
	assert.ok(!retry("insufficient_quota: upstream SSE stream failed"));
	assert.ok(!retry("upstream SSE stream failed", "aborted"));
});

test("Windows resolves portable Git Bash ahead of WSL and waits for tracked cleanup", (t) => {
	const platform = Object.getOwnPropertyDescriptor(process, "platform");
	const realSpawnSync = childProcess.spawnSync;
	const env = process.env;
	Object.defineProperty(process, "platform", { ...platform, value: "win32" });
	process.env = { ...env, SystemRoot: "C:\\Windows" };
	delete process.env.ProgramFiles;
	delete process.env["ProgramFiles(x86)"];
	const git = "D:\\Portable Git\\cmd\\git.exe";
	const bash = "D:\\Portable Git\\bin\\bash.exe";
	const wsl = "C:\\Windows\\System32\\bash.exe";
	let reportedShell = "D:/Portable Git/usr/bin/sh.exe";
	let cleanup;
	t.mock.method(fs, "accessSync", (path) => {
		if (![git, bash, wsl].includes(path)) throw new Error("not installed");
	});
	t.mock.method(childProcess, "spawnSync", (command, args, options) => {
		if (command === "where") return { status: 0, stdout: args[0] === "git.exe" ? git : wsl };
		if (command === git) return { status: 0, stdout: reportedShell };
		cleanup = { command, args, options };
		return { status: 0 };
	});
	syncBuiltinESMExports();
	try {
		const config = shell.getShellConfig();
		assert.equal(config.shell, bash);
		assert.equal(config.commandTransport, "env");
		if (platform.value !== "win32") {
			// Exercise the same runner without depending on a Windows console.
			const script = "printf '%s\\n' Japanese\n" + "# fixture\n".repeat(1100) +
				"test -z \"${PI_BASH_COMMAND+x}\" && printf '%s\\n' done";
			const result = realSpawnSync("bash", config.args, {
				env: { ...env, [shell.SHELL_COMMAND_ENV_VAR]: script }, encoding: "utf8",
			});
			assert.equal(result.status, 0, result.stderr);
			assert.equal(result.stdout, "Japanese\ndone\n");
		}
		reportedShell = "relative/usr/bin/sh.exe";
		assert.deepEqual(shell.getShellConfig(), { shell: wsl, args: ["-s"], commandTransport: "stdin" });
		shell.trackDetachedChildPid(123);
		shell.killTrackedDetachedChildren();
		assert.ok(cleanup.command.replaceAll("/", "\\").endsWith(win32.join("System32", "taskkill.exe")));
		assert.deepEqual(cleanup.args, ["/F", "/T", "/PID", "123"]);
		assert.equal(cleanup.options.timeout, 2000);
	} finally {
		Object.defineProperty(process, "platform", platform);
		process.env = env;
		t.mock.restoreAll();
		syncBuiltinESMExports();
	}
});

test("a cancelled tool call gets an aborted result without running its prepare and permission hooks", async () => {
	const { runToolCall } = await import("../packages/agent/src/agent-loop.ts");
	const call = { type: "toolCall", id: "call", name: "fake", arguments: {} };
	const unexpected = () => assert.fail("a cancelled tool must not be prepared or executed");
	const tool = { name: "fake", prepareArguments: unexpected, execute: unexpected };
	const result = await runToolCall(call, { context: {}, assistantMessage: {}, tools: [tool],
		beforeToolCall: unexpected, signal: AbortSignal.abort() });
	assert.equal(result.toolCall, call);
	assert.equal(result.isError, true);
	assert.equal(result.result.content[0]?.text, "Operation aborted");
});

for (const mode of ["sequential", "parallel"]) {
	test(`aborted ${mode} batch records a result for each requested tool without executing the remainder`, async () => {
		const { runAgentLoop } = await import("../packages/agent/src/agent-loop.ts");
		const { createAssistantMessageEventStream } = await import("../packages/ai/src/utils/event-stream.ts");
		const abort = new AbortController();
		const model = { api: "openai-completions", provider: "test", id: "test-model" };
		const assistant = { role: "assistant", ...model, model: model.id, stopReason: "toolUse", timestamp: Date.now(),
			content: ["one", "two", "three"].map((id) => ({ type: "toolCall", id, name: "fixture", arguments: {} })),
		};
		const executed = [];
		const tool = { name: "fixture", description: "fixture", parameters: { type: "object" },
			execute: async (id) => {
				executed.push(id);
				return { content: [{ type: "text", text: "ok" }] };
			},
		};
		const result = await runAgentLoop([{ role: "user", content: "fixture", timestamp: Date.now() }],
			{ messages: [], tools: [tool] },
			{ model, toolExecution: mode, convertToLlm: (messages) => messages, finishTurn: () => ({ action: "end" }) },
			(event) => {
				if (event.type === "tool_execution_start" && event.toolCallId === "one") abort.abort();
			}, abort.signal,
			() => {
				const stream = createAssistantMessageEventStream();
				stream.end(assistant);
				return stream;
			});
		assert.deepEqual(executed, []);
		const results = result.filter((entry) => entry.role === "toolResult");
		assert.deepEqual(results.map((entry) => entry.toolCallId), ["one", "two", "three"]);
		assert.ok(results.every((entry) => entry.isError && entry.content[0]?.text === "Operation aborted"));
	});
}
