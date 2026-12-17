// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
// -*- coding: utf-8 -*-

const AUTO_INTERVAL_MS = 24000;
const COUNTRY_HOLD_MS = 3500;
const PHOTO_DELAY_MS = 5000;
const FRAME_TIMEOUT_MS = 5500;
const places = window.sceneryPlaces || [];
const byId = (id) => document.getElementById(id);

function wait(ms, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false);
    let timer;
    const finish = (elapsed) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      resolve(elapsed);
    };
    const cancel = () => finish(false);
    timer = setTimeout(() => finish(true), ms);
    signal.addEventListener('abort', cancel, { once: true });
  });
}

function loadFrame(frame, url, signal) {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve(false);
    let timer;
    const finish = (loaded) => {
      clearTimeout(timer);
      frame.removeEventListener('load', onLoad);
      signal.removeEventListener('abort', cancel);
      resolve(loaded);
    };
    const onLoad = () => finish(true);
    const cancel = () => finish(false);
    frame.addEventListener('load', onLoad, { once: true });
    signal.addEventListener('abort', cancel, { once: true });
    timer = setTimeout(cancel, FRAME_TIMEOUT_MS);
    frame.src = url;
  });
}

function preloadPhoto(url, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const image = new Image();
    const finish = (ok) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      image.onload = image.onerror = null;
      if (ok) resolve();
      else {
        image.removeAttribute('src');
        reject(new Error('photo unavailable'));
      }
    };
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, 6000);
    signal.addEventListener('abort', cancel, { once: true });
    image.onload = () => finish(true);
    image.onerror = cancel;
    image.src = url;
  });
}

class WorldScenery {
  constructor() {
    this.shell = document.querySelector('.app-shell');
    this.frames = [byId('map-a'), byId('map-b')];
    this.photoLayer = byId('photo-layer');
    this.photoCredit = byId('photo-credit');
    this.mapLink = byId('map-link');
    this.status = byId('scene-status');
    this.historyEl = byId('history-list');
    this.prev = byId('prev-btn');
    this.next = byId('next-btn');
    this.mapBtn = byId('map-btn');
    this.autoBtn = byId('auto-btn');
    this.fullscreenBtn = byId('fullscreen-btn');
    this.progress = byId('auto-progress');
    this.history = [];
    this.queue = [];
    this.photoCache = new Map();
    this.trip = null;
    this.preferMap = false;
    this.autoEnabled = true;
    this.autoTimer = null;
    this.progressTimer = null;
    this.pageActive = true;

    this.bindEvents();
    if (!places.length) {
      this.status.textContent = '訪問先の一覧を読み込めませんでした';
      [this.next, this.mapBtn, this.autoBtn].forEach((button) => { button.disabled = true; });
      return;
    }
    this.goNext();
  }

