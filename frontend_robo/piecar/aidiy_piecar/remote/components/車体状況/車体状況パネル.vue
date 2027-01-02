<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './車体状況.css'
import { ref } from 'vue'
import センサーパネル from './センサーパネル.vue'

defineProps({ 機能: Object, 追跡: Object, 操作: Object })
const 写真あり = ref(false)
</script>

<template>
  <section class="view" aria-labelledby="vehicle-title">
    <div class="row cameraTop">
      <h2 id="vehicle-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10l2-5a2 2 0 0 1 2-1h8a2 2 0 0 1 2 1l2 5M4 10h16l2 3v5H2v-5zM4 18v2h2v-2m12 0v2h2v-2M6 14h2m8 0h2"/></svg>車体状況</h2>
      <div class="media-options" role="group" aria-label="車体側の機能">
        <label class="check-control wheel-option" title="オフでも操縦指令とセンサー連動は使えます。車体側で車輪の駆動だけを止めます">
          <input id="wheels-enabled" type="checkbox" v-model="機能.車輪" :disabled="機能.車輪変更不可" @change="操作.車輪切替">車輪
        </label>
        <label class="check-control" title="車載カメラを接続時から使用します。接続中も切り替えられます">
          <input id="camera-enabled" type="checkbox" v-model="機能.車載カメラ" :disabled="機能.カメラ変更不可"
            @change="操作.入力切替($event, '車載カメラ')">カメラ
        </label>
        <label class="check-control" title="車載USBマイクを使います。オフの間は録音・音声解析・挨拶を止めます">
          <input id="mic-enabled" type="checkbox" v-model="機能.マイク" :disabled="機能.マイク変更不可"
            @change="操作.入力切替($event, 'マイク')">マイク
        </label>
        <label class="check-control" id="echo-label" :title="機能.反響説明">
          <input type="checkbox" id="audio-echo" v-model="機能.反響" :disabled="機能.反響変更不可" @change="操作.反響切替" aria-describedby="echo-state">オウム返し
        </label>
        <span id="echo-state" role="status" :hidden="!機能.反響状態" :class="{ warn: 機能.反響注意 }">{{ 機能.反響状態 }}</span>
      </div>
      <span id="photo-status" class="state camera-state" role="status">未接続</span>
      <span id="pc-status" class="state camera-state" role="status" hidden>外部カメラ待機中</span>
    </div>
    <form id="camera" @submit.prevent>
      <div class="sources" role="group" aria-label="映像の入力元">
        <button type="button" id="camera-tab" @click="操作.カメラ選択(false)" aria-pressed="true" aria-controls="camera-panel">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h12v14H3z M15 10l6-4v12l-6-4"/></svg>車載カメラ
        </button>
        <button type="button" id="pc-tab" @click="操作.カメラ選択(true)" aria-pressed="false" aria-controls="pc-panel">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="2.5"/><path d="M9 16l-3 5h12l-3-5"/></svg>外部カメラ
        </button>
      </div>
      <span id="onboard-label" hidden>車載カメラの接続</span>
      <output id="onboard-source" aria-labelledby="onboard-label">{{ 機能.通信方式 }}</output>
      <div id="bt-colors" role="group" aria-label="Bluetooth 車載映像の色" hidden>
        <label title="白黒で受信（最大 320×200）"><input type="radio" name="bt-image" id="bt-mono" value="mono" checked>白黒</label>
        <label title="カラーで受信（最大 160×100）"><input type="radio" name="bt-image" id="bt-color" value="color">カラー</label>
      </div>
      <div id="tracking-tools" :hidden="追跡.非表示" role="group" aria-label="車載カメラの画像機能">
        <span id="track" :class="{ active: 追跡.検出 }" role="status" title="自律操縦で顔追従を実行している間だけ車体で顔を検出します">{{ 追跡.検出 ? '顔検出 オン' : '顔検出 オフ' }}</span>
      </div>
      <label for="pc-device" id="pc-label" hidden>外部カメラ</label>
      <select id="pc-device" hidden @change="操作.外部カメラ変更"><option value="">既定のカメラ</option></select>
    </form>
    <div class="monitor">
      <figure id="camera-panel" class="camera-panel">
        <div id="photo-placeholder" class="camera-wait">
          <div class="camera-product">
            <img id="product-illustration" :hidden="写真あり" src="../../assets/piecar-product.svg" alt="カメラと黄色い車輪を備えた PieCar のイラスト">
            <img id="product-photo" src="../../.piecar/assets/piecar-product.jpg" alt="OSOYOO Raspberry Pi Robot Car V4.0 の製品写真"
              :hidden="!写真あり" @load="写真あり = true" @error="写真あり = false">
          </div>
        </div>
        <div class="onboard-media">
          <img id="photo-image" class="camera-media" alt="PieCarのカメラで撮影した画像" hidden>
          <div id="tracking-overlay" :hidden="追跡.枠非表示">
            <svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <rect id="tracking-box" rx="5" vector-effect="non-scaling-stroke" :hidden="!追跡.枠" v-bind="追跡.枠"/>
            </svg>
            <span id="tracking-state" :class="{ auto: 追跡.自律 }">{{ 追跡.状態 }}</span>
          </div>
          <span id="inset-label" hidden>車載</span>
        </div>
        <figcaption id="kit-caption">
          <div class="kit-details">
            <strong>PieCar for OSOYOO V4.0</strong>
            <span>Model X ＋ PWM HAT V1.0 用</span>
            <span class="raspi-model">＋ Raspberry Pi 4B 推奨・5 は検証前</span>
          </div>
          <div class="kit-guide">
            <div class="cameraHelp" id="connection-help">
              <strong id="connection-tip">BT または Wi‑Fi Direct で接続</strong>
              <p id="photo-hint">Windows の<span class="device-hint">「デバイスの追加」は閉じます。</span><span class="boot-note">起動時に少し車輪が動きます。<br>止まってから接続してください。</span></p>
            </div>
            <button type="button" data-window="組み立て" @click="操作.窓操作('組み立て')" title="OSOYOO V4.0 Lesson 1 をブラウザーで開く">組み立て・配線図（公式）<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4 10 14M10 5H5v14h14v-5"/></svg></button>
          </div>
        </figcaption>
      </figure>
      <div id="pc-panel" class="camera-panel" hidden>
        <div id="pc-placeholder" class="camera-wait">
          <div class="camera-examples">
            <figure><img src="../../assets/pc-built-in.svg" alt="ノートPCのカメラ"><figcaption>PC内蔵カメラ</figcaption></figure>
            <figure><img src="../../assets/usb-camera.svg" alt="USB接続のカメラ"><figcaption>USBカメラ</figcaption></figure>
          </div>
          <div class="cameraHelp">
            <strong id="pc-hint">外部カメラの映像を待っています</strong>
            <p>PCのカメラで車体と周囲を確認できます。<br>音声は取り込みません。</p>
          </div>
        </div>
        <video id="pc-image" class="camera-media" muted playsinline hidden aria-label="外部カメラの映像"></video>
      </div>
    </div>
    <component :is="センサーパネル" :機能="機能" :操作="操作" />
  </section>
</template>
