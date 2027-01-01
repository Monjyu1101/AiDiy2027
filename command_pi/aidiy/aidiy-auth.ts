// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import { parseArgs } from "../packages/coding-agent/src/cli/args.ts";
import { checkProviderAuth, createAuthCheckModelRuntime } from "../packages/coding-agent/src/cli/auth-check.ts";
import { isAuthCommandHelp, parseAuthCommand } from "../packages/coding-agent/src/cli/auth-command.ts";
import { AuthStorage } from "../packages/coding-agent/src/core/auth-storage.ts";
import { aidiyProviders, SECTIONS } from "./aidiy-providers.ts";

/** Pi の auth check の出力形式を使う。共有ログインの更新や資格情報の出力は行わない。 */
export async function runAidiyAuth(args: string[]): Promise<number> {
	if (isAuthCommandHelp(args)) {
		console.log("aidiy_pi auth check (--provider <区分> | --model <区分/モデル>) [--json] [--no-refresh]");
		console.log("AiDiy の API 設定または共有ログインの有無を通信なしで確認します。外部 CLI の認証は各 CLI で確認してください。");
		return 0;
	}
	if (args[1] !== "check" || args.includes("--credentials")) {
		console.error("AiDiy の認証は _config/AiDiy_key.json または共有ログインで管理します。認証情報の表示はできません。");
		return 2;
	}
	try {
		const command = parseAuthCommand(args);
		if (!command || command.kind !== "check" || command.credentials) return 2;
		const parsed = parseArgs(command.args);
		if (parsed.diagnostics.length) throw new Error();
		const runtime = await createAuthCheckModelRuntime(AuthStorage.inMemory());
		try {
			for (const provider of aidiyProviders()) runtime.registerNativeProvider(provider);
			const result = await checkProviderAuth(parsed, runtime, { refresh: false });
			if (result.status === "ready" && SECTIONS[result.provider]?.oauth) result.authType = "oauth";
			console.log(command.json ? JSON.stringify(result) : result.status);
			return result.status === "ready" ? 0 : result.status === "not_ready" ? 1 : 2;
		} finally {
			await runtime.dispose();
		}
	} catch {
		console.error("認証設定を確認できません。aidiy_pi auth --help で指定方法を確認してください。");
		return 2;
	}
}
