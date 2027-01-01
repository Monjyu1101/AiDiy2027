// AiDiy: API キーは共通 JSON、OAuth は共有ログインだけを使用する。
let mode: "read-only" | "yolo" | undefined;

export function enableAidiyAuthPolicy(readOnly = false): void {
	mode = readOnly ? "read-only" : "yolo";
}

export function aidiyAuthPolicyEnabled(): boolean {
	return mode !== undefined;
}

// 端末の自動再開と終了時の案内でも同じ入口・権限を使う。
export function aidiyResumeArgs(): string[] | undefined {
	if (!mode) return undefined;
	return mode === "read-only" ? ["aidiy_pi", "--read-only"] : ["aidiy_pi"];
}
