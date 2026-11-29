import { openAIResponsesApi } from "../api/openai-responses.lazy.ts";
import { envApiKeyAuth, lazyOAuth } from "../auth/helpers.ts";
import { loadGrokOAuth } from "../auth/oauth/load.ts";
import { createProvider, type Provider } from "../models.ts";
import { GROK_MODELS } from "./grok.models.ts";

export function grokProvider(): Provider<"openai-responses"> {
	return createProvider({
		id: "grok",
		name: "Grok",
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
		models: Object.values(GROK_MODELS),
		api: openAIResponsesApi(),
	});
}
