<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import StatusBar from '../共通表示/状態バー.vue';
import PanelToggle from '../コード/パネル表示切替.vue';
import TerminalWelcome from '../ターミナル/開始表示.vue';
import { cliTitleName } from './CLIタイトル.js';
import { termKeyHandler } from './キー入力.js';
import { createTermFontFit } from './横幅フォント.js';
import { termInputFocus } from './入力フォーカス.js';
import { termImeAnchor } from './IME入力位置.js';
import { termCompletion, cliCompletions } from '../ターミナル/コマンド補完.js';
import { createCommandFoldTone } from './折畳配色.js';
import { 端末貼り付け文字列, ドロップしたフルパス } from './貼り付け.js';
const props = defineProps({ base: String, icon: String, desktop: Boolean, linked: Boolean, visible: { type: Boolean, default: true } });
const windowTitle = ref(''), panel = ref(null);
const panelCollapsed = ref(false), panelHidden = ref(false);
const container = ref(null), connected = ref(false), status = ref('起動中'), project = ref(''), shell = ref(''), error = ref('');
const completion = ref(''), toolsOnline = ref(false), cli = ref(null);
const title = computed(() => (windowTitle.value || (props.linked ? 'AiDiy AIDE / Term' : 'AiDiy Term')) + (cliTitleName(cli.value) ? ' / ' + cliTitleName(cli.value) : ''));
const toolsEnabled = ref(true), toolsChanging = ref(false), socketReady = ref(false);
const ghostRows = ref([]);
const inputStarted = ref(false);
const completionDescription = computed(() => cliCompletions[completion.value.split(' ')[0]]?.description || '');
const projectName = computed(() => project.value.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || project.value);
let terminal, fit, fontFit, socket, observer, input, key, resize, cursor, scroll, render, osc, inputFocus, imeAnchor, keyInput, completionEnabled = false, disposed = false;
let reconnectTimer, reconnectDelay = 1000, replaying = false;
let 保留中の貼り付け;
function 貼り付けを取り消す() { 保留中の貼り付け = undefined; }
const ended = ref(false);
function cancelReconnect() {
  if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
  reconnectTimer = undefined;
}
function retryConnection() {
  if (!props.desktop || disposed || ended.value || socket?.readyState !== WebSocket.CLOSED || reconnectTimer !== undefined) return;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = undefined;
    if (socket?.readyState === WebSocket.CLOSED && !ended.value) connect();
  }, reconnectDelay);
  reconnectDelay = Math.min(8000, reconnectDelay * 2);
}
function resumeConnection() {
  if (!props.desktop || disposed || ended.value || document.hidden || socket?.readyState !== WebSocket.CLOSED) return;
  connect();
}
// 折畳アイコンの配色（実行中シアン脈動／終了コードで緑・赤。未実行で折畳・展開時は無色）。
const foldTone = createCommandFoldTone();
watch(panelCollapsed, collapsed => foldTone.collapsed(collapsed));
function startInput() {
  if (!connected.value || inputStarted.value) return;
  inputStarted.value = true;
  nextTick(() => { if (!disposed) { fitTerminal(); updateCompletion(); } });
}
async function clearDisplay() {
  terminal.clear();
  inputStarted.value = !!cli.value;
  await nextTick();
  if (disposed) return;
  fitTerminal(); updateCompletion(); terminal.focus();
}
function updateCompletion() {
  completion.value = connected.value && completionEnabled ? termCompletion(terminal.buffer.active) : '';
  ghostRows.value = [];
  if (!completion.value || !props.visible) return;
  const buffer = terminal.buffer.active, screen = container.value.querySelector('.xterm-screen');
  if (!screen) return;
  const bounds = screen.getBoundingClientRect(), outer = container.value.getBoundingClientRect();
  const width = bounds.width / terminal.cols, height = bounds.height / terminal.rows;
  let x = buffer.cursorX, y = buffer.baseY + buffer.cursorY - buffer.viewportY;
  const previous = x > 0 ? buffer.getLine(buffer.baseY + buffer.cursorY)?.getCell(x - 1)?.getChars() : '';
  let suffix = (previous === ' ' ? '' : ' ') + cliCompletions[completion.value.split(' ')[0]].options;
  // コマンド直後の空白は透過のままにして、端末自身のカーソルを隠さない。
  if (suffix.startsWith(' ')) { x++; suffix = suffix.slice(1); }
  const rows = [];
  while (suffix && y < terminal.rows) {
    if (x >= terminal.cols) { x = 0; y++; continue; }
    const text = suffix.slice(0, terminal.cols - x);
    if (y >= 0) rows.push({ text, style: { left: `${bounds.left - outer.left + x * width}px`, top: `${bounds.top - outer.top + y * height}px`, width: `${(terminal.cols - x) * width}px`, height: `${height}px`, lineHeight: `${height}px` } });
    suffix = suffix.slice(text.length); x = 0; y++;
  }
  ghostRows.value = rows;
}
function send(value) { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value)); }
function sendInput(data) {
  貼り付けを取り消す();
  if (!connected.value || replaying) return;
  for (let i = 0; i < data.length; i += 16000) send({ type: 'input', data: data.slice(i, i + 16000) });
}
function 貼り付け可能() {
  return !disposed && props.visible && !panelCollapsed.value && !panelHidden.value &&
    connected.value && !replaying && socket?.readyState === WebSocket.OPEN;
}
function 端末に貼り付け(value) {
  if (!貼り付け可能()) return;
  const text = 端末貼り付け文字列(value, terminal.modes.bracketedPasteMode);
  if (!text) return;
  startInput(); terminal.focus(); terminal.paste(text);
}
function 右クリック用クリップボード(event) {
  if (!event.isTrusted || event.button !== 2 || !貼り付け可能()) return;
  if (props.desktop && window.aidiyWindow?.readTermClipboard) return () => window.aidiyWindow.readTermClipboard();
  if (typeof navigator.clipboard?.readText === 'function') return () => navigator.clipboard.readText();
}
function 右クリックの端末送信を止める(event) {
  // xtermはcontextmenuより先のmousedownでCLIに右ボタンを送る。
  // Termが貼る場合だけ、その通知を止めてCLI側との二重貼り付けを防ぐ。
  if (右クリック用クリップボード(event)) event.stopPropagation();
}
async function 右クリック貼り付け(event) {
  const read = 右クリック用クリップボード(event);
  if (!read) return;
  event.preventDefault(); event.stopPropagation();
  const current = socket, request = 保留中の貼り付け = {};
  try {
    const value = await read();
    if (request === 保留中の貼り付け && current === socket && document.hasFocus()) 端末に貼り付け(value);
  } catch { /* 読み取りが許可されなければ何も送らない。Ctrl+Vは従来どおり。 */ }
  finally { if (request === 保留中の貼り付け) 貼り付けを取り消す(); }
}
function ファイルをドラッグ中(event) {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault(); event.stopPropagation();
  event.dataTransfer.dropEffect = props.desktop && window.aidiyWindow?.selectedFilePath && 貼り付け可能() ? 'copy' : 'none';
}
function ファイルをドロップ(event) {
  if (!event.dataTransfer?.types.includes('Files') && !event.dataTransfer?.files.length) return;
  event.preventDefault(); event.stopPropagation();
  // 通常のWebでは File.name しか得られない。偽のフルパスを送らない。
  const pathOf = props.desktop && window.aidiyWindow?.selectedFilePath;
  if (!pathOf || !貼り付け可能()) return;
  端末に貼り付け(ドロップしたフルパス(event.dataTransfer.files, pathOf, shell.value));
}
function interrupt() {
  if (!connected.value) return;
  startInput(); sendInput('\x03'); terminal.focus();
}
function toggleTools() {
  if (!socketReady.value || toolsChanging.value) return;
  toolsChanging.value = true;
  send({ type: 'tools-check', enabled: !toolsEnabled.value });
}
function fitTerminal() {
  if (panelCollapsed.value || !props.visible || !container.value?.clientWidth || !container.value?.clientHeight) return;
  fontFit?.();
}
function connect(restart = false) {
  if (disposed) return;
  cancelReconnect(); 貼り付けを取り消す(); replaying = false;
  if (restart) ended.value = false;
  if (restart || !props.desktop) inputStarted.value = false;
  socketReady.value = false; toolsChanging.value = false; cli.value = null;
  const previous = socket; socket = undefined; previous?.close();
  completion.value = ''; completionEnabled = false; connected.value = false; error.value = ''; status.value = '起動中'; foldTone.reset();
  const url = new URL(props.base + 'socket', location.href); url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  const current = socket = new WebSocket(url);
  current.onopen = () => {
    if (current !== socket || disposed) return current.close();
    // reset()だけではxtermの未解析出力が残る。旧PTYの9001要求が後から
    // 復活しないよう先行出力を排出してから表示をリセットし、所有PTYに接続する。
    terminal.write('', () => {
      if (current !== socket || disposed || current.readyState !== WebSocket.OPEN) return;
      keyInput.reset(); terminal.reset(); fitTerminal(); send({ type: 'start', cols: terminal.cols, rows: terminal.rows, ...(restart ? { restart: true } : {}) });
    });
  };
  current.onmessage = event => {
    if (current !== socket || disposed) return;
    const message = JSON.parse(event.data);
    if (message.type === 'ready') {
      cancelReconnect(); reconnectDelay = 1000;
      cli.value = message.cli || null;
      replaying = message.windowOwned === true;
      connected.value = message.state === undefined || message.state === 'running';
      ended.value = message.state === 'exited' || message.state === 'error';
      if (cli.value) { inputStarted.value = true; nextTick(fitTerminal); }
      socketReady.value = true; toolsOnline.value = !!message.toolsOnline; toolsEnabled.value = !!message.toolsEnabled; completionEnabled = !!message.completion;
      status.value = connected.value ? '実行中' : message.state === 'error' ? 'エラー' : '終了'; project.value = message.project; shell.value = message.shell; inputFocus.request();
    }
    if (message.type === 'tools') { toolsOnline.value = !!message.online; toolsEnabled.value = !!message.enabled; toolsChanging.value = false; }
    if (message.type === 'data') terminal.write(message.data, () => { if (current === socket && current.readyState === WebSocket.OPEN) { current.send(JSON.stringify({ type: 'ack', length: message.data.length })); updateCompletion(); } });
    // 表示履歴の再生中にxtermが作った応答はPTYに送らない。再生後に最新モードを復元する。
    if (message.type === 'keyboard-mode') terminal.write('', () => { if (current === socket && !disposed) { keyInput.restore(message.win32InputMode, message.aiDiyPrompt, message.externalCli); replaying = false; } });
    if (message.type === 'exit') { ended.value = true; foldTone.shellExited(message.exitCode); connected.value = false; completion.value = ''; status.value = `終了 (${message.exitCode})`; terminal.writeln(`\r\n[${cli.value?.name || 'シェル'}が終了しました: ${message.exitCode}]`); }
    if (message.type === 'error') { if (cli.value || props.desktop) { ended.value = true; connected.value = false; } error.value = message.message; status.value = 'エラー'; }
  };
  current.onclose = () => { if (current !== socket || disposed) return; socketReady.value = false; toolsChanging.value = false; connected.value = false; toolsOnline.value = false; completion.value = ''; if (status.value === '実行中' || status.value === '起動中') status.value = '切断'; retryConnection(); };
  current.onerror = () => { if (current === socket && !disposed) error.value = '端末に接続できません。接続し直してください。'; };
}
watch(() => props.visible, async visible => { inputFocus?.cancel(); if (visible) { await nextTick(); if (!disposed && props.visible) { fitTerminal(); inputFocus?.request({ explicit: true }); } } });
watch(panelCollapsed, async collapsed => { inputFocus?.cancel(); if (!collapsed) { await nextTick(); fitTerminal(); } });
onMounted(() => {
  if (props.desktop && props.linked) void window.aidiyWindow?.title?.().then(title => { if (!disposed && typeof title === 'string') windowTitle.value = title; }).catch(() => {});
  terminal = new Terminal({ cursorBlink: true, fontSize: 14, fontFamily: 'Consolas, "Noto Sans Mono", monospace', scrollback: 5000,
    theme: { background: '#000', foreground: '#dce6f2', cursor: '#ffffff', selectionBackground: '#365b78' } });
  fit = new FitAddon(); terminal.loadAddon(fit); terminal.open(container.value); fontFit = createTermFontFit(terminal, fit); fitTerminal();
  imeAnchor = termImeAnchor(terminal);
  inputFocus = termInputFocus({ panel: panel.value, terminal, available: () => !panelCollapsed.value && props.visible && connected.value });
  keyInput = termKeyHandler(data => { startInput(); sendInput(data); }, { terminal, currentCli: () => cli.value?.id });
  terminal.attachCustomKeyEventHandler(keyInput);
  input = terminal.onData(sendInput);
  key = terminal.onKey(startInput);
  container.value.addEventListener('input', startInput, true);
  container.value.addEventListener('paste', startInput, true);
  osc = terminal.parser.registerOscHandler(133, marker => {
    keyInput.marker(marker);
    return foldTone.marker(marker);
  });
  resize = terminal.onResize(({ cols, rows }) => { if (connected.value) send({ type: 'resize', cols, rows }); });
  cursor = terminal.onCursorMove(updateCompletion);
  scroll = terminal.onScroll(updateCompletion);
  render = terminal.onRender(updateCompletion);
  window.addEventListener('resize', fitTerminal);
  window.addEventListener('blur', 貼り付けを取り消す);
  if (props.desktop) {
    window.addEventListener('focus', resumeConnection);
    window.addEventListener('online', resumeConnection);
    document.addEventListener('visibilitychange', resumeConnection);
  }
  observer = new ResizeObserver(fitTerminal); observer.observe(container.value);
  connect();
});
onBeforeUnmount(() => { disposed = true; cancelReconnect(); 貼り付けを取り消す(); window.removeEventListener('blur', 貼り付けを取り消す); window.removeEventListener('focus', resumeConnection); window.removeEventListener('online', resumeConnection); document.removeEventListener('visibilitychange', resumeConnection); window.removeEventListener('resize', fitTerminal); inputFocus?.dispose(); imeAnchor?.dispose(); keyInput?.dispose(); socket?.close(); observer?.disconnect(); input?.dispose(); key?.dispose(); container.value?.removeEventListener('input', startInput, true); container.value?.removeEventListener('paste', startInput, true); resize?.dispose(); osc?.dispose(); cursor?.dispose(); scroll?.dispose(); render?.dispose(); terminal?.dispose(); });
</script>
<template>
  <section ref="panel" class="ai-component term-component" :class="{ 'panel-collapsed': panelHidden, 'desktop-window': desktop, 'term-waiting': !inputStarted }">
    <StatusBar :hide-connection-bar="panelHidden" :title="title" :mode="toolsEnabled ? 'online' : 'offline'" :status="toolsEnabled ? '' : '確認OFF'" :connected="toolsOnline" :desktop="desktop" clock-pulse><template #leading><PanelToggle :collapsed="panelCollapsed" :tone="foldTone.tone.value || undefined" :desktop="desktop" @toggle="panelCollapsed = !panelCollapsed" @hidden="panelHidden = $event" /></template></StatusBar>
    <div class="component-toolbar"><span :title="project">プロジェクト: {{ projectName }}</span><nav><button class="auto-connect" role="switch" :aria-checked="toolsEnabled" :title="`Tools接続確認 ${toolsEnabled ? 'ON' : 'OFF'}`" :disabled="!socketReady || toolsChanging" @click="toggleTools"><span>Tools接続確認</span><span class="auto-connect-track" aria-hidden="true"><span class="auto-connect-thumb"></span></span></button><button :disabled="!connected" title="実行中の処理へ割り込みを送信（キーボードのCtrl+Cはコピー専用）" @click="interrupt">Ctrl+C送信</button><button @click="clearDisplay">表示クリア</button><button v-if="!connected" @click="connect(!cli && ended)">{{ cli || (desktop && !ended) ? '再接続' : '再起動' }}</button></nav></div>
    <div v-if="!inputStarted" class="term-welcome"><TerminalWelcome kind="term" :icon="icon || '/development/AiDiy.png'" /></div>
    <div class="term-screen" aria-label="ターミナル" @mousedown.capture="右クリックの端末送信を止める" @contextmenu.capture="右クリック貼り付け" @dragover.capture="ファイルをドラッグ中" @drop.capture="ファイルをドロップ"><div ref="container" class="term-viewport"><div v-if="completion" class="term-completion" role="status" :aria-label="`${completion}（Tabで補完）`"><span v-for="(row, i) in ghostRows" :key="i" class="term-ghost-row" :style="row.style" aria-hidden="true">{{ row.text }}</span></div></div></div>
    <div class="term-meta"><span :title="cli ? `${cli.name} · ${cli.mode} · モデル指定なし` : completionDescription">{{ completion ? 'Tabで補完 · Enterで実行' : `${shell}${cli ? ` · ${cli.mode} · モデル指定なし` : ''} · ${status}` }}</span><span :title="'Toolsサーバーの稼働状態'">Tools {{ !toolsEnabled ? '確認OFF' : toolsOnline ? 'オンライン' : 'オフライン' }}</span></div>
    <p v-if="error" class="term-error" role="alert">{{ error }}</p>
  </section>
