<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { computed, ref, watch } from 'vue'
import './ログ.css'
import { 表示対象 } from './ログ状態.mjs'

const props = defineProps({ 表示: Object, 操作: Object })
const dialog = ref()
const 一覧 = ref()
const 表示行 = computed(() => 表示対象(props.表示))
const 詳細あり = computed(() => props.表示.行.some(row => row.レベル === 'DEBUG'))
watch(表示行, () => {
  if (一覧.value) 一覧.value.scrollTop = 一覧.value.scrollHeight
}, { flush: 'post' })

defineExpose({
  開く: event => props.操作.開く(event, dialog.value),
  get 表示中() { return dialog.value.open },
})
</script>

<template>
  <dialog id="log-panel" ref="dialog" aria-labelledby="log-title" @close="!dialog.open && 操作.閉じる()">
    <div class="row">
      <h2 id="log-title">Pi のログ</h2>
      <button type="button" id="log-close" autofocus @click="dialog.close()">閉じる</button>
    </div>
    <p id="log-info" role="status">{{ 表示.案内 }}</p>
    <div id="log-rows" ref="一覧" tabindex="0" aria-label="車体のログ">
      <div v-for="(row, index) in 表示行" :key="index" :class="row.レベル">
        <time :title="row.説明">{{ row.時刻 }}</time>
        <b>{{ row.レベル }}</b>
        <span>{{ row.機器名 }}</span>
        <span>{{ row.イベント }}<small v-if="row.詳細">{{ row.詳細 }}</small></span>
      </div>
    </div>
    <div class="log-tools">
      <label><input type="checkbox" id="log-debug" v-model="表示.詳細" :disabled="!詳細あり">測定の詳細も表示</label>
      <button type="button" id="speaker-test" :hidden="!表示.試聴可能" :disabled="表示.試聴中"
        title="車体のQ5+だけ再生音量を30％に設定し、挨拶を2つ再生します" @click="操作.試聴">Q5+ 30％で試聴</button>
      <button type="button" id="log-reload" :disabled="表示.再取得不可" @click="操作.取得()">再取得</button>
      <button type="button" id="log-save" :disabled="表示.保存不可" @click="操作.保存">JSONL で保存</button>
    </div>
  </dialog>
</template>
