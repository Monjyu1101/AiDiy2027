<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { ref } from 'vue'
defineProps({ 寸法: String })
const canvas = ref()
defineExpose({ canvas })
</script>

<template>
  <div class="display-pane draft-view" aria-labelledby="draft-title">
    <div class="row"><h2 id="draft-title">入力プレビュー</h2><span class="state" id="draft-size">{{ 寸法 }}</span></div>
    <div class="monitor esp-monitor"><canvas id="preview" ref="canvas" width="320" height="240" aria-label="編集内容の入力プレビュー"></canvas></div>
  </div>
</template>
