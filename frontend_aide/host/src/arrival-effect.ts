/*!
 * -*- coding: utf-8 -*-
 *
 * -------------------------------------------------------------------------
 * COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
 * Licensed under "AiDiy 公開利用ライセンス v1.1".
 * Commercial use requires prior written consent from all copyright holders.
 * See LICENSE for full terms. Thank you for keeping the rules.
 * https://github.com/monjyu1101/AiDiy2027
 * -------------------------------------------------------------------------
 */

// 発言の登場演出（AiDiy Code / AiDiy Live 共通）。
// 発言は透明のまま通常どおり配置して場所を確保し、そこへ枠を飛ばしてから白い光とぼかしで浮かび上がらせる。
// ユーザー発言は送信した入力枠、AI回答は画面中央の受信通知（ターミナル演出）を飛ばす。
// OS の「動きを減らす」設定には従わず、Windows / macOS / Linux で同じ演出にする。
// 見た目のクラス（.input-flight / .answer-popup / arrival-waiting / arrival-pending / arrival-reveal）は
// Code / Live 共通の Vue 画面の frontend_aide/src/components/共通表示/会話表示.css に定義する。

// ターミナル演出。受信順に行のアンカーを置き、各行の文字送りは独立して進める。
type 表示行 = {
  number: number; content: string; shown: number; drawn: number; closed: boolean; breakCounted?: boolean; anchor?: HTMLElement; text?: Text; cursor?: HTMLElement;
};
const 演出対象行数 = 20;
export type ターミナル演出 = { 追加: (文字列: string, finalize?: boolean) => void; 停止: () => void };
export const 速度設定 = (文字数: number, isStream: boolean) => isStream
  ? { interval: 2, batch: Math.max(8, Math.floor(文字数 / 12) + 2) }
  : { interval: 10, batch: Math.floor(文字数 / 50) + 1 };
