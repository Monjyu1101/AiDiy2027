<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './車体状況.css'
import { ref } from 'vue'

const props = defineProps({ 画面: Object, 操作: Object })
const { 映像, センサー } = props.画面
const video = ref()
defineExpose({ video })
</script>

<template>
  <section class="view" aria-labelledby="vehicle-title">
    <div class="row cameraTop">
      <h2 id="vehicle-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10l2-5a2 2 0 0 1 2-1h8a2 2 0 0 1 2 1l2 5M4 10h16l2 3v5H2v-5zM4 18v2h2v-2m12 0v2h2v-2M6 14h2m8 0h2"/></svg>車体状況</h2>
      <label class="wheel-option" title="オフでも指令や顔追跡は使えます。車体側でタイヤの駆動だけを止めます">
        <input id="wheels-enabled" type="checkbox" :checked="画面.タイヤ" :disabled="画面.タイヤ変更不可" @change="操作.タイヤ変更">タイヤ
      </label>
      <span class="state" id="videoState" role="status" :class="{ live: 映像.受信表示 }">{{ 映像.状態 }}</span>
    </div>
    <form id="camera" @submit.prevent>
      <div class="sources" role="group" aria-label="映像の入力元">
        <button type="button" id="onboard" :aria-pressed="!映像.外部選択" @click="操作.映像.入力切替('onboard')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h12v14H3z M15 10l6-4v12l-6-4"/></svg>車載カメラ</button>
        <button type="button" id="pc" :aria-pressed="映像.外部選択" @click="操作.映像.入力切替('pc')"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="2.5"/><path d="M9 16l-3 5h12l-3-5"/></svg>外部カメラ</button>
      </div>
      <label for="ip" id="ipLabel" :hidden="映像.外部選択">車載カメラの IP</label>
      <input id="ip" v-model="映像.IP" :hidden="映像.外部選択" @change="操作.映像.設定反映" maxlength="15" autocomplete="off" spellcheck="false" title="車載カメラの IP アドレス" placeholder="車載カメラの IP">
      <label for="pcDevice" id="pcLabel" :hidden="!映像.外部選択">外部カメラ</label>
      <select id="pcDevice" v-model="映像.機器ID" :hidden="!映像.外部選択" @change="操作.映像.設定反映">
        <option value="">既定のカメラ</option>
        <option v-for="機器 in 映像.機器" :key="機器.ID" :value="機器.ID">{{ 機器.名前 }}</option>
      </select>
      <button type="button" id="pauseVideo" class="preview-toggle" :class="{ paused: 映像.停止中 }"
        @click="操作.映像.一時停止">{{ 映像.停止中 ? '映像を再開' : '映像を停止' }}</button>
    </form>
    <div class="monitor">
      <img id="feed" :hidden="!映像.画像" :src="映像.画像" alt="車載カメラの映像">
      <video id="pcFeed" ref="video" :data-waiting="映像.待機 ? '' : null" hidden muted playsinline aria-label="外部カメラの映像"></video>
      <div id="placeholder" :hidden="!映像.待機">
        <figure id="product" :hidden="映像.外部選択" class="kit-preview">
          <div class="tinybit-product">
            <img src="../../0_hardware/Tinybit_TinybitPlus_Yahboom.jpg" alt="青と白のカメラを載せた Tiny:bit Plus">
          </div>
          <figcaption>Yahboom Tiny:bit / Tiny:bit Plus<span>micro:bit V2 用</span><small>車載カメラは Plus に搭載</small></figcaption>
        </figure>
        <div id="pcExamples" :hidden="!映像.外部選択">
          <figure><img src="pc-built-in.svg" alt="ノートPCの画面上部にあるレンズ"><figcaption>PC内蔵カメラ</figcaption></figure>
          <figure><img src="usb-camera.svg" alt="USBケーブルの付いた外付けカメラ"><figcaption>USBカメラ</figcaption></figure>
        </div>
        <div class="cameraHelp">
          <strong id="videoMessage">{{ 映像.メッセージ }}</strong>
          <p id="videoHint" :hidden="映像.外部選択 || 映像.停止中">PC の Wi-Fi は <b>Yahboom_ESP32_WIFI</b><span class="boot-note">起動時に少し車輪が動きます。<br>止まってから接続してください。</span></p>
          <p id="pcHint" :hidden="!映像.外部選択 || 映像.停止中">上の一覧でカメラを選びます。<br>Wi-Fi は不要です。<span>音声は取り込みません。</span></p>
          <p id="pauseHint" :hidden="!映像.停止中">Bluetooth だけで車体を操作できます。<br>上の「映像を再開」で受信に戻ります。</p>
        </div>
      </div>
      <span id="fps" :hidden="!映像.fps">{{ 映像.fps }}</span>
    </div>
    <dl class="sensors" aria-label="Bluetooth センサー">
      <div><dt>前方距離</dt><dd id="distance" :class="{ warn: センサー.接近 }">{{ センサー.距離 }}</dd></div>
      <div class="lines"><dt>ライン（左・右）</dt><dd><span id="leftLine" aria-label="左ライン" :data-color="センサー.左">{{ センサー.左 || '—' }}</span><span id="rightLine" aria-label="右ライン" :data-color="センサー.右">{{ センサー.右 || '—' }}</span></dd></div>
      <div><dt>操縦応答</dt><dd id="motion" :class="{ warn: センサー.異常 }" :title="センサー.説明">{{ センサー.応答 }}</dd></div>
      <div><dt>本体温度</dt><dd id="temperature">{{ センサー.温度 }}</dd></div>
    </dl>
  </section>
</template>
