<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './センサー.css'
defineProps({ 機能: Object, 操作: Object })
</script>

<template>
  <dl class="sensors" aria-label="車体センサー">
    <div class="sonar">
      <dt><span title="車体の指令角度です。左が負、右が正です">センサ距離（<span id="sonar-angle">—</span>）</span>
        <button type="button" id="sonar-home" aria-label="センサーを正面の0度に戻す" title="正面に戻す" disabled>0°</button></dt>
      <dd>
        <button type="button" id="sonar-left" aria-label="センサーを左に10度" title="左へ10°" disabled>←</button>
        <span id="range" :class="{ warn: 機能.距離注意 }">{{ 機能.距離 }}</span>
        <button type="button" id="sonar-right" aria-label="センサーを右に10度" title="右へ10°" disabled>→</button>
      </dd>
    </div>
    <div title="左から右へ、1は黒、0は白、- は未取得"><dt>ライン（左→右）</dt><dd id="lines" :class="{ warn: 機能.ライン注意 }">{{ 機能.ライン }}</dd></div>
    <div><dt>操縦応答</dt><dd id="motion">{{ 機能.応答 }}</dd></div>
    <div class="audio-panel" id="audio-panel">
      <dt>
        <label class="check-control" id="speaker-label" :title="機能.再生説明">
          <input type="checkbox" id="speaker" v-model="機能.PC再生" :disabled="機能.再生不可"
            :class="{ warn: 機能.再生注意 }" :title="機能.再生説明" @change="操作.再生切替">
          PC再生<span id="speaker-mode">{{ 機能.再生表示 }}</span>
        </label>
      </dt>
      <dd title="赤は車載マイクの受信音、シアンは車体へ返した再生音">
        <canvas id="audio-graph" width="256" height="54" role="img" aria-label="車載マイクは赤、車体への再生音はシアン"></canvas>
      </dd>
    </div>
  </dl>
</template>
