// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

// AiDiy CLI の起動にはOS・端末・ランタイムの設定だけを継承する。
// 値を列挙してからのマスクは行わず、未知の名前の資格情報も読み込まない。
const allowed = new Set(`
  PATH PATHEXT SYSTEMROOT WINDIR SYSTEMDRIVE COMSPEC PROGRAMDATA PROGRAMFILES
  PROGRAMFILES(X86) PROGRAMW6432 COMMONPROGRAMFILES COMMONPROGRAMFILES(X86)
  USERPROFILE HOMEDRIVE HOMEPATH USERNAME USERDOMAIN COMPUTERNAME APPDATA LOCALAPPDATA
  PROCESSOR_ARCHITECTURE NUMBER_OF_PROCESSORS OS TEMP TMP TMPDIR HOME USER LOGNAME
  SHELL LANG LANGUAGE LC_ALL LC_CTYPE LC_MESSAGES TZ TERM AIDIY_TERM_INPUT COLORTERM NO_COLOR FORCE_COLOR
  DISPLAY WAYLAND_DISPLAY XAUTHORITY XDG_RUNTIME_DIR XDG_DATA_DIRS XDG_CONFIG_HOME
  XDG_CACHE_HOME XDG_DATA_HOME XDG_STATE_HOME DBUS_SESSION_BUS_ADDRESS
  PYTHONUTF8 PYTHONIOENCODING PYTHONUNBUFFERED NODE_EXTRA_CA_CERTS SSL_CERT_FILE SSL_CERT_DIR
  REQUESTS_CA_BUNDLE CURL_CA_BUNDLE
  HTTP_PROXY HTTPS_PROXY NO_PROXY ALL_PROXY NODE_USE_ENV_PROXY NODE_USE_SYSTEM_CA
  CODEX_HOME GROK_HOME PI_CODING_AGENT_DIR GEMINI_CLI_NO_RELAUNCH NO_BROWSER
`.trim().split(/\s+/));

export function aidiyCliEnvironment(env) {
  return Object.fromEntries(Object.keys(env)
    .filter(name => allowed.has(name.toUpperCase()))
    .map(name => [name, env[name]]));
}

// Diag / Gemini 子プロセスの設定だけ。ローカル MCP は外部プロキシへ送らない。
export function withAidiyLoopbackNoProxy(env) {
  const result = { ...env };
  const names = Object.keys(result).filter(name => name.toUpperCase() === 'NO_PROXY');
  const current = [result.no_proxy, result.NO_PROXY, ...names.map(name => result[name])]
    .find(value => typeof value === 'string' && value.trim());
  for (const name of names) delete result[name];
  result.NO_PROXY = [...new Set([...(current?.trim().split(/[,\s]+/).filter(Boolean) ?? []),
    'localhost', '.localhost', '127.0.0.1', '[::1]', '::1'])].join(',');
  return result;
}
