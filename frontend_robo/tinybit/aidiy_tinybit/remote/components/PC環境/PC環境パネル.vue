<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './PC環境.css'
import { ref } from 'vue'

defineProps({ 接続済み: Boolean, 環境: Object, 操作: Object })
const emit = defineEmits(['停止'])
const dialog = ref()
defineExpose({ dialog })
</script>

<template>
  <dialog id="pcReport" ref="dialog" aria-labelledby="pcTitle">
    <div class="row"><h2 id="pcTitle">PC環境の確認</h2><div><button id="pcStop" :disabled="!接続済み" @click="emit('停止')">車体を停止</button> <button id="pcClose" @click="dialog.close()">閉じる</button></div></div>
    <p>使いたい機能の項目だけ確認してください。USB はプログラム転送時に使います。</p>
    <div id="pcResults" role="status">
      <template v-if="環境.確認中">確認しています…</template>
      <template v-for="行 in 環境.結果" :key="行.見出し || 行.名前">
        <h3 v-if="行.見出し">{{ 行.見出し }}</h3>
        <div v-else :class="{ warn: 行.注意 }"><span>{{ 行.名前 }}</span>{{ 行.説明 }}</div>
      </template>
    </div>
    <div class="row"><small>機器への接続・撮影・書き込みは行いません。</small><button id="btSettings" :hidden="!環境.設定対応" @click="操作.設定">Bluetooth 設定</button><button id="pcRetry" :disabled="環境.確認中" @click="操作.確認">再確認</button></div>
  </dialog>
</template>
