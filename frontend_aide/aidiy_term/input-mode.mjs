// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027


const aiDiyPromptClis = new Set(['aidiy_hermes', 'aidiy_pi', 'aidiy_gemini', 'aidiy_codex']);
export const usesAiDiyPromptKeys = id => aiDiyPromptClis.has(id);

// ベンダー既定の「改行」専用キーだけを使う。Grokは入力モードによって
// Shift+Enterが送信になるため、自動変換しない。
const externalNewlineKeys = Object.freeze({
 claude: 'ctrl-j', codex: 'ctrl-j', agy: 'ctrl-j', agy_exe: 'ctrl-j', opencode: 'ctrl-j',
 copilot: 'shift-enter', muse: 'shift-enter',
});
export const externalNewlineKey = id => Object.hasOwn(externalNewlineKeys, id) ? externalNewlineKeys[id] : undefined;
export const externalPromptCommands = Object.keys(externalNewlineKeys).map(id => id === 'agy_exe' ? 'agy.exe' : id);
export function externalPromptMarker(value) {
 if (value === 'D' || value.startsWith('D;')) return null;
 const id = /^P;AiDiyExternalCli=([a-z_.]+)$/.exec(value)?.[1];
 const cli = id === 'agy.exe' ? 'agy_exe' : id;
 return externalNewlineKey(cli) ? cli : undefined;
}

// OSC 133;P は既存のシェル統合のプロパティ通知。D は通常シェルに戻った通知。
export function aiDiyPromptMarker(value) {
 if (value === 'P;AiDiyNewline=1') return true;
 if (value === 'P;AiDiyNewline=0' || value === 'D' || value.startsWith('D;')) return false;
}

// 出力履歴の切詰めとは独立して、現在の入力モードを保持する。
// ESC/C1 CSIの境界とC0を追跡し、分割されたDECSET/DECRSTとRISに対応する。
export function termInputMode() {
 let state = '', parameters = '', enabled = false, aiDiyPrompt, externalCli;
 function endOsc() {
  if (parameters.startsWith('133;')) {
   const marker = parameters.slice(4);
   aiDiyPrompt = aiDiyPromptMarker(marker) ?? aiDiyPrompt;
   const cli = externalPromptMarker(marker);
   if (cli !== undefined) externalCli = cli;
  }
  state = ''; parameters = '';
 }
 return {
  write(data) {
   for (const character of data) {
    const code = character.charCodeAt(0);
    // OSC の文字は CSI として解釈しない。ST 以外の ESC は xterm 同様に新たな制御列。
    if (state === 'oscEscape') {
     if (character === '\\') { endOsc(); continue; }
     state = 'escape'; parameters = '';
    }
    if (state === 'osc') {
     if (character === '\x07' || character === '\x9c') endOsc();
     else if (code === 0x18 || code === 0x1a) { state = ''; parameters = ''; }
     else if (character === '\x1b') state = 'oscEscape';
     else if (parameters.length < 128) parameters += character;
     continue;
    }
    if (character === '\x1b') { state = 'escape'; parameters = ''; continue; }
    if (character === '\x9d') { state = 'osc'; parameters = ''; continue; }
    if (character === '\x9b') { state = 'csi'; parameters = ''; continue; }
    if (code === 0x18 || code === 0x1a || (code >= 0x80 && code < 0xa0)) { state = ''; continue; }
    if (code < 0x20 || code === 0x7f) continue;
    if (state === 'escape') {
     if (character === 'c') { enabled = false; aiDiyPrompt = false; externalCli = null; }
     state = character === '[' ? 'csi' : character === ']' ? 'osc' : ''; continue;
    }
    if (state !== 'csi') continue;
    if (code >= 0x40 && code <= 0x7e) {
     if ((character === 'h' || character === 'l') && /^\?[\d;:]*$/.test(parameters)
       && parameters.slice(1).split(';').slice(0, 32).some(value => Number(value.split(':')[0]) === 9001)) enabled = character === 'h';
     state = '';
    } else if (code >= 0x20 && code < 0x40 && parameters.length < 1024) parameters += character;
    else state = '';
   }
  },
  get enabled() { return enabled; },
  get aiDiyPrompt() { return aiDiyPrompt; },
  get externalCli() { return externalCli; },
 };
}
