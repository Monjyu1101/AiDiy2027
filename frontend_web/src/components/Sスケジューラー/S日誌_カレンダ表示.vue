<!--
COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
-->
<script setup lang="ts">
import type { AxiosRequestConfig } from 'axios';
import MonthlyCalendar from './取引月カレンダ.vue';
import { エラー表示, 日誌操作, type 日誌カレンダ項目 } from '../Tトラン/T日誌/日誌API';

async function 取得(範囲: { 開始日付: string; 終了日付: string }, 通信: AxiosRequestConfig) {
  try {
    const rows = await 日誌操作<日誌カレンダ項目[]>('カレンダ集計', 範囲, 通信);
    return rows.map(row => ({
      日付: row.日誌日付, ラベル: row.プロジェクト || 'プロジェクト未指定', 件数: row.明細件数, 件数名: '明細',
    }));
  } catch (e) {
    throw new Error(エラー表示(e, '日誌の集計を取得できませんでした。'));
  }
}
</script>

<template>
  <MonthlyCalendar タイトル="S日誌_カレンダ表示" 対象名="日誌" 一覧名="T日誌一覧" :取得="取得" />
</template>
