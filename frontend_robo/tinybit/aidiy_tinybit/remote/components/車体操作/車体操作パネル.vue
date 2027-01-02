<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './車体操作.css'
import { ref, watch } from 'vue'
import 方向ボタン from './方向ボタン.vue'

const props = defineProps({ 画面: Object, 操作: Object })
const 案内 = ref()
watch(() => props.画面.接続案内, () => { 案内.value.scrollTop = 0 })
</script>

<template>
  <section class="controller" aria-label="車体操作">
    <div class="row"><h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6l13 11-6 5V2l6 5L5 18"/></svg>車体操作</h2><span class="state" id="carState" role="status" :class="{ live: 画面.接続済み }">{{ 画面.接続状態 }}</span></div>
    <div class="connection">
      <div class="connect-options">
        <label><input type="radio" name="transport" id="connect-bt" value="BT" checked disabled>Bluetooth</label>
        <button type="button" class="primary" id="connect" :disabled="画面.切断中 || 画面.転送中"
            :class="{ active: 画面.接続済み }" @click="操作.接続切替"><span>{{ 画面.接続操作 }}</span></button>
      </div>
      <div class="connection-detail">
        <div id="status" ref="案内" role="status" aria-live="polite" tabindex="0" :hidden="画面.接続済み"
            :title="画面.接続案内" :class="{ error: 画面.接続エラー }">{{ 画面.接続案内 }}</div>
        <button type="button" id="initialize" :hidden="!画面.接続済み" :disabled="画面.初期化不可" @click="操作.初期化">車体リセット</button>
      </div>
    </div>
    <div class="speed" title="微速を選ぶと全方向が微速です。低速以上では前進以外は低速です。">
      <span>前進速度</span>
      <div>
        <button v-for="(名前, i) in ['微速', '低速', '中速', '高速']" :key="名前" :data-speed="i"
          :title="画面.速度[i]?.説明" :data-percent="画面.速度[i]?.出力" :aria-pressed="画面.速さ === String(i)"
          :disabled="!画面.接続済み || 画面.ログ.取得中" @click="操作.速度切替(String(i))">{{ 名前 }}</button>
      </div>
    </div>
    <div class="pad" role="group" aria-label="方向と停止">
      <component :is="方向ボタン" 方向="SL" パス="M5 10a8 8 0 1 1 2 8M5 4v6h6" 名前="左回転" キー="Q" :画面="画面" :押下="操作.押下" />
      <component :is="方向ボタン" 方向="F" パス="M12 20V4M5 11l7-7 7 7" 名前="前進" キー="↑" :画面="画面" :押下="操作.押下" />
      <component :is="方向ボタン" 方向="SR" パス="M19 10a8 8 0 1 0-2 8M19 4v6h-6" 名前="右回転" キー="E" :画面="画面" :押下="操作.押下" />
      <component :is="方向ボタン" 方向="L" パス="M20 12H4l7-7M4 12l7 7" 名前="左折" キー="←" :画面="画面" :押下="操作.押下" />
      <button data-dir="0" :disabled="!画面.接続済み" @click="操作.停止(true)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z"/></svg>停止</button>
      <component :is="方向ボタン" 方向="R" パス="M4 12h16l-7-7M20 12l-7 7" 名前="右折" キー="→" :画面="画面" :押下="操作.押下" />
      <button id="effectsOpen" :disabled="!画面.接続済み || !!画面.操縦" @click="操作.光と音.開く"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h16M9 5v6M15 13v6"/></svg>光と音</button>
      <component :is="方向ボタン" 方向="B" パス="M12 4v16l-7-7M12 20l7-7" 名前="後退" キー="↓" :画面="画面" :押下="操作.押下" />
      <button id="hazard" :disabled="!画面.接続済み || !!画面.操縦" :aria-pressed="画面.演出.ハザード" @click="操作.光と音.ハザード"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20ZM12 9v5m0 2v1"/></svg>ハザード</button>
    </div>
    <div class="keys"><span id="drive-hint" role="status" :class="{ warn: 画面.操縦注意 }">{{ 画面.操縦案内 }}</span>離すと停止　<kbd>Esc</kbd> または <kbd>Space</kbd> で停止</div>
  </section>
</template>
