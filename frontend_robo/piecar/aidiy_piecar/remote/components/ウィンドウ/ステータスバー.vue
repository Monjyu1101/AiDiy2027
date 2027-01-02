<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './ステータスバー.css'
defineProps({ 接続: Object, 機器: Object, 操作: Object })
const emit = defineEmits(['ログ', '転送'])
</script>

<template>
  <footer>
    <span id="activity" role="status">{{ 接続.動作 }}</span>
    <span id="program" :title="接続.版の説明" :class="{ warn: 接続.版の注意 }">{{ 接続.プログラム }}</span>
    <button type="button" id="modules" aria-controls="module-panel" :aria-expanded="機器.表示中" :hidden="機器.非表示"
      :disabled="機器.変更不可" @click="操作.機器.切替">機器の更新</button>
    <button type="button" id="log-open" aria-haspopup="dialog" :disabled="接続.ログ不可"
      :title="接続.ログ説明" @click="emit('ログ', $event)">Pi ログを取得</button>
    <button type="button" id="transfer" :disabled="接続.接続不可" aria-haspopup="dialog" :hidden="接続.完了" @click="emit('転送')" title="SDドライブを選んで piecar.img を書き込む">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>SD書き込み
    </button>
  </footer>
</template>
