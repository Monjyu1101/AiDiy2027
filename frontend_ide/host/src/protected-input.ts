// 保護値はホスト内だけで照合し、ブラウザには警告文のみ渡す。
import { containsProtectedInput, protectedInputMessage } from '../../../scripts/aidiy-protected-strings.mjs';

export function 保護入力検査(text: string, project: string): string | undefined {
  return containsProtectedInput(project, text) ? protectedInputMessage : undefined;
}
