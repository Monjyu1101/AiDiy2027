// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

/** Match the concrete AiDiy route that can transmit this model's effort. */
export function supportsAidiyNativeEffort(provider: string, api: unknown): boolean {
	return (
		(provider === "openai_chat" && api === "openai-responses") ||
		(provider === "openai_oauth" && api === "openai-codex-responses") ||
		((provider === "google_chat" || provider === "freeai_chat") && api === "google-generative-ai") ||
		(provider === "claude_chat" && api === "anthropic-messages") ||
		((provider === "openrt_chat" || provider === "openrt_free") && api === "openai-completions")
	);
}
