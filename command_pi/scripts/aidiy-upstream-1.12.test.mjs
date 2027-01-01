// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";

await import("../packages/coding-agent/src/experimental/source-resolver.ts");
const { DISPLAY_VERSION, ENV_AGENT_DIR, VERSION } = await import("../packages/coding-agent/src/config.ts");
const { getClientIdentity } = await import("../packages/coding-agent/src/core/client-identity.ts");
const { getPiUserAgent } = await import("../packages/coding-agent/src/utils/pi-user-agent.ts");
const { applyAgentDirArg } = await import("../packages/coding-agent/src/cli/agent-dir-arg.ts");
const { enableAidiyAuthPolicy } = await import("../packages/coding-agent/src/core/aidiy-auth-policy.ts");
const { getProgramResumeCommand } = await import("../packages/coding-agent/src/modes/interactive/interactive-mode.ts");

test("the CLI label, runtime packages and both install locks agree on the Pi release", async () => {
	const json = async (name) => JSON.parse(await readFile(new URL("../" + name, import.meta.url), "utf8"));
	const root = await json("package-lock.json");
	assert.equal(VERSION, "1.12.0");
	assert.equal(DISPLAY_VERSION, VERSION + " (2026.12.31) + AiDiy");
	for (const name of ["agent", "ai", "chord", "codemode", "coding-agent", "durable", "env", "evals", "mcp", "schema", "telemetry", "tui"]) {
		const folder = "packages/" + name;
		assert.equal((await json(folder + "/package.json")).version, VERSION, folder);
		assert.equal(root.packages[folder].version, VERSION, folder);
	}
	const installer = "packages/coding-agent/install-lock/";
	assert.equal((await json(installer + "package.json")).version, VERSION);
	assert.equal((await json(installer + "package-lock.json")).packages[""].version, VERSION);
});

test("the header keeps the full label and both logo rows together on narrow terminals", async () => {
	const { Text, visibleWidth } = await import("../packages/tui/src/index.ts");
	const { initTheme } = await import("../packages/coding-agent/src/modes/interactive/theme/theme.ts");
	const { aidiyPiHeader, aidiyPiLogoLines } = await import("../packages/coding-agent/src/modes/interactive/components/pi-logo.ts");
	initTheme("dark", false);
	const logo = aidiyPiLogoLines();
	const plain = (line) => stripVTControlCharacters(line).trimEnd();
	for (const showLogo of [false, true]) {
		for (let width = 16; width <= 96; width++) {
			const heading = aidiyPiHeader(DISPLAY_VERSION, "keys", width - 2, showLogo);
			const lines = new Text(heading, 1, 0).render(width);
			assert.ok(lines.every((line) => visibleWidth(line) <= width));
			const text = lines.map(plain);
			assert.ok(text.join(" ").replace(/\s+/g, " ").includes(DISPLAY_VERSION));
			assert.ok(text.every((line) => !line.endsWith("+")));
			if (showLogo && width - 2 >= visibleWidth(logo[0])) {
				assert.ok(text[0].startsWith(" " + plain(logo[0])));
				assert.ok(text[1].startsWith(" " + plain(logo[1])));
			} else {
				assert.ok(text[0].startsWith(" AiDiy-Pi"));
			}
		}
	}
});

test("provider identity and User-Agent use the package version only", () => {
	const identity = getClientIdentity();
	assert.equal(identity.version, VERSION);
	const userAgent = getPiUserAgent(identity.version);
	assert.ok(userAgent.includes(VERSION));
	assert.doesNotMatch(userAgent, /AiDiy|\d{4}\.\d{2}\.\d{2}/);
});

test("agent dir selection respects option values and preserves AiDiy read-only on terminal resume", () => {
	const previous = process.env[ENV_AGENT_DIR];
	const file = fileURLToPath(import.meta.url);
	const dir = path.dirname(file);
	try {
		assert.equal(applyAgentDirArg(["--agent-dir", "--read-only"]).kind, "error");
		assert.equal(applyAgentDirArg(["--agent-dir="]).kind, "error");
		const args = ["--system-prompt", "--agent-dir", "--", "--agent-dir", "message"];
		const parsed = applyAgentDirArg(["--agent-dir", "first", "--agent-dir=" + dir, ...args]);
		assert.deepEqual(parsed, { kind: "ok", args, agentDir: dir });
		assert.equal(process.env[ENV_AGENT_DIR], dir);
		const session = {
			isPersisted: () => true,
			getCwd: () => process.cwd(),
			getSessionFile: () => file,
			getSessionDir: () => dir,
			getCustomSessionDir: () => undefined,
			getSessionId: () => "session-id",
		};
		enableAidiyAuthPolicy(true);
		assert.deepEqual(getProgramResumeCommand(session, ["--no-mcp"]), {
			argv: ["aidiy_pi", "--read-only", "--agent-dir", dir, "--session", "session-id", "--no-mcp"],
			cwd: process.cwd(),
		});
		assert.equal(getProgramResumeCommand({ ...session, getCwd: () => path.join(dir, "elsewhere") }, ["--no-mcp"]), undefined);
		enableAidiyAuthPolicy();
		assert.deepEqual(getProgramResumeCommand(session, []).argv, ["aidiy_pi", "--agent-dir", dir, "--session", "session-id"]);
	} finally {
		if (previous === undefined) delete process.env[ENV_AGENT_DIR];
		else process.env[ENV_AGENT_DIR] = previous;
	}
});