</template>
<style scoped>
.term-component.panel-collapsed > :not(.panel-brand){display:none!important}
.term-component{height:100%;min-height:0;min-width:0;display:flex;flex-direction:column;background:#000;color:var(--foreground);font:var(--vscode-font-size,13px)/1.65 var(--vscode-font-family,"Segoe UI","Yu Gothic UI",sans-serif);container:term-panel / size}
.component-toolbar button{padding:2px 7px;border-color:var(--border);font-size:11px;line-height:1.4;background:transparent}
.term-welcome{flex:1;min-height:0;overflow:auto;background:var(--surface);container-type:size}
.term-waiting .term-screen{flex:none;height:84px;max-height:30%;border-top:1px solid var(--border)}
.term-meta{display:flex;justify-content:space-between;gap:8px;flex:none;padding:2px 8px;color:var(--muted);font-size:10px;border-top:1px solid var(--border)}
.term-meta>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.term-meta>span:last-child{flex:none;white-space:nowrap}
.term-screen{position:relative;flex:1;min-height:0;min-width:0;padding:8px;overflow:hidden}.term-error{color:#ffbac3;margin:6px 10px;font-size:12px}
/* FitAddonには余白を除いた領域を渡し、小さな画面でも最後の入力行を切らない。 */
.term-viewport{position:relative;width:100%;height:100%;min-width:0;min-height:0}
.term-completion{pointer-events:none}.term-ghost-row{position:absolute;z-index:4;white-space:pre;overflow:hidden;font:14px Consolas,"Noto Sans Mono",monospace;color:#77818f;background:#000}
/* 単独窓・AIDE内タブとも、低い時は起動案内より端末の数行を優先する。 */
@container term-panel (max-height:240px){
 .term-welcome{display:none}
 .term-waiting .term-screen{flex:1;height:auto;max-height:none;border-top:0}
 .term-error{flex:none;max-height:1.65em;overflow:auto;margin:2px 8px;overflow-wrap:anywhere}
}
@container (max-height:240px){
 .term-welcome :deep(.terminal-welcome){padding:4px 0}
 .term-welcome :deep(.welcome-mark){width:36px;height:36px;margin-bottom:6px}
 .term-welcome :deep(.welcome-mark img){width:28px;height:28px}
 .term-welcome :deep(.welcome-eyebrow){font-size:9px;margin-bottom:4px}
 .term-welcome :deep(h1){font-size:16px;margin-bottom:4px}
 .term-welcome :deep(.welcome-caption){font-size:9px;line-height:1.4}
}
</style>

