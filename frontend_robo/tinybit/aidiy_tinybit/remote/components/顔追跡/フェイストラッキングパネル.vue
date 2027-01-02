<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './顔追跡.css'
defineProps({ 追跡: Object })
const emit = defineEmits(['停止'])
</script>

<template>
  <section class="face-panel" aria-labelledby="face-title">
    <div class="row">
      <h2 id="face-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M9 9v2m6-2v2m-7 3q4 5 8 0"/></svg>フェイストラッキング</h2>
      <span class="state" id="faceState" role="status" :class="{ live: 追跡.有効 }">{{ 追跡.状態 }}</span>
      <button type="button" id="faceStop" :disabled="追跡.停止不可" @click="emit('停止')" title="操縦と顔追跡を停止します">追跡を停止</button>
    </div>
    <p id="faceHint"><b>車載カメラ</b>　<span id="faceHelp">{{ 追跡.説明 }}</span></p>
  </section>
</template>
