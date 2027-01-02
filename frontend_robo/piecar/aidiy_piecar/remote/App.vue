<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { onBeforeUnmount, onMounted, reactive, ref, shallowReactive } from 'vue'
import タイトルバー from './components/ウィンドウ/タイトルバー.vue'
import ステータスバー from './components/ウィンドウ/ステータスバー.vue'
import 車体状況パネル from './components/車体状況/車体状況パネル.vue'
import 自律操縦パネル from './components/自律操縦/自律操縦パネル.vue'
import 車体操作パネル from './components/車体操作/車体操作パネル.vue'
import テキスト入力パネル from './components/テキスト入力/テキスト入力パネル.vue'
import 変更案パネル from './components/テキスト入力/変更案パネル.vue'
import SD書き込みパネル from './components/SD書き込み/SD書き込みパネル.vue'
import ログパネル from './components/ログ/ログパネル.vue'
import 機器選択パネル from './components/機器選択/機器選択パネル.vue'
import { 初期状態, リモコンを作成 } from './components/車体操作/リモコン状態.mjs'

const 画面 = reactive(初期状態())
const 操作 = shallowReactive({ 機器: {}, テキスト: {}, ログ: {} })
const 入力 = ref(), 変更案 = ref(), SD = ref(), ログ = ref(), 選択 = ref()

onMounted(() => {
  Object.assign(操作, リモコンを作成(画面, {
    PieCarSonar, PieCarWheels, RoboLogs, Bluetooth: () => PieCarBluetooth,
    機器を選ぶ: (bluetooth, options) => 選択.value.選択(bluetooth, options),
    入力欄: 入力.value.入力欄, 選択: 入力.value.選択, reviewDialog: 変更案.value.dialog,
  }))
})
onBeforeUnmount(() => 操作.終了())
</script>

<template>
  <component :is="タイトルバー" @窓操作="操作.窓操作" @折畳前="操作.停止()"
    @操作制限="画面.制限中 = $event" @エラー="操作.案内" />
  <main :inert="画面.制限中">
    <component :is="車体状況パネル" :機能="画面.機能" :追跡="画面.追跡" :操作="操作" />
    <component :is="自律操縦パネル" :自律="画面.自律" :操作="操作" />
    <component :is="車体操作パネル" :接続="画面.接続" :機器="画面.機器" :操作="操作" />
    <component :is="テキスト入力パネル" ref="入力" :指令="画面.指令" :操作="操作.テキスト" />
  </main>
  <component :is="ステータスバー" :接続="画面.接続" :機器="画面.機器" :操作="操作"
    @ログ="ログ.開く($event)" @転送="SD.開く()" />
  <component :is="変更案パネル" ref="変更案" :指令="画面.指令" :操作="操作.テキスト" />
  <component :is="SD書き込みパネル" ref="SD" />
  <component :is="ログパネル" ref="ログ" :表示="画面.ログ" :操作="操作.ログ" />
  <component :is="機器選択パネル" ref="選択" />
</template>
