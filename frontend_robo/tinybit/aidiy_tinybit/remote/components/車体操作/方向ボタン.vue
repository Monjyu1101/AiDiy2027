<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
defineProps({ 方向: String, 名前: String, キー: String, パス: String, 画面: Object, 押下: Object })
</script>

<template>
  <button :data-dir="方向" :disabled="!画面.接続済み" :class="{ pressed: 画面.方向 === 方向 }"
    @pointerdown="押下.pointerDown($event, 方向)" @lostpointercapture="押下.pointerEnd" @contextmenu.prevent>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="パス"/></svg>{{ 名前 }}<small>{{ キー }}</small>
  </button>
</template>
