<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './機器更新.css'
defineProps({ 機器: Object, 操作: Object })
const emit = defineEmits(['停止'])
</script>

<template>
  <section id="module-panel" aria-labelledby="module-title" :hidden="!機器.表示中">
    <div class="row">
      <h2 id="module-title">機器の更新</h2>
      <button type="button" id="module-close" :disabled="機器.処理中" @click="操作.閉じる">操作に戻る</button>
    </div>
    <div class="module-info">
      <label for="module-device">更新する機器</label>
      <select id="module-device" v-model="機器.選択" :disabled="機器.処理中" @change="操作.確認">
        <option v-for="名前 in 機器.一覧" :key="名前" :value="名前">{{ 名前 }}</option>
      </select>
      <output id="module-version" aria-live="polite" :class="{ warn: 機器.注意 }">{{ 機器.版 }}</output>
      <p id="module-stats">{{ 機器.統計 }}</p>
      <p id="module-note" :class="{ warn: 機器.除去確認中 }">
        {{ 機器.除去確認中 ? '登録版と復旧用の旧版を除去し、車体アプリの処理に戻します。' : '送信した機器版は試験後に自動登録し、起動します。' }}
      </p>
    </div>
    <div class="module-actions">
      <button type="button" id="module-send" class="primary" :disabled="機器.送信不可" @click="操作.送信">
        {{ 機器.除去確認中 ? 'キャンセル' : '機器を更新' }}
      </button>
      <button type="button" id="module-remove" :disabled="機器.除去不可" @click="操作.除去">
        {{ 機器.除去確認中 ? '除去を確定' : 'カタログから除去' }}
      </button>
    </div>
    <button type="button" id="module-stop" @click="emit('停止')">
      {{ 機器.処理中 ? '更新を中止して全体停止' : '全体停止' }}
    </button>
  </section>
</template>
