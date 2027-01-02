<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './車体操作.css'
import 機器更新パネル from '../機器更新/機器更新パネル.vue'

defineProps({ 接続: Object, 機器: Object, 操作: Object })
const 方向 = [
  ['左回転', 'M5 10a8 8 0 1 1 2 8M5 4v6h6', 'Q'],
  ['前進', 'M12 20V4M5 11l7-7 7 7', '↑'],
  ['右回転', 'M19 10a8 8 0 1 0-2 8M19 4v6h-6', 'E'],
  ['左折', 'M20 12H4l7-7M4 12l7 7', '←'],
  ['停止', 'M6 6h12v12H6z', ''],
  ['右折', 'M4 12h16l-7-7M20 12l-7 7', '→'],
  ['後退', 'M12 4v16l-7-7M12 20l7-7', '↓'],
]
</script>

<template>
  <section class="controller" aria-label="車体操作">
    <div class="row">
      <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8a15 15 0 0 1 18 0M6 12a10 10 0 0 1 12 0M9 16a5 5 0 0 1 6 0M12 20h.01"/></svg>車体操作</h2>
      <button type="button" id="bt-settings" title="Windows の「Bluetooth とデバイス」を開きます" :hidden="接続.設定非表示" @click="操作.BT設定">BT 設定</button>
      <span id="session-state" class="state" role="status" :hidden="!接続.完了" :title="接続.状態">{{ 接続.状態 }}</span>
    </div>
    <div class="connection">
      <div class="connect-options">
        <div class="transport" role="radiogroup" aria-label="車体の接続方式">
          <label><input type="radio" name="transport" id="connect-bt" value="BT" :disabled="接続.方式固定" :checked="接続.BT" @change="操作.方式切替(true)">Bluetooth</label>
          <label><input type="radio" name="transport" id="connect-wifi" value="Wi-Fi" :disabled="接続.方式固定" :checked="!接続.BT" @change="操作.方式切替(false)">Wi-Fi Direct</label>
        </div>
        <button type="button" id="connect" class="primary" :disabled="接続.接続不可" @click="操作.接続">接続</button>
        <button type="button" id="disconnect" class="primary active" :disabled="!接続.接続不可" @click="操作.切断">{{ 接続.切断表示 }}</button>
      </div>
      <div class="connection-detail">
        <div id="status" :hidden="接続.完了" role="status" aria-live="polite" tabindex="0">{{ 接続.案内 }}</div>
        <button type="button" id="initialize" :hidden="!接続.完了" :disabled="接続.初期化不可" @click="操作.初期化">車体リセット</button>
      </div>
    </div>
    <div class="speed" title="微速を選ぶと全方向が微速です。低速以上では前進以外は低速です。">
      <span>前進速度</span>
      <div>
        <button v-for="(名前, i) in ['微速', '低速', '中速', '高速']" :key="名前" type="button"
          :disabled="接続.速度不可" :data-speed="i" :aria-pressed="接続.速度 === i"
          :title="接続.速度一覧[i]?.説明" :data-percent="接続.速度一覧[i]?.出力"
          @click="操作.速度切替($event, i)">{{ 名前 }}</button>
      </div>
    </div>
    <div class="pad" role="group" aria-label="方向と停止">
      <button v-for="[名前, パス, キー] in 方向" :key="名前" type="button" :data-dir="名前"
        :disabled="名前 === '停止' ? !接続.完了 : 接続.方向不可" :class="{ pressed: 接続.方向 === 名前 }"
        @click="名前 === '停止' && 操作.停止()">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="パス"/></svg>{{ 名前 }}<small v-if="キー">{{ キー }}</small>
      </button>
    </div>
    <component :is="機器更新パネル" :機器="機器" :操作="操作.機器" @停止="操作.停止('全体停止')" />
    <div class="keys"><span id="drive-hint" role="status" :title="接続.操縦案内" :class="{ warn: 接続.操縦注意 }">{{ 接続.操縦案内 }}</span>離すと停止　<kbd>Esc</kbd> <span id="stop-label">{{ 接続.BT使用中 ? '停止' : '全体停止' }}</span><span id="lock-label" :hidden="接続.BT使用中">　<kbd>Shift + Esc</kbd> 強制停止</span></div>
  </section>
</template>
