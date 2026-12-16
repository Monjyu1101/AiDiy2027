// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// xterm 6.0.0用。upstream #5759と同じく、変換開始時にtextareaと変換表示を再同期する。
// 同期描画が分割受信されたときは未確定の実カーソルをIMEに渡さない。入力データは変更しない。
// xterm更新時は本体側の対応を確認し、不要になった互換処理を撤去する。
export function termImeAnchor(terminal) {
  const textarea = terminal?.textarea;
  const core = terminal?._core;
  const helper = core?._compositionHelper;
  if (!textarea || typeof core?._syncTextArea !== 'function' || typeof helper?.updateCompositionElements !== 'function') {
    return { dispose() {} };
  }
  const syncTextArea = core._syncTextArea;
  const updateComposition = helper.updateCompositionElements;
  const view = core._compositionView;
  const drawing = () => terminal.modes?.synchronizedOutputMode === true;
  let pending = false;
  // xtermはカーソル移動ごとにtextareaを更新するため、DEC 2026中でも分割受信すると
  // 画面にまだ出していない描画用カーソル（Piの右端等）へIME候補が移動する。
  const syncWhenStable = () => {
    if (drawing()) { pending = true; return; }
    syncTextArea.call(core);
  };
  const updateWhenStable = (dontRecurse) => {
    if (drawing()) {
      pending = true;
      if (helper.isComposing && view) {
        // 位置は固定しても、変換文字列が伸びる分の幅は確保する。
        // textareaが狭いとChromiumが入力カーソルを追って横スクロールする。
        const { width, height } = view.getBoundingClientRect();
        textarea.style.width = Math.max(width, 1) + 'px';
        textarea.style.height = Math.max(height, 1) + 'px';
      }
      return;
    }
    updateComposition.call(helper, dontRecurse);
  };
  const finishFrame = () => {
    if (!pending || drawing()) return;
    pending = false;
    syncWhenStable();
    updateWhenStable(true);
  };
  core._syncTextArea = syncWhenStable;
  helper.updateCompositionElements = updateWhenStable;
  const parsed = terminal.onWriteParsed?.(finishFrame);
  // xtermのタイムアウトで同期描画が解除された場合にも追従する。
  const rendered = terminal.onRender?.(finishFrame);
  // captureはxtermのcompositionstartより先、bubbleは後に登録して実行する。
  const beforeStart = () => syncWhenStable();
  const afterStart = () => {
    if (drawing() && view) {
      // 新しい変換表示も、直前に確定したtextareaの位置に置く。
      view.style.left = textarea.style.left;
      view.style.top = textarea.style.top;
      view.style.height = textarea.style.height;
      view.style.fontFamily = terminal.options?.fontFamily ?? '';
      view.style.fontSize = terminal.options?.fontSize ? terminal.options.fontSize + 'px' : '';
      view.style.lineHeight = textarea.style.lineHeight;
    }
    updateWhenStable();
  };
  textarea.addEventListener('compositionstart', beforeStart, true);
  textarea.addEventListener('compositionstart', afterStart);
  return { dispose() {
    textarea.removeEventListener('compositionstart', beforeStart, true);
    textarea.removeEventListener('compositionstart', afterStart);
    parsed?.dispose();
    rendered?.dispose();
    if (core._syncTextArea === syncWhenStable) core._syncTextArea = syncTextArea;
    if (helper.updateCompositionElements === updateWhenStable) helper.updateCompositionElements = updateComposition;
  } };
}
