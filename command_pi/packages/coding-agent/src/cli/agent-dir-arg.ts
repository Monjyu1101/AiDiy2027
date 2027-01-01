/**
 * `--agent-dir <dir>`, the command-line form of PI_CODING_AGENT_DIR. The flag is applied by setting the variable,
 * because pi, extensions (through the exported `getAgentDir()`) and child processes all read the agent dir from it.
 * main() applies it after all modules loaded: never cache the agent dir at module load (see config.ts).
 */

import { resolve } from "node:path";
import { ENV_AGENT_DIR, expandTildePath } from "../config.ts";

// Pi の値付きオプションの値を、設定フォルダや実行モードの指定と取り違えない。
export const PI_VALUE_FLAGS = new Set([
	"--mode", "--provider", "--model", "--api-key", "--system-prompt", "--append-system-prompt",
	"--name", "-n", "--session", "--session-id", "--fork", "--session-dir", "--models",
	"--tools", "-t", "--exclude-tools", "-xt", "--thinking", "--export", "--extension", "-e",
	"--skill", "--prompt-template", "--theme", "--use-theme", "--tui-mode",
]);

/** The arguments without `--agent-dir <dir>`, and the directory it named (the last one wins). */
export type AgentDirArg =
	| { kind: "ok"; args: string[]; agentDir: string | undefined }
	| { kind: "error"; message: string };

/**
 * Take `--agent-dir <dir>` out of the arguments and set PI_CODING_AGENT_DIR to it, as an absolute path so the resume
 * command pi reports does not depend on the directory it runs in. Arguments after `--` are messages.
 */
export function applyAgentDirArg(args: string[]): AgentDirArg {
	const result = takeAgentDirArg(args);
	if (result.kind === "ok" && result.agentDir) {
		process.env[ENV_AGENT_DIR] = resolve(expandTildePath(result.agentDir));
	}
	return result;
}

function takeAgentDirArg(args: string[]): AgentDirArg {
	const rest: string[] = [];
	let agentDir: string | undefined;
	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg === "--") {
			rest.push(...args.slice(i));
			break;
		}
		if (PI_VALUE_FLAGS.has(arg) && i + 1 < args.length) {
			rest.push(arg, args[++i]);
			continue;
		}
		if (arg !== "--agent-dir" && !arg.startsWith("--agent-dir=")) {
			rest.push(arg);
			continue;
		}
		agentDir = arg === "--agent-dir" ? args[++i] : arg.slice("--agent-dir=".length);
		if (!agentDir || agentDir.startsWith("--")) return { kind: "error", message: "--agent-dir requires a directory" };
	}
	return { kind: "ok", args: rest, agentDir };
}
