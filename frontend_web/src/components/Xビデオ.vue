<!--
  -*- coding: utf-8 -*-

  -------------------------------------------------------------------------
  COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
  Licensed under "AiDiy 公開利用ライセンス v1.1".
  Commercial use requires prior written consent from all copyright holders.
  See LICENSE for full terms. Thank you for keeping the rules.
  https://github.com/monjyu1101/AiDiy2027
  -------------------------------------------------------------------------
-->

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const baseUrl = import.meta.env.BASE_URL || '/';
// AiDiy紹介・解説
const allUrl = `${baseUrl}Xビデオ/AiDiy紹介__all_ja/index.html`;
const 解説AllUrl = `${baseUrl}Xビデオ/AiDiy解説__all_ja/index.html`;

// 時事ニュース・解説
const ニュース_2026下期_anthropic_jaUrl = `${baseUrl}Xビデオ/ニュース_2026下期_anthropic_ja/index.html`;
const ニュース_2026下期_openai_jaUrl = `${baseUrl}Xビデオ/ニュース_2026下期_openai_ja/index.html`;
const ニュース_2026下期_google_jaUrl = `${baseUrl}Xビデオ/ニュース_2026下期_google_ja/index.html`;

// 小説
const 小説解説_AiDiy誕生_jaUrl = `${baseUrl}Xビデオ/小説解説_AiDiy誕生_ja/index.html`;
const 小説解説_本好きの下剋上_jaUrl = `${baseUrl}Xビデオ/小説解説_本好きの下剋上_ja/index.html`;

// 四コマ漫画
const 四コマ漫画_伝説のプログラマ_jaUrl = `${baseUrl}Xビデオ/四コマ漫画_伝説のプログラマ_ja/index.html`;

const 作品棚 = [
  { id: 'intro', label: 'AiDiy 紹介・解説', note: '', works: [
    { url: allUrl, title: 'AiDiy紹介（総合）', desc: '業務アプリとAIを7つのテーマで紹介', duration: 'ショート 52秒 / ロング 12分10秒', cover: 'AiDiy', color: 'overview' },
    { url: 解説AllUrl, title: 'AiDiy解説（売上伝票）', desc: '売上伝票の入力から税額の検算、PDFの発行と照合まで', duration: '12分45秒', cover: '伝票', color: 'business' },
  ] },
  { id: 'news', label: '時事ニュース・解説', note: '2026年下期・12月11日時点', works: [
    { url: ニュース_2026下期_anthropic_jaUrl, title: 'Anthropic 編', desc: '図書館の二重通知を例に、Claudeの選び方と検証を解説', duration: '13分02秒', cover: 'A', color: 'anthropic' },
    { url: ニュース_2026下期_openai_jaUrl, title: 'OpenAI 編', desc: 'GPT-6から6.3 Astraまで、返品を含む月例報告の作り方', duration: '13分26秒', cover: 'O', color: 'openai' },
    { url: ニュース_2026下期_google_jaUrl, title: 'Google 編', desc: '陶芸教室の予約を題材に、Geminiの開発支援と音声翻訳を解説', duration: '13分22秒', cover: 'G', color: 'google' },
  ] },
  { id: 'novel', label: '小説', note: '', works: [
    { url: 小説解説_AiDiy誕生_jaUrl, title: '小説解説『AiDiy誕生』', desc: '一枚のHTMLから、一枚の伝票へ。折り鶴と書庫を巡る、2026年12月までの物語', duration: '', cover: '誕生', color: 'origin' },
    { url: 小説解説_本好きの下剋上_jaUrl, title: '小説解説『本好きの下剋上』全5部', desc: '本を求める少女の転生から始まる全5部の物語をネタバレ込みで紹介', duration: '', cover: '書庫', color: 'book' },
  ] },
  { id: 'comic', label: '四コマ漫画', note: '', works: [
    { url: 四コマ漫画_伝説のプログラマ_jaUrl, title: '四コマ漫画『小話　伝説のプログラマ』', desc: '伝説のプログラマをめぐる小話を、日本語ナレーション付きの四コマ漫画で軽快に描く', duration: '', cover: '四コマ', color: 'comic' },
  ] },
];

const route = useRoute();
const router = useRouter();
const normalizeQueryValue = (value: string | string[] | null | undefined): string | null =>
  Array.isArray(value) ? value[0] ?? null : value ?? null;
const toHalfwidthUrl = (value: string): string => value.replace(/／/g, '/').replace(/？/g, '?').replace(/＆/g, '&').replace(/＝/g, '=');
const URLメニュー = computed(() => {
  const value = normalizeQueryValue(route.query.URLメニュー as string | string[] | undefined);
  return value ? String(value) : '';
});
const URL戻り先 = computed(() => {
  const value = normalizeQueryValue(route.query.URL戻り先 as string | string[] | undefined);
  return value ? String(value) : '';
});
const handleMenu = () => {
  if (!URLメニュー.value) return;
  router.push(toHalfwidthUrl(URLメニュー.value));
};

