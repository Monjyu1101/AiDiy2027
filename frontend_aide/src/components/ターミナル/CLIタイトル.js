// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// CLIの識別子・正式表示名は変えず、Termタイトル内だけ短くする。
export function cliTitleName(cli) {
  return cli?.id === 'aidiy_hermes' ? 'Hermes' : cli?.id === 'aidiy_pi' ? 'Pi' : cli?.id === 'aidiy_gemini' ? 'Gemini' : cli?.id === 'aidiy_codex' ? 'Codex' : cli?.name || '';
}
