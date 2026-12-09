import assert from "node:assert/strict";
import test from "node:test";
import { modelEffortArgs } from "./aidiy-model-args.ts";
import { parseArgs } from "../packages/coding-agent/src/cli/args.ts";

test("カンマ後のエフォートを実際のPiパーサーへ渡す", () => {
	for (const name of ["openai_oauth/gpt-test", "openrt_chat/vendor/model:free", "ollama_chat/model:20b", "auto", "same"]) {
		for (const input of [["--model", `${name}, HIGH `], [`--model=${name},high`]]) {
			const parsed = parseArgs(modelEffortArgs(input));
			assert.equal(parsed.model, name);
			assert.equal(parsed.thinking, "high");
		}
	}
	assert.equal(parseArgs(modelEffortArgs(["--model", "gpt,none"])).thinking, "off");
});

test("明示thinkingは引数順に関係なく優先", () => {
	for (const flags of [["--thinking", "low"], ["--thinking=low"]]) {
		for (const input of [[...flags, "--model", "gpt,high"], ["--model", "gpt,high", ...flags]]) {
			assert.equal(parseArgs(modelEffortArgs(input)).thinking, "low");
		}
	}
});

test("プロンプト・他の値・モデルリスト・既存コロン指定を保つ", () => {
	const args = ["--system-prompt", "--model=gpt,high", "--models", "first,second", "--model", "gpt:high", "本文,low", "--", "--model", "gpt,low"];
	assert.deepEqual(modelEffortArgs(args), args);
	assert.deepEqual(modelEffortArgs(["--model", "gpt,high", "--", "本文,low"]), ["--model", "gpt", "--thinking", "high", "--", "本文,low"]);
});

test("空欄・誤記・Pi未対応レベルは通信前に拒否", () => {
	for (const value of [",high", "gpt,", "gpt,hgih", "gpt,low,high", "gpt,ultra"]) {
		assert.throws(() => modelEffortArgs(["--model", value]), /--model/);
	}
});
