<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './テキスト入力.css'
import { nextTick, ref } from 'vue'

defineProps({ 指令: Object, 操作: Object })
const 入力欄 = ref()
function 選択() {
  nextTick(() => {
    if (!入力欄.value) return
    入力欄.value.focus({ preventScroll: true })
    入力欄.value.select()
  })
}
defineExpose({ 入力欄, 選択 })
</script>

<template>
  <section class="text-panel" aria-labelledby="text-title">
    <div class="row">
      <h2 id="text-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-6 4zM7 8h10M7 12h6"/></svg>テキスト入力</h2>
      <span id="prompt-shortcut" :hidden="!指令.例文表示"><kbd>Tab</kbd> で例文を送信</span>
      <span id="repeat-note" :hidden="!指令.反復表示">{{ 指令.反復案内 }}</span>
      <label id="pilot-target" for="pilot-input">{{ 指令.入力不可 ? 'Wi-Fi Direct 専用' : 'OpenAI' }}</label>
    </div>
    <div class="pilot-text">
      <textarea id="pilot-input" rows="3" maxlength="200" autocomplete="off" spellcheck="false"
        ref="入力欄" v-model="指令.本文" :placeholder="指令.入力例" :disabled="指令.入力不可" :title="指令.説明"
        :aria-keyshortcuts="指令.例文表示 ? 'Tab' : null" :aria-describedby="指令.例文表示 ? 'prompt-shortcut' : null"
        @focus="入力欄.select()" @input="操作.更新" @keydown="操作.キー操作"></textarea>
      <div class="pilot-submit"><button type="button" id="pilot-send" :disabled="指令.送信不可" @click="操作.送信">{{ 指令.送信表示 }}</button>
        <span>改行<br>Shift+Enter</span></div>
    </div>
    <div class="pilot-feedback">
      <output id="pilot-answer" for="pilot-input" aria-live="polite" :hidden="!指令.返答" :title="指令.返答">{{ 指令.返答 }}</output>
      <div class="codex-actions">
        <span id="codex-busy" role="status" :hidden="!指令.処理中">Codex 処理中</span>
        <button type="button" id="codex-review" :hidden="!指令.変更案あり" :disabled="指令.確認不可" @click="操作.確認">変更案を確認</button>
      </div>
    </div>
  </section>
</template>
