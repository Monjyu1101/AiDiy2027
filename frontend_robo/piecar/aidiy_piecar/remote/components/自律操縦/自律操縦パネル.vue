<!-- COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1".
Commercial use requires prior written consent from all copyright holders.
See LICENSE for full terms. Thank you for keeping the rules.
https://github.com/monjyu1101/AiDiy2027 -->
<script setup>
import './自律操縦.css'
defineProps({ 自律: Object, 操作: Object })
</script>

<template>
  <section class="pilot-options" id="pilot-options" aria-labelledby="pilot-title">
    <div class="row">
      <h2 id="pilot-title"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="2.5"/><path d="M2.5 11q3-1.6 7.5 0m4 0q4.5-1.6 7.5 0M12 14.5v7M3 14q6 0 6.5 7M21 14q-6 0-6.5 7"/></svg>自律操縦</h2>
      <label class="check-control" id="pilot-label" :title="自律.説明">
        <input type="checkbox" id="pilot" aria-labelledby="pilot-title pilot-label" :title="自律.説明"
          v-model="自律.有効" :disabled="自律.変更不可" @change="操作.自律切替">
        有効にする
      </label>
      <label class="check-control" id="repeat-label" :hidden="!自律.反復表示" title="実行中の指令、なければ次のテキスト指令を粘り強く続けます。音声もOpenAIへ送り、明確な操縦指令は一度だけ優先します。緊急時は停止ボタンかEsc。">
        <input type="checkbox" id="pilot-repeat" v-model="自律.反復" :disabled="自律.反復不可" @change="操作.反復切替">反復継続
      </label>
      <button id="pilot-start" type="button" :hidden="自律.開始非表示" :disabled="自律.開始不可" @click="操作.自律開始">開始</button>
      <span id="pilot-state" class="state" role="status" :hidden="自律.状態非表示" :title="自律.状態説明">{{ 自律.状態 }}</span>
    </div>
    <div class="pilot-settings">
      <div class="image-options" role="group" aria-labelledby="image-mode-label">
        <span id="image-mode-label">画像解析</span>
        <label class="check-control" id="follow-label" title="顔の方向に車体を向け、距離を測りながら近づきます。顔を見失うと探索・巡回します">
          <input type="checkbox" id="follow" v-model="自律.顔追従" :disabled="自律.画像変更不可" @change="操作.画像切替($event, 'follow')">顔追従
        </label>
        <label class="check-control" id="gesture-label" title="PCで指差しを解析します。左右で距離計を向け、上で微速後退、下で微速前進します">
          <input type="checkbox" id="gesture" v-model="自律.ジェスチャー" :disabled="自律.画像変更不可" @change="操作.画像切替($event, 'gesture')">ジェスチャー操作
        </label>
      </div>
      <div class="audio-options" role="group" aria-labelledby="audio-mode-label">
        <span id="audio-mode-label">音声解析</span>
        <label class="check-control" title="AIへの音声入力を止めます。オウム返しとPC再生は切り替わりません">
          <input type="radio" id="audio-off" name="audio-mode" value="オフ"
            v-model="自律.音声" :disabled="自律.音声変更不可" @change="操作.音声切替">オフ
        </label>
        <label class="check-control" id="audio-autonomy-label" :title="自律.音声説明">
          <input type="radio" id="audio-autonomy" name="audio-mode" value="AI自律"
            v-model="自律.音声" :disabled="自律.AI変更不可" @change="操作.音声切替" aria-describedby="audio-note">AI自律(OpenAI)
        </label>
        <span id="audio-note" role="status" :title="自律.音声案内">{{ 自律.音声案内 }}</span>
      </div>
    </div>
  </section>
</template>
