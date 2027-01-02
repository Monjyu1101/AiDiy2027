<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './タイトルバー.css'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { createWindowPinController } from './窓操作.js'
import { createPanelToggleDrag } from './パネル切替ドラッグ.js'

defineProps({ 接続済み: Boolean, 環境: Object, 転送中: Boolean })
const emit = defineEmits(['環境確認', '窓操作', '折畳前', '操作制限', 'エラー'])
const api = window.リモコン
const 最大化中 = ref(false)
const 折畳中 = ref(false)
const 切替中 = ref(false)
const 折畳説明 = computed(() => 折畳中.value ? 'パネル内容を表示' : 'パネル内容を非表示')
const ピン = ref({})
const 固定 = createWindowPinController({ api, changed: state => { ピン.value = state } })
const ピン説明 = computed(() => ピン.value.error || (ピン.value.pinned ? 'ピン止めを解除（最前面 OFF）' : 'ピン止め（最前面 ON）'))
const 移動 = createPanelToggleDrag({ api, win: window, toggle: パネル切替 })
let 世代 = 0
let 購読解除

function 表示変更(閉じる, 途中) {
  折畳中.value = 閉じる
  切替中.value = 途中
  document.body.classList.toggle('folded', 閉じる)
  document.body.classList.toggle('folding', 途中)
  emit('操作制限', 閉じる || 途中)
}

async function パネル切替() {
  const 番号 = ++世代
  const 閉じる = !折畳中.value
  if (閉じる) emit('折畳前')
  表示変更(閉じる, true)
  let 成功 = false
  try { 成功 = (await api.collapsePanel(閉じる))?.ok }
  catch { emit('エラー', 'パネルの表示を切り替えられませんでした。') }
  finally { if (番号 === 世代) 表示変更(成功 ? 閉じる : !閉じる, false) }
}

onMounted(() => {
  固定.start()
  window.addEventListener('focus', 固定.refresh)
  購読解除 = api.最大化(value => { 最大化中.value = value })
})
onBeforeUnmount(() => {
  世代++
  window.removeEventListener('focus', 固定.refresh)
  購読解除?.()
  固定.dispose()
  移動.dispose()
  document.body.classList.remove('folded', 'folding')
})
</script>

<template>
  <header>
    <button type="button" id="fold" :class="{ online: 接続済み }" data-aidiy-no-window-move
      :aria-expanded="!折畳中" :aria-label="折畳説明" :title="折畳説明 + '（ドラッグで移動）'"
      @pointerdown="移動.down" @pointermove="移動.move" @pointerup="移動.up"
      @lostpointercapture="移動.up" @pointercancel="移動.cancel" @click="移動.click" @dragstart.prevent>
      <span aria-hidden="true">{{ 折畳中 ? '▶' : '▽' }}</span>
    </button>
    <strong>AiDiy Tiny:bit <b>Plus</b> Control</strong>
    <button id="pcCheck" class="guide" aria-haspopup="dialog" :hidden="折畳中 || 切替中"
      :class="環境.判定" :disabled="転送中" @click="emit('環境確認')">{{ 環境.確認中 ? 'PC環境を確認中' : 'PC環境' }}</button>
    <button data-window="説明" class="guide" @click="emit('窓操作', '説明')">使い方</button>
    <button data-window="最小" title="最小化" aria-label="最小化" @click="emit('窓操作', '最小')">
      <span class="minIcon" aria-hidden="true"></span>
    </button>
    <button data-window="最大" :class="{ restore: 最大化中 }" :disabled="折畳中 || 切替中"
      :title="最大化中 ? '元のサイズに戻す' : '最大化'" :aria-label="最大化中 ? '元のサイズに戻す' : '最大化'"
      @click="emit('窓操作', '最大')"><span class="maxIcon" aria-hidden="true"></span></button>
    <button id="pin" :aria-pressed="ピン.pinned || false" :aria-label="ピン説明" :title="ピン説明"
      :disabled="!ピン.ready || ピン.busy || ピン.locked" @click="固定.toggle">
      <span aria-hidden="true">📌</span>
    </button>
    <button data-window="終了" title="閉じる" aria-label="閉じる" @click="emit('窓操作', '終了')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5"/></svg>
    </button>
  </header>
</template>
