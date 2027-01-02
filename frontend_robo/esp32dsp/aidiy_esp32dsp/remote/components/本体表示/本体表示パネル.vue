<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './本体表示.css'
import { ref } from 'vue'
defineProps({ 画面: Object })
const emit = defineEmits(['接続', '窓操作'])
const canvas = ref()
defineExpose({ canvas })
</script>

<template>
  <div class="display-pane sent-view" aria-labelledby="sent-title">
    <div class="row"><h2 id="sent-title">表示中の内容</h2><span class="state" id="sent-size">{{ 画面.表示寸法 }}</span></div>
    <div class="monitor esp-monitor">
      <div id="product-view" :hidden="画面.表示済み">
        <img id="product-image" src="assets/ideaspark-esp32-touch.svg" alt="ideaspark ESP32 2.8インチ Touch の製品イラスト">
        <button type="button" class="maker-guide" data-window="メーカー資料" @click="emit('窓操作', 'メーカー資料')" title="説明書・配線表・サンプルをブラウザーで開く">
          <span>メーカー資料</span>
          <span>www.github.com/GJKJ/ESP3228LCD<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4 9 15M10 5H4v15h15v-6"/></svg></span>
        </button>
      </div>
      <canvas id="sent" ref="canvas" :hidden="!画面.表示済み" aria-label="最後にESP32が表示済みと応答した画面"></canvas>
    </div>
    <div class="connection-bar">
      <span id="status" role="status" :hidden="!画面.状態表示">{{ 画面.接続状態 }}</span>
      <button type="button" id="connect" :disabled="画面.接続不可" @click="emit('接続')">{{ 画面.接続ボタン }}</button>
    </div>
  </div>
</template>