export const 演出初期化 = (表示領域: HTMLElement, options: {
  カーソル色: string; isStream: boolean; 初期文字列?: string; 表示更新?: () => void; 完了?: () => void;
}): ターミナル演出 => {
  const doc = 表示領域.ownerDocument, win = doc.defaultView!;
  let blinkVisible = true;
  const カーソル作成 = () => {
    const cursor = doc.createElement('span'); cursor.className = 'terminal-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    Object.assign(cursor.style, { display: 'inline-block', width: '8px', height: '1em', verticalAlign: 'text-bottom', userSelect: 'none',
      backgroundColor: blinkVisible ? options.カーソル色 : 'transparent', color: '#000000' });
    return cursor;
  };
  const textSpan = doc.createElement('span'); textSpan.className = 'terminal-text';
  // 古い行は装飾や個別の DOM を持たない確定本文へ移す。
  const settled = doc.createElement('span'); settled.className = 'terminal-settled';
  let settledChunk: Text | undefined;
  const 初期文字列 = options.初期文字列 ?? '';
  if (初期文字列) {
    settledChunk = doc.createTextNode(初期文字列);
    settled.append(settledChunk);
  }
  textSpan.replaceChildren(settled);
  const waitingCursor = カーソル作成();
  const cursors = new Set<HTMLElement>();
  表示領域.replaceChildren(textSpan, waitingCursor);
  let blinkInterval: number | undefined;
  const 点滅開始 = () => {
    if (blinkInterval !== undefined) return;
    blinkInterval = win.setInterval(() => {
    blinkVisible = !blinkVisible;
    const color = blinkVisible ? options.カーソル色 : 'transparent';
    waitingCursor.style.backgroundColor = color;
    for (const cursor of cursors) cursor.style.backgroundColor = color;
    }, 300);
  };
  const 点滅停止 = () => { win.clearInterval(blinkInterval); blinkInterval = undefined; };
  点滅開始();

  const anchorRows = new Map<number, 表示行>();
  const pending: (表示行 | undefined)[] = [], active: (表示行 | undefined)[] = [];
  let activeHead = 0, preferPending = true, 最新アンカー番号 = 0, 全文表示済み境界 = 0;
  const pacing: { remaining: number; batch: number }[] = [];
  let head = 0, paceHead = 0, tail: 表示行 | undefined;
  let ready = false, finalizeOnEmpty = false, stopped = false;
  let timer: number | undefined;
  const interval = 速度設定(0, options.isStream).interval;
  const 表示更新 = () => options.表示更新?.();
  const 停止 = () => {
    stopped = true; pending.length = 0; pacing.length = 0; active.length = 0; anchorRows.clear(); tail = undefined;
    win.clearTimeout(timer); 点滅停止();
    for (const cursor of cursors) cursor.remove();
    cursors.clear(); waitingCursor.remove();
  };
  const schedule = (delay: number, fn: () => void) => {
    timer = win.setTimeout(() => { timer = undefined; fn(); }, delay);
  };
  const アンカーを置く = (row: 表示行, animate: boolean) => {
    const anchor = row.anchor = doc.createElement('span'); anchor.className = 'terminal-effect-line';
    anchor.setAttribute('data-anchor-number', String(row.number));
    row.text = doc.createTextNode(''); anchor.append(row.text);
    if (animate) {
      row.cursor = カーソル作成();
      anchor.append(row.cursor); cursors.add(row.cursor);
    }
    if (row.closed) anchor.append(doc.createTextNode('\n'));
    textSpan.append(anchor);
  };
  const 次の予約行 = () => {
    const row = pending[head]!; pending[head++] = undefined;
    if (head === pending.length) { pending.length = 0; head = 0; }
    else if (head >= 1024 && head * 2 >= pending.length) { pending.splice(0, head); head = 0; }
    return row;
  };
  const カーソルを外す = (row: 表示行) => {
    if (!row.cursor) return;
    row.cursor.remove(); cursors.delete(row.cursor); row.cursor = undefined;
  };
  const 次の表示行 = () => {
    if (head < pending.length && (preferPending || activeHead === active.length)) {
      const row = 次の予約行();
      アンカーを置く(row, true);
      preferPending = false;
      return row;
    }
    if (activeHead === active.length) return;
    const row = active[activeHead]!; active[activeHead++] = undefined;
    if (activeHead === active.length) { active.length = 0; activeHead = 0; }
    else if (activeHead >= 1024 && activeHead * 2 >= active.length) { active.splice(0, activeHead); activeHead = 0; }
    preferPending = true;
    return row;
  };
  const 表示境界 = (row: 表示行, index: number) =>
    index < row.content.length && /[\uD800-\uDBFF]/.test(row.content[index - 1]) && /[\uDC00-\uDFFF]/.test(row.content[index])
      ? index - 1 : index;
  const ペースを整理 = () => {
    if (paceHead === pacing.length) { pacing.length = 0; paceHead = 0; }
    else if (paceHead >= 1024 && paceHead * 2 >= pacing.length) { pacing.splice(0, paceHead); paceHead = 0; }
  };
  const 古い行を全文表示 = () => {
    const cutoff = 最新アンカー番号 - 演出対象行数;
    if (cutoff <= 全文表示済み境界) return false;
    全文表示済み境界 = cutoff;
    let changed = false, advanced = 0;
    const retired: string[] = [];
    // Map の順序は採番順。既に文字送りを終えた行も対象とする。
    for (const [number, row] of anchorRows) {
      if (number > cutoff) break;
      advanced += row.content.length - row.shown + Number(row.closed && !row.breakCounted);
      retired.push(row.content + (row.closed ? '\n' : ''));
      カーソルを外す(row);
      row.anchor?.remove();
      anchorRows.delete(number);
      changed = true;
    }
    if (retired.length) {
      const value = retired.join('');
      // 1行ごとに要素・テキストノードを増やさず、後続の再描画とレイアウトを分離する。
      Object.assign(settled.style, { display: 'block', contain: 'layout' });
      if (settledChunk && settledChunk.length + value.length <= 16384) settledChunk.appendData(value);
      else { settledChunk = doc.createTextNode(value); settled.append(settledChunk); }
    }
    let write = 0;
    for (let i = activeHead; i < active.length; ++i) {
      const row = active[i]!;
      if (row.number > cutoff) active[write++] = row;
    }
    active.length = write; activeHead = 0;
    while (head < pending.length && pending[head]!.number <= cutoff) 次の予約行();
    // 一括表示した文字数分を受信順のペース枠から前倒しし、直近行に古い待ち時間を残さない。
    while (advanced > 0 && paceHead < pacing.length) {
      const pace = pacing[paceHead];
      if (advanced >= pace.remaining) { advanced -= pace.remaining; paceHead++; }
      else {
        pace.remaining -= advanced;
        pace.batch = 速度設定(pace.remaining, options.isStream).batch;
        advanced = 0;
      }
    }
    ペースを整理();
    return changed;
  };
  const tick = () => {
    if (stopped) return;
    // AIコード.vue と同じ受信チャンク単位の速度。行数を掛けず、同じ周期の枠を表示中の行で分ける。
    let moved = 古い行を全文表示();
    const pace = pacing[paceHead];
    if (pace) {
      let budget = Math.min(pace.batch, pace.remaining);
      const changed = new Set<表示行>();
      // 直近の行を受信順に始め、残る行に文字送りの枠を配る。
      while (budget > 0) {
        const row = 次の表示行();
        if (!row) {
          // 既に本文を描画し終えていれば、残ったペース枠で空回りしない。
          pacing.length = 0; paceHead = 0;
          break;
        }
        changed.add(row);
        const allowanceForRow = activeHead < active.length || head < pending.length ? 1 : budget;
        // アンカーに表示済みの改行も、Web版と同じく1文字として最初に枠から引く。
        const newline = Number(row.closed && !row.breakCounted);
        if (newline) row.breakCounted = true;
        const units = Math.min(allowanceForRow - newline, row.content.length - row.shown);
        row.shown += units; budget -= units + newline;
        pace.remaining -= units + newline;
        if (row.shown < row.content.length) active.push(row);
        else if (row.closed) カーソルを外す(row);
      }
      for (const row of changed) {
        const to = 表示境界(row, Math.min(row.shown, row.content.length));
        if (to > row.drawn) {
          row.text!.appendData(row.content.slice(row.drawn, to)); row.drawn = to;
        }
      }
      if (pacing.length && pace.remaining === 0) paceHead++;
      ペースを整理();
      moved ||= changed.size > 0;
    }
    if (moved) {
      waitingCursor.style.display = cursors.size ? 'none' : 'inline-block';
      表示更新(); // 並行した行をまとめて1回だけスクロールする。
    }
    if (stopped || timer !== undefined) return;
    if (pacing.length) schedule(interval, tick);
    else if (finalizeOnEmpty) { 停止(); 表示更新(); options.完了?.(); }
    else {
      // 次のパケットや終了通知が来なくても、空の受信キューでタイマーを回さない。
      点滅停止();
      waitingCursor.style.backgroundColor = options.カーソル色;
      for (const cursor of cursors) cursor.style.backgroundColor = options.カーソル色;
    }
  };
  schedule(options.isStream ? 30 : 500, () => { ready = true; tick(); });
  表示更新();
  return {
    追加: (文字列, finalize = false) => {
      if (stopped) return;
      if (文字列) {
        点滅開始();
        pacing.push({ remaining: 文字列.length, batch: 速度設定(文字列.length, options.isStream).batch });
        // 1行の細切れトークンだけで何百周期も待たない。通常チャンクの速度は維持する。
        if (options.isStream && anchorRows.size <= 1 && !文字列.includes('\n') && pacing.length - paceHead > 64) {
          const remaining = pacing.slice(paceHead).reduce((count, pace) => count + pace.remaining, 0);
          pacing.splice(0, pacing.length, { remaining, batch: 速度設定(remaining, true).batch });
          paceHead = 0;
        }
      }
      const lines = 文字列.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const part = lines[i], closed = i + 1 < lines.length;
        if (!part && !closed) continue;
        if (!tail) {
          tail = { number: ++最新アンカー番号, content: '', shown: 0, drawn: 0, closed: false };
          pending.push(tail); anchorRows.set(tail.number, tail);
        }
        if (tail.anchor) {
          if (tail.shown === tail.content.length) active.push(tail);
          if (closed) tail.anchor.append(doc.createTextNode('\n'));
        }
        tail.content += part;
        tail.closed = closed;
        if (closed) tail = undefined;
      }
      if (finalize) finalizeOnEmpty = true;
      if (ready && timer === undefined && (pacing.length || finalizeOnEmpty)) schedule(interval, tick);
    },
    停止,
  };
};

