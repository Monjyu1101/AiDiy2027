// 保護値はホスト内だけで照合し、ブラウザには警告文のみ渡す。
import { protectedInputWarning } from '../../../scripts/aidiy-protected-strings.mjs';

export function 保護入力検査(text: string, project: string): string | undefined {
  return protectedInputWarning(project, text);
}
