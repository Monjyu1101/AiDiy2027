// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
'use strict';

const FADE_MS = 4000;
const START_TIMEOUT_MS = 10000;
const TICK_MS = 50;
const $ = (id) => document.getElementById(id);
const otherSide = (side) => side === 'A' ? 'B' : 'A';
const clock = (ms) => {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
const videos = typeof VIDEOS === 'undefined' ? [] : VIDEOS;
const playlist = [...videos];
for (let i = playlist.length - 1; i > 0; i -= 1) {
  const j = Math.floor(Math.random() * (i + 1));
  [playlist[i], playlist[j]] = [playlist[j], playlist[i]];
}

const decks = Object.fromEntries(['A', 'B'].map((side) => [
  side, { side, root: $(`player-${side.toLowerCase()}-wrap`), player: null,
    ready: false, video: null, appliedVolume: null },
]));
const state = {
  active: null, pending: null, fade: null, elapsed: 0, startedAt: null, duration: 60000,
  masterVolume: 50, blocked: false, buffering: false, resumingUntil: 0, autoHeld: false,
  warning: '', entered: false, visible: true, ticker: null,
};
const playlistRows = [];
let bootTimer;
let handoffAnnounced = false;

const ready = () => decks.A.ready && decks.B.ready;
const elapsed = (now = performance.now()) => state.elapsed + (state.startedAt === null ? 0 : now - state.startedAt);
const isPlaying = () => state.startedAt !== null;

function setPlaying(playing) {
  if (playing && !isPlaying()) state.startedAt = performance.now();
  else if (!playing && isPlaying()) {
    state.elapsed = elapsed();
    state.startedAt = null;
  }
}

function nextVideo(exclude = []) {
  const pool = playlist.filter((video) => !exclude.includes(video.id));
  return pool[Math.floor(Math.random() * pool.length)] || null;
}

function setVolume(deck, ratio) {
  const volume = Math.round(state.masterVolume * ratio);
  if (!deck.ready || deck.appliedVolume === volume) return;
  deck.appliedVolume = volume;
  deck.player.setVolume(volume);
}

function showMix(deck, ratio) {
  setVolume(deck, ratio);
  const id = deck.side.toLowerCase();
  const percent = Math.round(ratio * 100) + '%';
  $(`mix-${id}`).textContent = percent;
  $(`meter-${id}`).style.width = percent;
}

function applyMix(fraction = 0) {
  const incoming = state.fade?.to;
  for (const deck of Object.values(decks)) {
    showMix(deck, incoming === deck ? fraction : deck === state.active ? 1 - fraction : 0);
  }
}

function markDecks() {
  for (const deck of Object.values(decks)) {
    const id = deck.side.toLowerCase();
    const incoming = state.pending?.deck === deck || state.fade?.to === deck;
    deck.root.dataset.state = deck === state.active ? 'active' : incoming ? 'incoming' : 'standby';
    $(`label-${id}`).textContent = deck === state.active
      ? state.fade ? 'フェードアウト' : isPlaying() ? '再生中' : state.buffering ? '読込中' : '一時停止'
      : state.fade?.to === deck ? 'フェードイン' : incoming ? '準備中' : '待機';
  }
}

function render() {
  const active = state.active?.video;
  const incoming = state.pending?.video || state.fade?.to.video;
  const indicator = $('player-indicator');
  indicator.textContent = state.active ? `DECK ${state.active.side}` : '—';
  indicator.dataset.side = state.active?.side || '';
  $('current-title').textContent = active?.name || incoming?.name || '再生する曲を選ぶ';
  $('status-text').textContent = state.warning || (
    !ready() ? 'YouTubeを読み込み中'
      : state.fade ? `DECK ${state.fade.from.side} → ${state.fade.to.side} に切替中`
      : state.blocked ? '「再生」を押して開始してください'
      : incoming ? '次の動画を準備中'
      : state.buffering ? '読み込み中'
      : isPlaying() ? '自動交互再生中'
      : active ? '一時停止中' : '再生できます'
  );
  const canPause = (isPlaying() || state.buffering || Boolean(state.fade)) && !state.blocked;
  $('play-btn').disabled = !ready() || !videos.length;
  $('play-btn').textContent = canPause ? 'Ⅱ 一時停止' : '▶ 再生';
  $('next-btn').disabled = !ready() || !videos.length || Boolean(state.fade);
  for (const row of playlistRows) {
    const current = row.video.id === active?.id;
    const queued = row.video.id === incoming?.id && !current;
    row.li.classList.toggle('active', current);
    row.li.classList.toggle('next', queued);
    row.label.textContent = current ? '現在' : queued ? '次' : '';
    if (current) row.button.setAttribute('aria-current', 'true');
    else row.button.removeAttribute('aria-current');
    row.button.disabled = !ready() || Boolean(state.fade);
  }
  markDecks();
  renderProgress();
}

function renderProgress(now) {
  const shown = Math.min(state.duration, elapsed(now));
  const progress = $('play-progress');
  if (progress.max !== state.duration / 1000) progress.max = state.duration / 1000;
  if (progress.value !== shown / 1000) progress.value = shown / 1000;
  const labels = [['time-elapsed', clock(shown)], ['time-total', clock(state.duration)],
    ['time-remaining', '残 ' + clock(state.duration - shown)]];
  for (const [id, value] of labels) {
    const el = $(id);
    if (el.textContent !== value) el.textContent = value;
  }
}

function stopDeck(deck) {
  if (!deck?.video) return;
  deck.video = null; // Ignore a late STOPPED/ENDED callback from this load.
  setVolume(deck, 0);
  deck.player.stopVideo();
}

function cancelIncoming() {
  const deck = state.pending?.deck || state.fade?.to;
  state.pending = state.fade = null;
  state.blocked = false;
  if (deck !== state.active) stopDeck(deck);
  applyMix();
}

function select(video, tried = []) {
  if (!video || !ready() || state.fade || !state.visible) return;
  cancelIncoming();
  state.warning = '';
  state.autoHeld = false;
  const deck = state.active ? decks[otherSide(state.active.side)] : decks.A;
  const offset = Math.floor(Math.random() * Math.max(0, video.dur - state.duration / 1000));
  state.pending = { deck, video, tried: [...tried, video.id], deadline: performance.now() + START_TIMEOUT_MS };
  deck.video = video;
  setVolume(deck, 0);
  // Start muted only for the initial automatic attempt. No simulated clicks.
  if (!state.entered && !state.active) deck.player.mute();
  deck.player.loadVideoById({ videoId: video.id, startSeconds: offset });
  render();
}

function activate(deck) {
  const old = state.active;
  state.pending = state.fade = null;
  state.active = deck;
  state.elapsed = 0;
  state.startedAt = null;
  state.blocked = state.buffering = state.autoHeld = false;
  state.resumingUntil = 0;
  state.warning = '';
  if (old !== deck) stopDeck(old);
  deck.player.unMute();
  setPlaying(true);
  applyMix();
  render();
  const li = playlistRows.find((row) => row.video.id === deck.video?.id)?.li;
  if (li) {
    const container = $('playlist-list');
    // Scroll only the queue; never jump the mobile page away from controls.
    const top = li.offsetTop - container.offsetTop;
    container.scrollTop = Math.max(0, top - container.clientHeight / 2);
  }
}

function failIncoming(job) {
  if (state.pending !== job) return;
  const tried = job.tried;
  cancelIncoming();
  const replacement = tried.length < 3 && nextVideo([...tried, state.active?.video?.id]);
  if (replacement) {
    select(replacement, tried);
    return;
  }
  state.autoHeld = true;
  state.warning = '動画を開始できませんでした。別の曲を選べます。';
  render();
}

function handleState(deck, code) {
  if (!deck.video || !state.visible) return;
  // Ignore completions from a previous track after a quick second selection.
  const actualId = deck.player.getVideoData?.()?.video_id;
  if (actualId && actualId !== deck.video.id) return;
  if (state.pending?.deck === deck) {
    if (code !== YT.PlayerState.PLAYING) return;
    const previous = state.active;
    state.pending = null;
    state.blocked = false;
    if (!previous || !isPlaying()) activate(deck);
    else {
      deck.player.unMute();
      state.fade = { from: previous, to: deck, start: performance.now() };
      applyMix();
      render();
    }
    return;
  }
  if (state.fade?.to === deck) {
    if (code === YT.PlayerState.PAUSED || code === YT.PlayerState.ENDED || code === YT.PlayerState.BUFFERING) {
      cancelIncoming();
      state.autoHeld = true;
      state.warning = '切替先を再生できませんでした。';
      render();
    }
    return;
  }
  if (state.active !== deck) return;
  if (code === YT.PlayerState.PLAYING) {
    state.buffering = state.blocked = false;
    state.resumingUntil = 0;
    if (!state.autoHeld) state.warning = '';
    setPlaying(true);
  } else if (code === YT.PlayerState.PAUSED) {
    setPlaying(false);
    state.buffering = false;
    state.resumingUntil = 0;
    cancelIncoming();
  } else if (code === YT.PlayerState.BUFFERING) {
    setPlaying(false);
    state.buffering = true;
  } else if (code === YT.PlayerState.ENDED) {
    setPlaying(false);
    state.buffering = false;
    if (!state.pending && !state.fade) select(nextVideo([deck.video.id]));
  }
  render();
}

function blocked(deck) {
  if (state.pending?.deck !== deck && !(state.active === deck && !state.fade)) return;
  if (state.pending?.deck === deck) state.pending.deadline = 0;
  else setPlaying(false);
  state.blocked = true;
  state.buffering = false;
  state.resumingUntil = 0;
  state.warning = '';
  render();
}

function playOrPause() {
  if (!ready() || !videos.length) return;
  state.entered = true;
  if ((isPlaying() || state.buffering || state.fade) && !state.blocked) {
    cancelIncoming();
    setPlaying(false);
    state.buffering = false;
    state.active?.player.pauseVideo();
  } else if (state.pending) {
    const job = state.pending;
    state.blocked = false;
    job.deadline = performance.now() + START_TIMEOUT_MS;
    job.deck.player.unMute();
    job.deck.player.playVideo();
  } else if (state.active && state.active.player.getPlayerState() !== YT.PlayerState.ENDED) {
    state.blocked = false;
    state.warning = '';
    state.resumingUntil = performance.now() + START_TIMEOUT_MS;
    state.active.player.unMute();
    state.active.player.playVideo();
  } else select(nextVideo([state.active?.video?.id]) || playlist[0]);
  render();
}

function tick() {
  const now = performance.now();
  if (state.fade) {
    const fraction = Math.min(1, (now - state.fade.start) / FADE_MS);
    if (fraction >= 1) activate(state.fade.to);
    else applyMix(fraction);
  } else if (state.pending?.deadline && now >= state.pending.deadline) failIncoming(state.pending);
  else if (!state.pending && isPlaying() && !state.autoHeld && elapsed(now) >= state.duration) {
    select(nextVideo([state.active?.video?.id]));
  }
  if (state.resumingUntil && now >= state.resumingUntil) {
    state.resumingUntil = 0;
    state.buffering = false;
    state.warning = '再生を再開できませんでした。';
    render();
  }
  renderProgress(now);
}

playlist.forEach((video, i) => {
  const li = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.disabled = true;
  const num = document.createElement('span');
  num.className = 'pl-num'; num.textContent = String(i + 1).padStart(2, '0');
  num.setAttribute('aria-hidden', 'true');
  const name = document.createElement('span');
  name.className = 'pl-name'; name.textContent = video.name;
  const label = document.createElement('span');
  label.className = 'pl-state';
  button.append(num, name, label);
  li.append(button);
  $('playlist-list').append(li);
  playlistRows.push({ li, button, label, video });
  button.addEventListener('click', () => {
    state.entered = true;
    if (state.active?.video.id !== video.id) select(video);
    else if (!isPlaying()) playOrPause();
  });
});
$('playlist-count').textContent = `${playlist.length} 曲`;
$('play-btn').addEventListener('click', playOrPause);
$('next-btn').addEventListener('click', () => {
  state.entered = true;
  select(nextVideo([state.active?.video?.id, state.pending?.video.id]));
});
$('reload-btn').addEventListener('click', () => window.location.reload());
$('max-volume-select').addEventListener('change', (event) => {
  state.masterVolume = Number(event.target.value);
  applyMix(state.fade ? Math.min(1, (performance.now() - state.fade.start) / FADE_MS) : 0);
});
$('play-duration-select').addEventListener('change', (event) => {
  state.duration = Number(event.target.value) * 60000;
  renderProgress();
});

function bootFailure() {
  if (ready()) return;
  clearTimeout(bootTimer);
  state.warning = 'YouTubeを読み込めませんでした。接続を確認して再読み込みしてください。';
  $('reload-btn').hidden = false;
  render();
}

function startOnce() {
  if (!ready() || !state.visible || handoffAnnounced) return;
  handoffAnnounced = true;
  clearTimeout(bootTimer);
  state.warning = '';
  $('reload-btn').hidden = true;
  render();
  if (playlist.length) select(playlist[0]);
}

window.onYouTubeIframeAPIReady = () => {
  if (decks.A.player || decks.B.player) return;
  for (const deck of Object.values(decks)) {
    deck.player = new YT.Player(`player-${deck.side.toLowerCase()}`, {
      height: '100%', width: '100%',
      playerVars: { autoplay: 0, mute: 1, controls: 1, rel: 0, playsinline: 1,
        origin: window.location.origin },
      events: {
        onReady: (event) => {
          deck.player = event.target;
          deck.ready = true;
          event.target.getIframe().title = `YouTube Deck ${deck.side}`;
          setVolume(deck, 0);
          startOnce();
        },
        onStateChange: (event) => handleState(deck, event.data),
        onAutoplayBlocked: () => blocked(deck),
        onError: () => {
          if (state.pending?.deck === deck) failIncoming(state.pending);
          else if (state.fade?.to === deck) {
            cancelIncoming();
            state.autoHeld = true;
            state.warning = '切替先を再生できませんでした。';
            render();
          } else if (deck === state.active && !state.pending && !state.fade) {
            setPlaying(false);
            select(nextVideo([deck.video?.id]));
          }
        },
      },
    });
  }
};

function startTicker() {
  if (state.ticker === null) state.ticker = setInterval(tick, TICK_MS);
}
window.addEventListener('pagehide', () => {
  state.visible = false;
  clearInterval(state.ticker);
  state.ticker = null;
  state.resumingUntil = 0;
  cancelIncoming();
  setPlaying(false);
  state.active?.player.pauseVideo();
});
window.addEventListener('pageshow', () => {
  state.visible = true;
  startTicker();
  startOnce();
  render();
});

if (!playlist.length) state.warning = 'プレイリストを読み込めませんでした。';
render();
if (playlist.length) {
  const tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  tag.onerror = bootFailure;
  bootTimer = setTimeout(bootFailure, 15000);
  document.head.appendChild(tag);
  startTicker();
}
