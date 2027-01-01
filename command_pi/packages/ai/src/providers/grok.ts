import { openAIResponsesApi } from "../api/openai-responses.lazy.ts";
import { envApiKeyAuth, lazyOAuth } from "../auth/helpers.ts";
import { loadGrokOAuth } from "../auth/oauth/load.ts";
import { createProvider, type Provider } from "../models.ts";
import { GROK_MODELS } from "./grok.models.ts";

// Roam は設定とカタログの ID に本家の xai を使う。Pi 側の既定 ID は grok。
export function grokProvider(id: "grok" | "xai" = "grok"): Provider<"openai-responses"> {
	const models = Object.values(GROK_MODELS);
	return createProvider({
		id,
		name: id === "grok" ? "Grok" : "xAI",
		baseUrl: "https://api.x.ai/v1",
		auth: {
			apiKey: envApiKeyAuth("Grok API key", ["XAI_API_KEY"]),
			oauth: lazyOAuth({
				name: "Grok (SuperGrok / X subscription)",
				isSubscription: true,
				loginLabel: "Sign in with SuperGrok or X Premium",
				load: loadGrokOAuth,
			}),
		},
		models: id === "grok" ? models : models.map((model) => ({ ...model, provider: id })),
		api: openAIResponsesApi(),
	});
}
