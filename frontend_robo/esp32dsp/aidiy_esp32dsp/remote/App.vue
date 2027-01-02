<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import タイトルバー from './components/ウィンドウ/タイトルバー.vue'
import 入力プレビュー from './components/入力編集/入力プレビュー.vue'
import 本体表示パネル from './components/本体表示/本体表示パネル.vue'
import 入力編集パネル from './components/入力編集/入力編集パネル.vue'
import 送信パネル from './components/本体表示/送信パネル.vue'
import USB転送パネル from './components/USB転送/USB転送パネル.vue'
import ログパネル from './components/ログ/ログパネル.vue'
import 機器選択パネル from './components/機器選択/機器選択パネル.vue'
import { 初期状態, 表示操作を作成 } from './components/本体表示/表示操作.mjs'

const 画面 = reactive(初期状態())
const 制限中 = ref(false)
const 入力 = ref(), 表示 = ref(), 選択 = ref(), ログ = ref()
const 操作 = 表示操作を作成(画面, {
  protocol: esp32dsp_protocol, esp32dsp_text, RoboLogs,
  preview: () => 入力.value.canvas,
  sentCanvas: () => 表示.value.canvas,
  chooseDevice: (bluetooth, options) => 選択.value.選択(bluetooth, options),
  選択中: () => 選択.value.表示中,
})
const 窓操作 = action => window.リモコン.窓(action)
onMounted(操作.開始)
onBeforeUnmount(操作.終了)
</script>

<template>
  <component :is="タイトルバー" @窓操作="窓操作" @操作制限="制限中 = $event" @エラー="操作.案内" />
  <main :inert="制限中">
    <section class="esp-displays" aria-label="入力と送信結果">
      <component :is="入力プレビュー" ref="入力" :寸法="画面.入力寸法" />
      <component :is="本体表示パネル" ref="表示" :画面="画面" @接続="操作.接続切替" @窓操作="窓操作" />
    </section>
    <section class="esp-editor" aria-label="入力欄">
      <component :is="入力編集パネル" :画面="画面" :操作="操作.入力" />
      <component :is="送信パネル" :画面="画面" @ログ="ログ.開く($event)" @送信="操作.送信" />
    </section>
    <component :is="USB転送パネル" v-if="画面.USB.対応" :usb="画面.USB" :操作="操作.USB" />
  </main>
  <component :is="ログパネル" ref="ログ" :表示="画面.ログ" :操作="操作.ログ" />
  <component :is="機器選択パネル" ref="選択" />
</template>
