// AiDiy: API キーは共通 JSON、OAuth は共有ログインだけを使用する。
let enabled = false;
export function enableAidiyAuthPolicy(): void { enabled = true; }
export function aidiyAuthPolicyEnabled(): boolean { return enabled; }
