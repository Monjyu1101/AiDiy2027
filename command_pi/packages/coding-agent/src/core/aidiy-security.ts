// AiDiy の保護設定を、送信用コピーだけに適用する（認証ヘッダーや履歴は変更しない）。
import { homedir } from "node:os";
import { readProtectedStrings } from "../../../../../scripts/aidiy-protected-strings.mjs";

export function redactAiDiyText(text: string, values: string[]): string {
	let marks: Int16Array | undefined;
	for (const value of values) {
		if (!value) continue;
		for (let at = text.indexOf(value); at >= 0; at = text.indexOf(value, at + 1)) {
			marks ??= new Int16Array(text.length + 1);
			marks[at] = (marks[at] ?? 0) + 1;
			marks[at + value.length] = (marks[at + value.length] ?? 0) - 1;
		}
	}
	if (!marks) return text;
	let active = 0;
	let i = 0;
	return Array.from(text, char => {
		active += marks?.[i] ?? 0;
		i += char.length;
		return active ? "*" : char;
	}).join("");
}

const opaque = new Set(["type", "role", "id", "name", "model", "provider", "call_id", "tool_call_id", "tool_use_id", "toolUseId", "mimeType",
	"mime_type", "image_url", "audio_url", "input_audio", "inlineData", "inline_data", "fileData", "encrypted_content",
	"encrypted_function_args", "signature", "thoughtSignature", "thinkingSignature"]);
export function protectAiDiyPayload<T>(payload: T, cwd: string, home = homedir()): T {
	const values = readProtectedStrings(cwd, home);
	if (!values.length) return payload;
	function redactJson(value: unknown): unknown {
		if (typeof value === "string") return redactAiDiyText(value, values);
		if (Array.isArray(value)) return value.map(redactJson);
		if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
		return Object.fromEntries(Object.entries(value).map(([key, item]) => [redactAiDiyText(key, values), redactJson(item)]));
	}
	function redactJsonText(text: string): string {
		try {
			const parsed: unknown = JSON.parse(text);
			if (typeof parsed === "string" || (parsed !== null && typeof parsed === "object")) {
				const original = JSON.stringify(parsed);
				const masked = JSON.stringify(redactJson(parsed));
				return masked === original ? text : masked;
			}
		} catch { /* Plain text or malformed JSON: protect the visible text. */ }
		return redactAiDiyText(text, values);
	}
	function redact(value: unknown, scope = ""): unknown {
		if (typeof value === "string") return redactAiDiyText(value, values);
		if (Array.isArray(value)) return value.map(item => redact(item, scope));
		if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
		const container = value as Record<string, unknown>;
		const toolResult = scope === "toolResult" || container.role === "tool" || container.role === "toolResult"
			|| container.type === "tool_result" || container.type === "function_call_output"
			|| container.type === "custom_tool_call_output";
		return Object.fromEntries(Object.entries(container).map(([key, item]) => [
			key, opaque.has(key) || (key === "data" && ("mimeType" in value || "mime_type" in value || container.type === "base64"))
				? item
				: key === "arguments" || key === "args"
					|| (key === "input" && (container.type === "tool_use" || scope === "toolUse"))
					|| (key === "json" && toolResult)
					? (typeof item === "string" ? redactJsonText(item) : redactJson(item))
					: typeof item === "string" && toolResult && (key === "content" || key === "text" || key === "output")
						? redactJsonText(item)
						: key === "response" && scope === "functionResponse" && item && typeof item === "object"
							? Object.fromEntries(Object.entries(item).map(([name, result]) => [
								name, typeof result === "string" ? redactJsonText(result) : redactJson(result),
							]))
							: redact(item, key === "content" || key === "output" ? (toolResult ? "toolResult" : key) : key),
		]));
	}
	return redact(payload) as T;
}
