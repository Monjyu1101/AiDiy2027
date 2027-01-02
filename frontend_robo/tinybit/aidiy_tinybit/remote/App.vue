<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import タイトルバー from './components/ウィンドウ/タイトルバー.vue'
import ステータスバー from './components/ウィンドウ/ステータスバー.vue'
import 車体状況パネル from './components/車体状況/車体状況パネル.vue'
import フェイストラッキングパネル from './components/顔追跡/フェイストラッキングパネル.vue'
import 車体操作パネル from './components/車体操作/車体操作パネル.vue'
import 光と音パネル from './components/光と音/光と音パネル.vue'
import PC環境パネル from './components/PC環境/PC環境パネル.vue'
import ログパネル from './components/ログ/ログパネル.vue'
import 機器選択パネル from './components/機器選択/機器選択パネル.vue'
import { 初期状態, リモコンを作成 } from './components/車体操作/リモコン状態.mjs'

const 画面 = reactive(初期状態())
const 通信 = { 本体: null }
const 状況 = ref(), 環境 = ref(), 演出 = ref(), ログ = ref(), 選択 = ref()
const 操作 = リモコンを作成(画面, 通信, {
  車体, ステップ操作, 外部カメラ, 画像変換器, RoboVehicleBT, RoboLogs, TINYBIT_NAME, UART,
  演出命令, 通信エラー, 通信エラー種別,
  機器を選ぶ: (bluetooth, options) => 選択.value.選択(bluetooth, options),
  選択画面: () => 選択.value.表示中,
  環境画面: () => 環境.value.dialog,
  演出画面: () => 演出.value.dialog,
  video: () => 状況.value.video,
})
onMounted(操作.起動)
onBeforeUnmount(操作.終了)
</script>

<template>
  <component :is="タイトルバー" :接続済み="画面.接続済み" :転送中="画面.転送中" :環境="画面.環境"
    @環境確認="操作.PC環境.開く" @窓操作="操作.窓操作" @折畳前="操作.停止(true)"
    @操作制限="画面.制限中 = $event" @エラー="操作.案内($event, true)" />
  <main :inert="画面.制限中">
    <component :is="車体状況パネル" ref="状況" :画面="画面" :操作="操作" />
    <component :is="フェイストラッキングパネル" :追跡="画面.追跡" @停止="操作.追跡停止" />
    <component :is="車体操作パネル" :画面="画面" :操作="操作" />
  </main>
  <component :is="ステータスバー" :画面="画面" @ログ="ログ.開く($event)" @転送="操作.プログラム転送" />
  <component :is="PC環境パネル" ref="環境" :接続済み="画面.接続済み" :環境="画面.環境"
    :操作="操作.PC環境" @停止="操作.停止(true)" />
  <component :is="光と音パネル" ref="演出" :接続済み="画面.接続済み" :表示="画面.演出" :操作="操作.光と音" />
  <component :is="ログパネル" ref="ログ" :表示="画面.ログ" :操作="操作.ログ" />
  <component :is="機器選択パネル" ref="選択" />
</template>
