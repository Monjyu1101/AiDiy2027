<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './送信.css'
defineProps({ 画面: Object })
const emit = defineEmits(['ログ', '送信'])
</script>

<template>
  <div class="send-bar">
    <p id="detail" aria-live="polite">{{ 画面.案内 }}</p>
    <progress id="progress" :hidden="画面.進捗 == null" max="1" :value="画面.進捗 ?? 0" aria-label="転送の進捗"></progress>
    <button type="button" id="log-open" aria-haspopup="dialog" :disabled="画面.ログ不可" @click="emit('ログ', $event)">ログを取得</button>
    <button type="button" class="primary" id="send" :disabled="画面.送信不可" @click="emit('送信')">本体に表示</button>
  </div>
</template>