const handleReturn = () => {
  if (!URL戻り先.value) return;
  router.push(toHalfwidthUrl(URL戻り先.value));
};

function ジャンルへ移動(id: string) {
  const heading = document.getElementById('video-' + id);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start', behavior: 'instant' });
}
</script>

<template>
  <div class="menu-view video-library">
    <header class="page-title">
      <span class="title-text">【 Xビデオ 】</span>
      <div class="header-actions">
        <button v-if="URLメニュー" class="btn-menu" @click="handleMenu">メニュー</button>
        <button v-if="URL戻り先 && URL戻り先 !== URLメニュー" class="btn-return" @click="handleReturn">戻る</button>
      </div>
    </header>

    <main class="content video-content">
      <section class="library-intro" aria-labelledby="library-title">
        <div class="library-intro-copy">
          <p class="library-kicker">AIDIY SCREENING ROOM</p>
          <h1 id="library-title">Xビデオ作品棚</h1>
          <p>AiDiyの使い方からAIニュース、物語まで。気になる作品を選んで、映像とナレーションで楽しめます。</p>
          <a class="intro-play" :href="allUrl" target="_blank" rel="noopener noreferrer">▶ AiDiy紹介を開く<span aria-hidden="true">↗</span><span class="sr-only">（別タブ）</span></a>
        </div>
        <div class="library-count" aria-hidden="true"><strong>{{ 作品棚.reduce((count, shelf) => count + shelf.works.length, 0) }}</strong><span>作品</span></div>
      </section>

      <nav class="library-nav" aria-label="作品ジャンル">
        <a v-for="(shelf, i) in 作品棚" :key="shelf.id" :href="'#video-' + shelf.id" @click.prevent="ジャンルへ移動(shelf.id)">
          <span aria-hidden="true">0{{ i + 1 }}</span>{{ shelf.label }}
        </a>
      </nav>
      <p class="library-note">作品は別タブで開きます。音声再生には AiDiy Tools と音声合成サービスへの接続が必要です。表示時間は目安です。</p>

      <section v-for="shelf in 作品棚" :key="shelf.id" class="library-section" :aria-labelledby="'video-' + shelf.id">
        <h2 :id="'video-' + shelf.id" tabindex="-1">{{ shelf.label }}</h2>
        <p v-if="shelf.note" class="shelf-note">{{ shelf.note }}</p>
        <div class="library-cards">
          <a v-for="work in shelf.works" :key="work.url" class="work-card" :class="'cover-' + work.color"
            :href="work.url" target="_blank" rel="noopener noreferrer">
            <div class="work-cover" aria-hidden="true">
              <span class="work-symbol">{{ work.cover }}</span>
              <span class="work-play">▶</span>
            </div>
            <div class="work-copy">
              <h3>{{ work.title }}<span class="sr-only">（別タブ）</span></h3>
              <p>{{ work.desc }}</p>
              <span v-if="work.duration" class="work-duration">{{ work.duration }}</span>
            </div>
          </a>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped src="../assets/menu-common.css"></style>
<style scoped>
.page-title {
  display: flex;
  align-items: center;
}

.title-text {
  flex: 1;
}

.header-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-menu {
  height: 24px;
  padding: 0 12px;
  border: none;
  border-radius: 0;
  cursor: pointer;
  font-size: 12px;
  background-color: #6c757d;
  color: #fff;
}

.btn-menu:hover {
  background-color: #5a6268;
}

.btn-return {
  height: 24px;
  padding: 0 12px;
  border: none;
  border-radius: 0;
  cursor: pointer;
  font-size: 12px;
  background-color: #dc3545;
  color: #fff;
}

.btn-return:hover {
  background-color: #c82333;
}

