// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.

export function 端末貼り付け文字列(value, bracketedPaste) {
  if (typeof value !== 'string') return '';
  // ESCやCtrl文字を入力操作として渡さない。bracketed pasteのない端末では改行やTabも送らない。
  const text = value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, '');
  return bracketedPaste ? text : text.replace(/[\r\n\u2028\u2029]+$/, '').replace(/[\r\n\t\u2028\u2029]+/g, ' ');
}

export function ドロップしたフルパス(files, resolvePath, shell) {
  return Array.from(files ?? [], file => {
    let path;
    try { path = resolvePath(file); } catch { return ''; }
    if (typeof path !== 'string' || !/^(?:[A-Za-z]:[\\/]|\\\\|\/)/.test(path) ||
        /[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(path)) return '';
    if (/^[\p{L}\p{M}\p{N}_.:/\\-]+$/u.test(path)) return path;
    if (/^cmd(?:\.exe)?$/i.test(shell) || (!/^(?:pwsh|powershell)(?:\.exe)?$/i.test(shell) && /^(?:[A-Za-z]:[\\/]|\\\\)/.test(path))) {
      return path.includes('"') ? '' : '"' + path + '"';
    }
    if (/^(?:pwsh|powershell)(?:\.exe)?$/i.test(shell)) return "'" + path.replace(/['‘’]/g, q => q + q) + "'";
    return "'" + path.replaceAll("'", "'\\''") + "'";
  }).filter(Boolean).join(' ');
}