/** Vue の DOM 準備前に届く本文・終了も、発言単位で受け付ける。 */
export function メッセージ演出管理(options: {
  描画後: (fn: () => void) => void;
  表示先: (id: string) => HTMLElement | null | undefined;
  表示更新: () => void;
}) {
  type 発言 = { effect?: ターミナル演出; pending: string[]; ended: boolean };
  const entries = new Map<string, 発言>();
  let frame: number | undefined, frameWindow: Window | undefined;
  const scroll = (win: Window) => {
    if (frame !== undefined) return;
    frameWindow = win;
    frame = win.requestAnimationFrame(() => { frame = undefined; frameWindow = undefined; options.表示更新(); });
  };
  return {
    準備(id: string, カーソル色: string, isStream: boolean) {
      entries.get(id)?.effect?.停止();
      const entry: 発言 = { pending: [], ended: false };
      entries.set(id, entry);
      options.描画後(() => {
        if (entries.get(id) !== entry) return;
        const area = options.表示先(id), win = area?.ownerDocument.defaultView;
        if (!area || !win) { entries.delete(id); return; }
        entry.effect = 演出初期化(area, {
          カーソル色, isStream, 表示更新: () => scroll(win),
          完了: () => { if (entries.get(id) === entry) entries.delete(id); },
        });
        for (const chunk of entry.pending) entry.effect.追加(chunk);
        entry.pending.length = 0;
        if (entry.ended) entry.effect.追加('', true);
      });
    },
    追加(id: string, text: string, finalize: boolean) {
      const entry = entries.get(id);
      if (!entry || entry.ended) return;
      entry.ended = finalize;
      if (entry.effect) entry.effect.追加(text, finalize);
      else if (text) entry.pending.push(text);
    },
    停止() {
      for (const entry of entries.values()) entry.effect?.停止();
      entries.clear();
      if (frame !== undefined) frameWindow?.cancelAnimationFrame(frame);
      frame = undefined; frameWindow = undefined;
    },
  };
}

