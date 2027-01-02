<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './入力編集.css'
import { watch } from 'vue'
const props = defineProps({ 画面: Object, 操作: Object })
const 編集 = props.画面.編集

// 編集項目の変更だけでプレビューを再合成する。転送進捗の更新では再描画しない。
watch(編集, () => { if (props.画面.編集可能) props.操作.更新() })
function 画像選択(event) {
  const file = event.target.files[0]
  event.target.value = ''
  return props.操作.背景選択(file)
}
</script>

<template>
  <div class="edit-fields" id="editor-controls" :inert="!画面.編集可能">
    <div class="text-settings">
      <div class="row"><label class="field-label" for="message">表示テキスト</label><span id="text-count">{{ 編集.テキスト.length }} / 240</span></div>
      <textarea id="message" v-model="編集.テキスト" rows="3" maxlength="240" spellcheck="false" placeholder="入力した文字を画面中央に表示"></textarea>
      <div class="type-row">
        <label for="typeface">書体</label>
        <select id="typeface" v-model="編集.書体">
          <option value="0">BIZ UDゴシック</option>
          <option value="1">BIZ UD明朝</option>
          <option value="2">Zen 丸ゴシック</option>
        </select>
        <span id="payload" :data-fast="画面.高速文字" :title="画面.送信説明">{{ 画面.送信量 }}</span>
      </div>
      <p class="fit-note" id="fit-note">{{ 画面.収まり }}</p>
    </div>
    <div class="appearance">
      <span id="orientation-label">画面の向き</span>
      <div class="orientation" role="radiogroup" aria-labelledby="orientation-label">
        <label><input type="radio" name="orientation" value="landscape" v-model="編集.向き"><span>横表示</span></label>
        <label><input type="radio" name="orientation" value="portrait" v-model="編集.向き"><span>縦表示</span></label>
      </div>
      <label for="font-size">文字サイズ</label>
      <div class="font-control"><input type="number" id="font-size" min="12" max="96" step="1" v-model.number="編集.文字サイズ" @change="操作.文字サイズを確定"> px</div>
      <div class="field-label" id="image-label">背景画像</div>
      <div class="image-actions">
        <label class="file-choose"><input id="image" @change="画像選択" aria-labelledby="image-label" type="file" accept="image/png,image/jpeg,image/webp"><span>選択</span></label>
        <button type="button" id="clear-image" :disabled="画面.背景解除不可" @click="操作.背景解除">解除</button>
        <span class="file-name" id="image-name" :title="画面.画像説明">{{ 画面.画像名 }}</span>
      </div>
      <span>配色</span>
      <div class="colors">
        <label><input type="color" id="background" v-model="編集.背景色" :disabled="画面.背景色固定">背景色</label>
        <label><input type="color" id="foreground" v-model="編集.文字色">文字色</label>
      </div>
    </div>
  </div>
</template>
