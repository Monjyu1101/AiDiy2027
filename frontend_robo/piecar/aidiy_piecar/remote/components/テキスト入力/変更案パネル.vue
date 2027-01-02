<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './変更案.css'
import { ref } from 'vue'

defineProps({ 指令: Object, 操作: Object })
const dialog = ref()
defineExpose({ dialog })
</script>

<template>
  <dialog id="codex-dialog" ref="dialog" @close="操作.閉じる" aria-labelledby="codex-title">
    <h2 id="codex-title">{{ 指令.見出し }}</h2>
    <p>選択した変更をPCのソースに保存します。車体には標準の機器更新または次回の接続で反映します。</p>
    <div class="codex-diff">
      <div><h3>変更前</h3><pre id="codex-before">{{ 指令.変更前 }}</pre></div>
      <div><h3>変更後</h3><pre id="codex-after">{{ 指令.変更後 }}</pre></div>
    </div>
    <p id="codex-note" role="status">{{ 指令.補足 }}</p>
    <div class="row">
      <button type="button" id="codex-close" autofocus @click="dialog.close()">閉じる</button>
      <button type="button" id="codex-discard" @click="操作.決定($event, false)">破棄</button>
      <button type="button" class="primary" id="codex-save" :disabled="指令.保存不可" @click="操作.決定($event, true)">PC に保存</button>
    </div>
  </dialog>
</template>
