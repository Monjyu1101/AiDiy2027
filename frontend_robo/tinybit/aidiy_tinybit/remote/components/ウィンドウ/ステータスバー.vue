<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './ステータスバー.css'
defineProps({ 画面: Object })
const emit = defineEmits(['ログ', '転送'])
</script>

<template>
  <footer>
    <span id="activity" role="status">{{ 画面.動作 }}</span>
    <div id="message" role="status" :class="{ error: 画面.エラー }" :title="画面.案内">{{ 画面.案内 }}</div>
    <button type="button" id="log-open" aria-haspopup="dialog" :disabled="画面.初期化不可"
      :title="画面.接続済み ? '停止中の機体からログを取得し、顔追跡を解除します' : '接続後にログを取得できます'"
      @click="emit('ログ', $event)">ログを取得</button>
    <button type="button" id="transfer" :hidden="!画面.転送表示" @click="emit('転送')" title="USB 書き込み画面を開きます。起動後 30 秒間、接続開始まで表示">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>プログラム転送
    </button>
  </footer>
</template>
