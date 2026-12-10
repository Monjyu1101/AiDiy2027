// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import type { Router } from 'vue-router';

export function 画面遷移先(router: Router, value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') return '';
  // 全角の区切りは呼出元 URL 自体にだけ適用し、クエリ内の値はそのまま保持する。
  const target = raw.startsWith('／') ? raw.replace(/／/g, '/').replace(/？/g, '?').replace(/＆/g, '&').replace(/＝/g, '=') : raw;
  const path = target.split(/[?#]/, 1)[0];
  let decoded: string;
  try { decoded = decodeURIComponent(path); } catch { return ''; }
  if (!decoded.startsWith('/') || decoded.startsWith('//') || /[\\?#\x00-\x1f\x7f]/.test(decoded)) return '';
  const resolved = router.resolve(decoded + target.slice(path.length));
  return resolved.name && resolved.matched.length ? resolved.fullPath : '';
}