/** 場所を確保していた発言を、白い光とぼかしから浮かび上がらせる。 */
export const 到着表示 = (target?: HTMLElement) => {
  if (!target) return;
  target.classList.remove('arrival-waiting');
  target.classList.remove('arrival-pending');
  target.classList.add('arrival-reveal');
  target.addEventListener('animationend', () => target.classList.remove('arrival-reveal'), { once: true });
};
/** 演出を省いてすぐに表示する（次の発言の到着や切断など）。 */
export const 即時表示 = (target?: HTMLElement) => {
  target?.classList.remove('arrival-waiting');
  target?.classList.remove('arrival-pending');
};

/** 枠を起点から到着先（場所を確保した発言の表示枠）へ飛ばす。飛び終えたら枠を外して 完了 を呼ぶ。 */
export const 枠飛行 = (frame: HTMLElement, 起点: DOMRect, 到着先: () => HTMLElement | null | undefined, 完了: () => void) => {
  const doc = frame.ownerDocument, win = doc.defaultView!;
  let 終了済み = false;
  let firstFrame = 0, secondFrame = 0;
  let flight: Animation | undefined;
  const 取消 = () => { 終了済み = true; win.clearTimeout(安全期限); win.cancelAnimationFrame(firstFrame); win.cancelAnimationFrame(secondFrame); flight?.cancel(); frame.remove(); };
  const 終了 = () => { if (終了済み) return; 終了済み = true; win.clearTimeout(安全期限); frame.remove(); 完了(); };
  // 画面が裏にあると描画更新が止まるため、演出せずに表示する。止まっても発言を透明のまま残さない。
  const 安全期限 = win.setTimeout(終了, 1500);
  if (doc.hidden) { 終了(); return 取消; }
  firstFrame = win.requestAnimationFrame(() => { secondFrame = win.requestAnimationFrame(() => {
    if (終了済み) return;
    const target = 到着先(), goal = frame.ownerDocument === doc && target?.ownerDocument === doc ? target.getBoundingClientRect?.() : undefined;
    if (!goal || !goal.width || !goal.height || !起点.width) { 終了(); return; }
    // パネル内通知は飛行中も同じ領域内に置き、AIDEの別領域へはみ出さない。
    const local = frame.classList.contains('answer-popup-local') ? frame.parentElement : null;
    const bounds = local?.getBoundingClientRect();
    const box = (rect: DOMRect) => ({ left: `${rect.left - (bounds?.left ?? 0) + (local?.scrollLeft ?? 0) - (local?.clientLeft ?? 0)}px`, top: `${rect.top - (bounds?.top ?? 0) + (local?.scrollTop ?? 0) - (local?.clientTop ?? 0)}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    // 中央寄せなどの配置を外し、現在の位置・大きさから飛ばす。
    Object.assign(frame.style, { position: local ? 'absolute' : 'fixed', inset: 'auto', margin: '0', transform: 'none', maxHeight: 'none', ...box(起点) });
    if (!frame.isConnected) doc.body.append(frame);
    flight = frame.animate([
      { ...box(起点), opacity: 1 },
      { ...box(goal), opacity: 1, offset: .8 },
      { ...box(goal), opacity: 0 },
    ], { duration: 560, easing: 'cubic-bezier(.6, 0, .2, 1)', fill: 'forwards' });
    (frame.firstElementChild as HTMLElement | null)?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    flight.finished.then(終了, () => {});
  }); });
  return 取消;
};

/** 送信した入力欄を模した、飛ばすための枠。 */
export const 入力枠作成 = (本文: string, doc: Document = document) => {
  const frame = doc.createElement('div'); frame.className = 'input-flight'; frame.setAttribute('aria-hidden', 'true');
  const text = doc.createElement('span'); text.textContent = 本文; frame.append(text);
  return frame;
};

/** 受信元の画面またはCode領域へ通知する。移動した別窓から元AIDEのbodyへ戻さない。 */
export const 受信通知作成 = (種別 = '', host: HTMLElement = document.body) => {
  const doc = host.ownerDocument;
  const popup = doc.createElement('div'); popup.className = `answer-popup${host !== doc.body ? ' answer-popup-local' : ''}${種別 ? ` ${種別}` : ''}`; popup.setAttribute('aria-hidden', 'true');
  const body = doc.createElement('div'); body.className = 'answer-popup-text';
  popup.append(body); host.append(popup);
  return { popup, body };
};
