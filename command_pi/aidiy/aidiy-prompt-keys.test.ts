import assert from "node:assert/strict";
import test from "node:test";

import { type TUI, setKeybindings } from "@earendil-works/pi-tui";
import { KeybindingsManager } from "../packages/coding-agent/src/core/keybindings.ts";
import { CustomEditor } from "../packages/coding-agent/src/modes/interactive/components/custom-editor.ts";

test("Pi prompt: modified Enter and Term Ctrl+J compose; Enter submits; Ctrl+Q follows up", () => {
	const old = process.env.AIDIY_TERM_INPUT;
	process.env.AIDIY_TERM_INPUT = "1";
	try {
		const bindings = new KeybindingsManager();
		setKeybindings(bindings);
		const tui = { requestRender() {}, terminal: { rows: 24 } } as unknown as TUI;
		const identity = (value: string) => value;
		for (const key of ["\x1b[13;2u", "\x1b[13;3u", "\x1b[13;5u", "\x1b\r", "\n"]) {
			const editor = new CustomEditor(tui, {
				borderColor: identity,
				selectList: { selectedPrefix: identity, selectedText: identity, description: identity,
					scrollInfo: identity, noMatch: identity },
			}, bindings);
			let followUps = 0;
			const submitted: string[] = [];
			editor.onAction("app.message.followUp", () => followUps++);
			editor.onSubmit = (value) => submitted.push(value);
			editor.setText("一行目");
			editor.handleInput(key);
			assert.equal(editor.getText(), "一行目\n");
			assert.deepEqual(submitted, []);
			assert.equal(followUps, 0);
			editor.handleInput("二行目\\");
			editor.handleInput("\r");
			assert.deepEqual(submitted, ["一行目\n二行目\\"]);
			editor.handleInput("\x11");
			assert.equal(followUps, 1);
		}
	} finally {
		if (old === undefined) delete process.env.AIDIY_TERM_INPUT;
		else process.env.AIDIY_TERM_INPUT = old;
	}
});
