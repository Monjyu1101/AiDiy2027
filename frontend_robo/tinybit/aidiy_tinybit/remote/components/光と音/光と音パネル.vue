<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './光と音.css'
import { ref } from 'vue'

defineProps({ 接続済み: Boolean, 表示: Object, 操作: Object })
const dialog = ref()
defineExpose({ dialog })

const 文章 = ref('')
const 文字 = ref('HELLO!')
const 効果音 = [[1, 'ピッ'], [2, '音階'], [3, '警告'], [0, '消音']]
const 絵柄 = {笑顔:'0000001010000001000101110',泣き顔:'0000001010000000111010001',ハート:'0101011111111110111000100',空白:'0'.repeat(25)}
const 絵 = ref(parseInt(絵柄.笑顔, 2))
</script>

<template>
  <dialog id="effects" ref="dialog" @close="操作.閉じる" aria-labelledby="fxTitle">
    <div class="row"><h2 id="fxTitle">光と音</h2><div><button id="effectsStop" :disabled="!接続済み" @click="操作.停止">車体を停止</button> <button id="effectsClose" @click="dialog.close()">閉じる</button></div></div>
    <p>前照灯は Bluetooth 接続中、白く点灯します。ここでは車体の RGB LED と本体表示を設定します。</p>
    <details id="voicePanel">
      <summary>本体でしゃべる　<span>AiDiy 男性音声・音声ファイル</span></summary>
      <fieldset id="voiceInput" :disabled="表示.音声処理中">
        <div class="fxLine">
          <button v-for="(名前, i) in ['起動', '接続', '切断', 'おっと']" :key="名前"
            :data-voice="i + 1" @click="操作.話す(i + 1)">{{ 名前 }}</button>
          <button id="voiceFile" @click="操作.話す(null)">WAV・MP3 を選んで再生</button>
        </div>
        <div class="fxLine"><input id="speech" v-model="文章" aria-label="読み上げる文章" placeholder="こんにちは" maxlength="40">
          <button id="voiceSend" @click="操作.話す(文章.trim())">合成して再生</button></div>
      </fieldset>
      <small>最長 4 秒。合成時のみ文章を Microsoft Edge の音声サービスに送信します。40 文字まで。</small>
      <div class="fxLine"><output id="voiceState" aria-live="polite">{{ 表示.音声状態 }}</output><button id="voiceStop" @click="操作.音声中止">音声と車体を停止</button></div>
    </details>
    <div class="fxColumns">
      <div>
        <h3>ウィンカー・車体の色</h3>
        <div class="fxLine"><label for="mode">光り方</label><select id="mode" v-model="表示.モード">
          <option>連動</option><option>左点滅</option><option>右点滅</option><option>ハザード</option>
          <option>両側</option><option>左</option><option>右</option><option>消灯</option>
        </select><input id="tint" type="color" v-model="表示.色" aria-label="LED の色"></div>
        <label class="fxLine">明るさ<input id="level" type="range" min="0" max="100" v-model.number="表示.明るさ"><output id="levelOut">{{ 表示.明るさ }}%</output></label>
        <label class="fxLine">点滅間隔<input id="period" type="range" min="100" max="2000" step="100" v-model.number="表示.間隔"><output id="periodOut">{{ (表示.間隔 / 1000).toFixed(1) }} 秒</output></label>
        <div class="fxLine"><label><input type="checkbox" id="swap" :checked="表示.反転" @change="操作.反転"> 左右を反転</label><button id="sendLed" @click="操作.照明">照明を反映</button></div>
        <h3>効果音</h3>
        <div class="fxLine">
          <button v-for="[番号, 名前] in 効果音" :key="番号" :data-tone="番号"
            @click="操作.送信({ 種類: '効果音', 番号 })">{{ 名前 }}</button>
        </div>
        <h3>距離警告</h3>
        <div class="fxLine"><label>前方 <input id="warnCm" type="number" min="0" max="99" v-model.number="表示.警告距離"> cm 以内</label><label><input id="warnSound" v-model="表示.警告音" type="checkbox"> 音も鳴らす</label></div>
        <div class="fxLine"><span>0 で警告解除・退避は 2 cm 固定</span><button id="sendWarn" @click="操作.距離警告">設定</button></div>
      </div>
      <div>
        <h3>5 × 5 マトリックス</h3>
        <div class="fxLine">
          <div id="dots" role="group" aria-label="ドット絵を編集">
            <button v-for="n in 25" :key="n" :aria-pressed="!!(絵 & (1 << (25 - n)))"
              :aria-label="Math.ceil(n / 5) + ' 行 ' + ((n - 1) % 5 + 1) + ' 列'"
              @click="絵 ^= 1 << (25 - n)"></button>
          </div>
          <div class="presets">
            <button v-for="(点, 名前) in 絵柄" :key="名前" :data-face="名前"
              @click="絵 = parseInt(点, 2)">{{ 名前 === '空白' ? '白紙' : 名前 }}</button>
          </div>
        </div>
        <div class="fxLine"><button id="sendDots" @click="操作.送信({ 種類: '絵', 点: 絵 })">絵を表示</button><button id="autoDots" @click="操作.送信({ 種類: '表示連動' })">操縦表示に戻す</button></div>
        <h3>文字を一度流す</h3>
        <div class="fxLine"><input id="marquee" v-model="文字" maxlength="16" aria-label="表示する文字" spellcheck="false"><button id="sendText" @click="操作.送信({ 種類: '文字', 文字 })">流す</button></div>
        <small>半角英数字・空白・! ? - . のみ、16 文字まで</small>
      </div>
    </div>
    <div class="fxLine fxBottom"><span id="fxResult" role="status">{{ 表示.結果 }}</span><button id="resetFx" @click="操作.送信({ 種類: '連動に戻す' })">光・表示・音を初期化</button></div>
  </dialog>
</template>