  bindEvents() {
    this.next.addEventListener('click', () => this.goNext());
    this.prev.addEventListener('click', () => this.goPrevious());
    this.mapBtn.addEventListener('click', () => {
      this.preferMap = !this.preferMap;
      this.renderView();
    });
    this.autoBtn.addEventListener('click', () => {
      this.autoEnabled = !this.autoEnabled;
      this.scheduleAuto();
    });
    this.fullscreenBtn.disabled = !document.fullscreenEnabled;
    this.fullscreenBtn.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        this.fullscreenBtn.textContent = '全画面にできません';
      }
    });
    document.addEventListener('fullscreenchange', () => {
      this.fullscreenBtn.textContent = document.fullscreenElement ? '全画面解除' : '全画面';
    });
    document.addEventListener('visibilitychange', () => this.scheduleAuto());
    window.addEventListener('pagehide', () => {
      this.pageActive = false;
      this.clearAuto();
      this.trip?.controller.abort();
    });
    window.addEventListener('pageshow', () => {
      this.pageActive = true;
      if (this.trip?.controller.signal.aborted) this.showPlace(this.history.at(-1));
      else this.scheduleAuto();
    });
    window.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
          event.target.closest?.('button, a, input, summary, [contenteditable]')) return;
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        this.goNext();
      } else if (event.key === 'ArrowLeft' && !this.prev.disabled) {
        event.preventDefault();
        this.goPrevious();
      }
    });
  }

  goNext() {
    if (!places.length) return;
    const current = this.history.at(-1);
    if (!this.queue.length) {
      this.queue = places.map((_, index) => index).filter((index) => index !== current);
      for (let i = this.queue.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
      }
    }
    const next = this.queue.pop() ?? current ?? 0;
    if (next === current) {
      this.scheduleAuto();
      return;
    }
    this.history.push(next);
    if (this.history.length > 12) this.history.shift();
    this.showPlace(next);
  }

  goPrevious() {
    if (this.history.length < 2) return;
    this.history.pop();
    this.showPlace(this.history.at(-1));
  }

  showPlace(index) {
    const place = places[index];
    if (!place) return;
    this.trip?.controller.abort();
    const trip = { place, controller: new AbortController(), photo: null, photoFailed: false, ready: false, mapLoaded: false };
    this.trip = trip;
    const coords = `${place.lat},${place.lng}`;
    this.mapLink.href = `https://maps.google.com/maps?q=${coords}`;
    byId('place-title').textContent = place.title;
    byId('place-location').textContent = place.country;
    byId('place-note').textContent = place.note;
    byId('place-category').textContent = place.category;
    byId('place-coords').textContent = `${place.lat.toFixed(4)}, ${place.lng.toFixed(4)}`;
    this.photoLayer.style.backgroundImage = '';
    this.frames.forEach((frame) => frame.classList.remove('is-active'));
    this.renderHistory();
    this.renderView();
    this.loadPhoto(trip);
    this.flyOver(trip, coords);
    this.scheduleAuto();
  }

  async flyOver(trip, coords) {
    const { place, controller: { signal } } = trip;
    const [wide, local] = this.frames;
    const url = (zoom) => `https://maps.google.com/maps?q=${coords}&z=${zoom}&t=h&output=embed`;
    const arrived = await loadFrame(wide, url(Math.min(5, Math.max(2, place.zoom - 4))), signal);
    if (signal.aborted) return;
    if (arrived) {
      wide.classList.add('is-active');
      trip.mapLoaded = true;
      this.renderView();
      if (!await wait(COUNTRY_HOLD_MS, signal)) return;
    }
    const localLoaded = await loadFrame(local, url(place.zoom), signal);
    if (signal.aborted) return;
    if (localLoaded) {
      local.classList.add('is-active');
      wide.classList.remove('is-active');
      trip.mapLoaded = true;
      this.renderView();
      if (!await wait(PHOTO_DELAY_MS, signal)) return;
    }
    trip.ready = true;
    this.renderView();
  }

  async loadPhoto(trip) {
    const { place, controller } = trip;
    const { signal } = controller;
    let photo = this.photoCache.get(place.wikiTitle);
    try {
      if (!photo) {
        const key = encodeURIComponent(place.wikiTitle);
        const summary = `https://en.wikipedia.org/api/rest_v1/page/summary/${key}`;
        // Limit stalled metadata requests so unavailable photos do not leave the UI loading.
        const response = await fetch(summary, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
          headers: { accept: 'application/json' } });
        if (!response.ok) throw new Error('photo metadata unavailable');
        const data = await response.json();
        const sources = [...new Set([data?.originalimage?.source, data?.thumbnail?.source].filter(Boolean))];
        for (const candidate of sources) {
          if (signal.aborted) return;
          try {
            const source = new URL(candidate);
            if (!['https://upload.wikimedia.org', 'https://thumb.wikimedia.org'].includes(source.origin)
                || !source.pathname.startsWith('/wikipedia/')) continue;
            const parts = source.pathname.split('/');
            const commons = parts[2] === 'commons';
            const leaf = parts[3] === 'thumb' ? parts[6] : parts[5];
            const credit = commons && leaf
              ? `https://commons.wikimedia.org/wiki/File:${leaf}`
              : `https://en.wikipedia.org/wiki/${key}`;
            await preloadPhoto(source.href, signal);
            photo = { url: source.href, credit, commons };
            break;
          } catch {
            // If the full-size image is unavailable, try its published thumbnail.
          }
        }
        if (!photo || signal.aborted) throw new Error('photo unavailable');
        this.photoCache.set(place.wikiTitle, photo);
      }
      trip.photo = photo;
    } catch {
      if (signal.aborted) return;
      trip.photoFailed = true;
    }
    this.renderView();
  }

  renderView() {
    const trip = this.trip;
    if (!trip) return;
    const showPhoto = Boolean(trip.ready && trip.photo && !this.preferMap);
    const photoVisible = this.photoLayer.classList.contains('visible');
    if (showPhoto !== photoVisible) {
      this.photoLayer.classList.toggle('visible', showPhoto);
      if (showPhoto) this.photoLayer.style.backgroundImage = `url(${JSON.stringify(trip.photo.url)})`;
    }
    this.shell.classList.toggle('photo-active', showPhoto);
    this.frames.forEach((frame) => {
      const interactive = !showPhoto && frame.classList.contains('is-active');
      frame.tabIndex = interactive ? 0 : -1;
      frame.setAttribute('aria-hidden', String(!interactive));
    });
    this.photoCredit.hidden = !showPhoto;
    if (showPhoto) {
      this.photoCredit.href = trip.photo.credit;
      this.photoCredit.textContent = trip.photo.commons ? '写真の出典 · Wikimedia Commons ↗' : '写真の出典 · Wikipedia ↗';
    }
    this.mapLink.hidden = showPhoto;
    this.mapBtn.setAttribute('aria-pressed', String(this.preferMap));
    this.mapBtn.textContent = this.preferMap ? '写真へ戻る' : '地図表示';
    this.status.textContent = showPhoto ? '絶景写真'
      : trip.photoFailed && !this.preferMap ? '写真を読み込めませんでした'
      : !trip.ready ? '目的地へ移動中'
      : this.preferMap ? (trip.mapLoaded ? '地図表示' : '地図を読み込めませんでした')
      : '写真を読み込み中';
  }

  renderHistory() {
    this.prev.disabled = this.history.length < 2;
    this.historyEl.replaceChildren();
    this.history.slice(-5).reverse().forEach((index, rank) => {
      const li = document.createElement('li');
      const place = places[index];
      li.textContent = `${place.title} / ${place.country}`;
      if (!rank) li.setAttribute('aria-current', 'location');
      this.historyEl.append(li);
    });
  }

  clearAuto() {
    clearTimeout(this.autoTimer);
    clearInterval(this.progressTimer);
    this.autoTimer = this.progressTimer = null;
    this.progress.style.width = '0%';
  }

  scheduleAuto() {
    this.clearAuto();
    this.autoBtn.classList.toggle('active', this.autoEnabled);
    this.autoBtn.textContent = this.autoEnabled ? '自動巡回 ON' : '自動巡回 OFF';
    this.autoBtn.setAttribute('aria-pressed', String(this.autoEnabled));
    if (!places.length || !this.autoEnabled || document.hidden || !this.pageActive) return;
    const start = performance.now();
    this.autoTimer = setTimeout(() => this.goNext(), AUTO_INTERVAL_MS);
    this.progressTimer = setInterval(() => {
      this.progress.style.width = `${Math.min(100, (performance.now() - start) / AUTO_INTERVAL_MS * 100)}%`;
    }, 100);
  }
}

new WorldScenery();
