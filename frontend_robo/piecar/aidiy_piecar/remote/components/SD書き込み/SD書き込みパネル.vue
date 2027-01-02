<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './SD書き込み.css'
import { nextTick, onBeforeUnmount, reactive, ref } from 'vue'
import { SD書き込みを作成 } from './SD書き込み状態.mjs'

const 表示 = reactive({})
const dialog = ref(), 閉じるボタン = ref()
const 操作 = SD書き込みを作成(表示, window.リモコン, () => dialog.value, () => {
  // 書き込み中の disabled が解除されてからフォーカスを戻す。
  nextTick(() => 閉じるボタン.value?.focus())
})
defineExpose({ 開く: 操作.開く })
onBeforeUnmount(操作.終了)
</script>

<template>
  <dialog id="sd-write" ref="dialog" aria-labelledby="sd-title" @cancel.prevent="操作.閉じる">
    <h2 id="sd-title"><svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 9l6-6h7a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM12 6v4m3-4v4M9 16h6"/>
    </svg>SD書き込み</h2>
    <div class="sd-source">
      <span>起動イメージ</span><b id="sd-image">{{ 表示.イメージ }}</b><span id="sd-size">{{ 表示.容量 }}</span>
    </div>
    <div class="row">
      <b id="sd-label">書き込み先のSDドライブ</b>
      <button type="button" id="sd-refresh" :disabled="表示.読込中 || 表示.書込中" @click="操作.更新">一覧を更新</button>
    </div>
    <div id="sd-cards" role="radiogroup" aria-labelledby="sd-label" :inert="!表示.選択可能">
      <label v-for="item in 表示.一覧" :key="item.key">
        <input type="radio" name="sd-drive" :checked="item.key === 表示.選択"
          :disabled="item.small" @change="操作.選択(item.key)">
        <span><strong>{{ item.drives }}</strong><small>ディスク {{ item.number }}　{{ item.name }}</small></span>
        <b>{{ item.size }}{{ item.small ? '（容量不足）' : '' }}</b>
      </label>
    </div>
    <progress id="sd-progress" max="100" aria-label="SD書き込みの進捗" :hidden="!表示.進捗表示" :value.attr="表示.進捗"></progress>
    <p id="sd-status" role="status" aria-live="polite" :data-kind="表示.種別">{{ 表示.案内 }}</p>
    <p id="sd-note">{{ 表示.補足 }}</p>
    <div class="sd-actions">
      <button type="button" id="sd-close" ref="閉じるボタン" :disabled="表示.書込中" @click="操作.閉じる">閉じる</button>
      <button type="button" id="sd-start" class="primary" :hidden="!表示.選択可能 && !表示.書込中"
        :disabled="!表示.選択 || 表示.書込中" @click="操作.書き込む">書き込む</button>
    </div>
  </dialog>
</template>
