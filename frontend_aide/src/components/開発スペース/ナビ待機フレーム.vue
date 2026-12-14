<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import {ref, computed, onMounted, onBeforeUnmount, nextTick} from 'vue';

defineProps({scene: String, status: String, fallback: Boolean, canStop: Boolean, stopping: Boolean});
defineEmits(['stop']);
const root = ref(), toggle = ref(), expanded = ref(false), local = ref(false);
const seconds = ref(0);
const elapsed = computed(() => {
  const n = seconds.value;
  const parts = [Math.floor(n / 60) % 60, n % 60];
  if (n >= 3600) parts.unshift(Math.floor(n / 3600));
  return parts.map(v => String(v).padStart(2, '0')).join(':');
});
let timer, owner;
function sync() {
  expanded.value = owner?.fullscreenElement === root.value || local.value;
}
function escape(event) {
  if (event.key === 'Escape' && local.value) {
    event.preventDefault();
    close();
  }
}
function close() {
  local.value = false;
  if (owner && owner.fullscreenElement === root.value) owner.exitFullscreen().catch(sync);
  sync();
  toggle.value?.focus({preventScroll:true});
}
async function changeSize() {
  if (expanded.value) return close();
  const el = root.value;
  listen(el.ownerDocument);
  // 埋め込み先がブラウザーの全画面APIを許可しない場合は、そのウィンドウ内で拡大する。
  try { await el.requestFullscreen(); }
  catch { if (root.value === el) local.value = true; }
  if (root.value !== el) return;
  sync();
  await nextTick();
  (el.querySelector('[data-scene][tabindex]') || el).focus({preventScroll:true});
}
function listen(doc) {
  if (owner === doc) return;
  owner?.removeEventListener('fullscreenchange',sync);
  owner?.removeEventListener('keydown',escape);
  owner = doc;
  owner?.addEventListener('fullscreenchange',sync);
  owner?.addEventListener('keydown',escape);
}
onMounted(() => {
  const start = performance.now();
  timer = setInterval(() => { seconds.value = Math.floor((performance.now()-start)/1000); },1000);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  if (owner && owner.fullscreenElement === root.value) owner.exitFullscreen().catch(()=>{});
  listen(null);
});
</script>
<template>
  <div ref="root" class="navi-view" :class="{expanded, local, fallback}" tabindex="-1">
    <div class="navi-view-bar" data-aidiy-no-window-move>
      <svg class="navi-orbit" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" opacity=".28"/>
        <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" stroke-width="1.7"/>
        <circle cx="21" cy="12" r="1.8" fill="currentColor"/>
        <path d="m12 6 1.55 4.45L18 12l-4.45 1.55L12 18l-1.55-4.45L6 12l4.45-1.55z" fill="currentColor"/>
      </svg>
      <span role="status">{{status}}</span>
      <time :datetime="'PT'+seconds+'S'" aria-label="経過時間">{{elapsed}}</time>
      <span class="navi-view-name">{{fallback ? '' : scene.replace(/^ナビ/,'')}}</span>
      <button v-if="expanded && canStop" class="navi-view-stop" type="button" :disabled="stopping" @click="$emit('stop')">{{stopping?'中止中':'中止'}}</button>
      <button ref="toggle" type="button" class="navi-view-size" :title="expanded?'全画面を終了（Esc）':'全画面で表示'" :aria-label="expanded?'全画面を終了':'全画面で表示'" :aria-pressed="expanded" @click="changeSize">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path :d="expanded?'M4 9h5V4m6 0v5h5m0 6h-5v5M9 20v-5H4':'M9 4H4v5m11-5h5v5m0 6v5h-5M9 20H4v-5'"/>
        </svg>
      </button>
    </div>
    <div class="navi-view-stage"><slot /></div>
  </div>
</template>
<style>
.navi-view{position:absolute;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr);background:#050914;isolation:isolate;outline:none;container-type:size;overflow:hidden}
.navi-view.local{position:fixed;z-index:2147483646}
.navi-view.expanded,.navi-view:fullscreen{width:100%;height:100%;margin:0}
.navi-view .navi-view-bar{display:flex;align-items:center;gap:9px;min-width:0;padding:3px 7px 3px 14px;background:linear-gradient(110deg,#0e2430,#0b1524 38%,#0b1320);border-bottom:1px solid #92bbd320;color:#c4f5ee;font:600 12px/1.3 system-ui,sans-serif;white-space:nowrap}
.navi-view-bar time{color:#92afc7;font:12px ui-monospace,Consolas,monospace;letter-spacing:.055em}
.navi-orbit{width:19px;height:19px;color:#6fe9d7;animation:navi-orbit 5s linear infinite}
@keyframes navi-orbit{to{transform:rotate(360deg)}}
.navi-view-name{margin-left:auto;overflow:hidden;text-overflow:ellipsis;color:#b2c5d9;font-weight:500;letter-spacing:.06em}
.navi-view .navi-view-bar button{display:grid;place-items:center;border:1px solid transparent;background:transparent;min-width:30px;height:28px;border-radius:5px;padding:0 5px;color:#c0d5e9;cursor:pointer;box-shadow:none;font:inherit}
.navi-view .navi-view-bar button:hover,.navi-view .navi-view-bar button:focus-visible{background:#8bc8ea1a;border-color:#82e9e68a;color:white}
.navi-view-bar button svg{width:17px;height:17px}
.navi-view .navi-view-bar .navi-view-stop{color:#ffada7;border-color:#ff91874d;padding-inline:12px}
.navi-view-stage{position:relative;min-height:0;overflow:hidden;container-type:size}
.navi-view.fallback .terminal-welcome{min-height:100%;color:#d6e7ef}
@container (max-height:280px){.navi-view .navi-view-bar{padding-block:0}}
@container (max-width:360px){.navi-view .navi-view-bar{gap:5px;padding-inline:6px}.navi-view-name{font-size:10px}}
@media (prefers-reduced-motion:reduce){.navi-orbit{animation:none}}
</style>
