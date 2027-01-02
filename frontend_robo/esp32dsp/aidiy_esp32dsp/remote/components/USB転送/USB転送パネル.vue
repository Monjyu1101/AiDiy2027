<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './USB転送.css'
defineProps({ usb: Object, 操作: Object })
</script>

<template>
  <section class="usb-bar" id="usb-bar" aria-label="USBで本体をセットアップ">
    <div class="usb-info">
      <div class="usb-heading"><h2>USB 接続</h2><span class="state" id="usb-status" role="status" :data-state="usb.状態">{{ usb.見出し }}</span>
        <progress id="usb-progress" :hidden="usb.進捗 == null" max="1" :value="usb.進捗 ?? 0" :aria-valuetext="usb.見出し" aria-label="USB転送の進捗"></progress>
      </div>
      <p id="usb-note" aria-live="polite" :title="usb.説明">{{ usb.説明 }}</p>
    </div>
    <select id="usb-port" aria-label="転送先のUSBポート" :hidden="usb.一覧.length < 2"
      :value="usb.ポート" :disabled="usb.転送中 || usb.取得中" @change="操作.選択($event.target.value)">
      <option v-if="usb.一覧.length > 1" disabled value="">COMを選択</option>
      <option v-for="port in usb.一覧" :key="port" :value="port">{{ port }}</option>
    </select>
    <button type="button" id="usb-refresh" :disabled="usb.転送中 || usb.取得中" @click="操作.再確認" aria-label="USBを再確認" title="USBを再確認">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 1 0 0 5M20 4v6h-6"/></svg>
    </button>
    <button type="button" id="transfer" :disabled="usb.転送不可" :title="usb.転送説明" @click="操作.転送">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>プログラム転送
    </button>
  </section>
</template>
