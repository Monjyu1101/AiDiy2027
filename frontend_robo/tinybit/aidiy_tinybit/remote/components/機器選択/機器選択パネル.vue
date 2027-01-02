<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './機器選択.css'
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { 機器選択を作成 } from './機器選択.mjs'

const dialog = ref()
const 一覧 = shallowRef([])
let 操作
onMounted(() => {
  操作 = 機器選択を作成(window.リモコン, dialog.value, 候補 => { 一覧.value = 候補 })
})
onBeforeUnmount(() => 操作?.終了())
defineExpose({
  選択: (bluetooth, options) => 操作.選択(bluetooth, options),
  get 表示中() { return dialog.value.open },
})
</script>

<template>
  <dialog id="select" ref="dialog" aria-labelledby="select-title" @cancel.prevent="操作.決定()">
    <h2 id="select-title">AiDiy Tiny Bit を選択</h2>
    <p>微動が止まってから機体を選んでください。Windows では初回に選んだ機体を自動登録します。</p>
    <div id="devices" aria-live="polite">
      <template v-if="!一覧.length">近くの機器を探しています…</template>
      <button v-for="機器 in 一覧" :key="機器.deviceId" type="button" @click="操作.決定(機器.deviceId)">
        {{ 機器.deviceName }} · {{ 機器.deviceId.slice(-5) }}
      </button>
    </div>
    <button type="button" id="cancel" @click="操作.決定()">キャンセル</button>
  </dialog>
</template>
