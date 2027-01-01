// AiDiy: provider changes start a new session without replaying the old conversation.
import {
  activeAiDiyGoogleProvider,
  aidiyGeminiEfforts,
  aidiyGeminiModelArgument,
  aidiyGeminiReadOnly,
  aidiyGeminiSelectableModels,
  parseAiDiyGoogleModel,
  type Config,
} from '@google/gemini-cli-core';
import { runExitCleanup } from '../utils/cleanup.js';

export function canChooseAiDiyCli(config?: Config | null): boolean {
  return config?.getApprovalMode?.() === 'yolo' && !aidiyGeminiReadOnly();
}

export async function selectAiDiyModel(config: Config, value: string, persist: boolean) {
  const provider = activeAiDiyGoogleProvider();
  if (!provider) throw new Error('AiDiy のモデル設定ではありません。');
  const [model, ...effort] = value.split(',');
  const route = parseAiDiyGoogleModel(model, provider);
  const argument = [route.id, ...effort].join(',');
  if (route.provider.endsWith('_cli') && !canChooseAiDiyCli(config)) {
    throw new Error('外部 CLI は通常の YOLO モードで選択してください。');
  }
  if (route.provider === provider) {
    // Google の明示モデルを許す従来経路は維持する。
    if (!['google_chat', 'freeai_chat', 'google_oauth'].includes(provider) &&
        !aidiyGeminiSelectableModels(canChooseAiDiyCli(config)).includes(route.id)) {
      throw new Error('このモデルは Diag の Gemini 一覧にありません。');
    }
    aidiyGeminiModelArgument(argument);
    config.setModel(route.model, !persist);
    return route;
  }

  if (!aidiyGeminiSelectableModels(canChooseAiDiyCli(config)).includes(route.id)) {
    throw new Error('このモデルは Diag の Gemini 一覧にありません。');
  }
  const send = process.send?.bind(process);
  if (!send || process.env['SANDBOX'] ||
      process.env['AIDIY_GEMINI_SWITCH_PARENT'] !== String(process.ppid)) {
    throw new Error(`接続先を変えるには aidiy_gemini --model ${argument} で起動し直してください。`);
  }
  // 失敗しても元のセッションのエフォートは変更しない。
  if (effort.length && (effort.length !== 1 || !aidiyGeminiEfforts(route.id).includes(effort[0]))) {
    throw new Error('この Gemini モデルでは指定したエフォートを使用できません。');
  }
  await new Promise<void>((resolve, reject) => {
    send(
      { type: 'aidiy-gemini-switch-model', model: argument, persist },
      (error: Error | null) => (error ? reject(error) : resolve()),
    );
  });
  await runExitCleanup();
  process.exit(79);
}
