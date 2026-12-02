<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
-->
<script setup lang="ts">
import type { AxiosRequestConfig } from 'axios';
import MonthlyCalendar from './取引月カレンダ.vue';
import { 商品移動集計取得 } from './商品移動カレンダ';

const 取得 = (範囲: { 開始日付: string; 終了日付: string }, 通信: AxiosRequestConfig) => 商品移動集計取得('売上', 範囲, 通信);
</script>

<template>
  <MonthlyCalendar タイトル="S商品売上_カレンダ表示" 対象名="商品売上" 一覧名="T商品売上一覧" :取得="取得" />
</template>