.video-library { font-family: system-ui, "Yu Gothic UI", Meiryo, sans-serif; }
.video-content { padding: clamp(10px, 2.5vw, 28px); }
.library-intro {
  display: flex; align-items: center; justify-content: space-between; gap: 24px;
  position: relative; isolation: isolate; overflow: hidden;
  padding: clamp(20px, 5vw, 54px); border-radius: 22px; color: #f3f7ff;
  border: 1px solid #3b4666;
  background: radial-gradient(ellipse at 91% 12%, #373368, transparent 60%), linear-gradient(130deg, #101831, #171d36);
}
.library-intro::after {
  content: ""; position: absolute; z-index: -1; inset: 0 0 0 50%; pointer-events: none;
  background: repeating-linear-gradient(120deg, transparent 0 18px, #c4c6ff18 19px 20px);
  mask-image: linear-gradient(90deg, transparent, #000);
}
.library-intro-copy { max-width: 610px; }
.library-kicker { color: #b7ddff; font-size: 11px; font-weight: 800; letter-spacing: .2em; margin: 0 0 8px; }
.library-intro h1 { font-size: clamp(24px, 4.5vw, 48px); margin: 0 0 12px; line-height: 1.14; }
.library-intro-copy > p:not(.library-kicker) { color: #ccd5ee; margin: 0 0 18px; line-height: 1.7; }
.library-count {
  flex: 0 0 auto; min-width: 112px; padding: 12px 18px; text-align: center;
  border: 1px solid #aebefa50; border-radius: 18px; background: #0d163a91; font-size: 13px;
}
.library-count strong { display: block; color: #e4dcff; font-size: 44px; line-height: 1.05; }
.intro-play {
  display: inline-flex; min-height: 44px; align-items: center; flex-wrap: wrap; gap: 10px;
  border-radius: 10px; padding: 6px 12px; text-decoration: none; background: #eff1ff; color: #202950;
  font-weight: 800; font-size: 14px;
}
.intro-play:hover { background: #cdd7ff; }
.library-nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 8px; }
.library-nav a {
  display: inline-flex; gap: 8px; align-items: center; padding: 6px 10px; min-height: 40px;
  background: #eef2ff; border: 1px solid #c0cbe6; color: #273657;
  font-size: 13px; border-radius: 9px; text-decoration: none; font-weight: 700;
}
.library-nav a:hover { background: #dce6ff; }
.library-nav a span { color: #4b5e91; font: 700 11px monospace; }
.library-note, .shelf-note { color: #43516a; line-height: 1.6; font-size: 13px; margin: 0; }
.library-section { margin-top: 25px; }
.library-section > h2 { margin: 0 0 6px; scroll-margin-top: 12px; font-size: 20px; color: #1d2b49; }
.library-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 14px; margin-top: 10px; }
.work-card {
  --cover-tone: #5c75c6; display: flex; flex-direction: column; min-width: 0;
  color: #202d49; background: #f8faff; border: 1px solid #c9d3e8;
  border-radius: 16px; overflow: hidden; text-decoration: none;
  box-shadow: 0 4px 14px #26385a12; transition: transform 150ms, box-shadow 150ms;
}
.work-card:hover { transform: translateY(-2px); box-shadow: 0 8px 18px #26385a24; }
.work-cover {
  color: white; position: relative; isolation: isolate; min-height: 108px;
  display: grid; place-items: center; padding: 14px; overflow: hidden;
  background: radial-gradient(ellipse at 70% 70%, var(--cover-tone), #10182c 86%);
}
.work-cover::before {
  content: ""; z-index: -1; position: absolute; inset: 10px;
  border: 1px solid #eeeaff4d; border-radius: 8px;
  background: repeating-linear-gradient(135deg, transparent 0 16px, #fff1 17px 18px);
}
.work-symbol { font-size: clamp(30px, 4.6vw, 54px); font-weight: 900; line-height: 1.05; letter-spacing: .09em; text-shadow: 0 4px 20px #0b122a; }
.work-play {
  position: absolute; right: 17px; bottom: 17px; display: grid; place-items: center;
  width: 36px; height: 36px; border-radius: 50%; color: #121b30; background: #f5f6ff; font-size: 13px;
}
.cover-business { --cover-tone: #206a93; }
.cover-anthropic { --cover-tone: #9d4d43; }
.cover-openai { --cover-tone: #237d68; }
.cover-google { --cover-tone: #38579a; }
.cover-origin { --cover-tone: #83529d; }
.cover-book { --cover-tone: #8b5e34; }
.cover-comic { --cover-tone: #b04e80; max-width: 540px; }
.work-copy { display: flex; flex-direction: column; height: 100%; padding: 14px; gap: 7px; overflow-wrap: anywhere; }
.work-copy h3 { font-size: 16px; line-height: 1.4; margin: 0; }
.work-copy p { font-size: 13px; line-height: 1.55; color: #44526c; margin: 0; }
.work-duration { font-size: 12px; color: #334d80; font-weight: 700; padding-top: 5px; margin-top: auto; }
.video-content :focus-visible { outline: 3px solid #4863e1; outline-offset: 2px; }
.sr-only { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
@media (max-width: 520px) {
  .library-count { display: none; }
  .library-intro { border-radius: 15px; }
  .work-cover { min-height: 92px; }
}
@media (prefers-reduced-motion: reduce) {
  .work-card { transition: none; }
  .work-card:hover { transform: none; }
}
</style>
