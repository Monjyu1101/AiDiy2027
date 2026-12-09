// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { PI_VALUE_FLAGS } from "./aidiy-mode.ts";

const EFFORTS = new Set(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);

/** --model model,effort をPiの --thinking に渡す。個別指定は常に優先する。 */
export function modelEffortArgs(input: string[]): string[] {
	const args: string[] = [];
	let effort: string | undefined;
	let explicitThinking = false;
	let tail: string[] = [];
	for (let index = 0; index < input.length; index++) {
		const arg = input[index]!;
		if (arg === "--") { tail = input.slice(index); break; }
		if (arg === "--thinking" || arg.startsWith("--thinking=")) {
			explicitThinking = true;
			if (arg.startsWith("--thinking=")) {
				args.push("--thinking", arg.slice("--thinking=".length));
				continue;
			}
		}
		if (arg === "--model" || arg.startsWith("--model=")) {
			const value = arg === "--model" ? input[++index] : arg.slice("--model=".length);
			args.push("--model");
			if (value === undefined) continue; // 不足値の診断はPiのパーサーに任せる。
			if (!value.includes(",")) { args.push(value); continue; }
			const split = value.lastIndexOf(",");
			const model = value.slice(0, split).trim();
			const suffix = value.slice(split + 1).trim().toLowerCase();
			effort = suffix === "none" ? "off" : suffix;
			if (!model || model.includes(",") || !EFFORTS.has(effort)) {
				throw new Error("--model は モデル名,high の形式で指定してください（none/off/minimal/low/medium/high/xhigh/max）。");
			}
			args.push(model);
			continue;
		}
		args.push(arg);
		if (PI_VALUE_FLAGS.has(arg) && index + 1 < input.length) args.push(input[++index]!);
	}
	if (effort !== undefined && !explicitThinking) args.push("--thinking", effort);
	return [...args, ...tail];
}
