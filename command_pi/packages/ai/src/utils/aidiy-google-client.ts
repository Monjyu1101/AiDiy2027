// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
import { readFileSync } from "node:fs";
import type { GoogleAiUltraClient } from "../auth/oauth/google-ai-ultra.ts";

// Pi / Roam の Node 側だけで使用。作業中のプロジェクトや環境変数からは取得しない。
const settings = new URL("../../../../../_config/AiDiy_key.json", import.meta.url);

function configured(value: unknown): string | undefined {
	const text = typeof value === "string" ? value.trim() : "";
	return text && !text.startsWith("<") ? text : undefined;
}

export function aidiyGoogleOAuthClient(): GoogleAiUltraClient {
	try {
		const config = JSON.parse(readFileSync(settings, "utf8").replace(/^\uFEFF/, ""));
		const clientId = configured(config?.google_oauth_client_id);
		const clientSecret = configured(config?.google_oauth_client_secret);
		if (clientId && clientSecret) return { clientId, clientSecret };
	} catch {
		// JSON の解析エラーには設定値が含まれることがあるため、利用者には定型文だけを返す。
	}
	throw new Error(
		"Google AI Ultra 用に許可された google_oauth_client_id と google_oauth_client_secret を _config/AiDiy_key.json に設定してください。",
	);
}
