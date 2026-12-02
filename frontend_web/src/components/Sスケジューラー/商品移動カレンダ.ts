// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import type { AxiosRequestConfig } from 'axios';
import apiClient from '../../api/client';

interface 商品移動集計 { 日付: string; 伝票件数: number; 明細件数: number }
const 件数書式 = new Intl.NumberFormat('ja-JP');

export async function 商品移動集計取得(種別: '入庫' | '出庫', 範囲: { 開始日付: string; 終了日付: string }, 通信?: AxiosRequestConfig) {
  const エラー文 = `商品${種別}の集計を取得できませんでした。`;
  const reply = await apiClient.post<{ status: string; message: string; data: 商品移動集計[] }>(
    `/apps/V商品${種別}/カレンダ集計`, 範囲, 通信,
  ).catch(() => { throw new Error(エラー文); });
  if (reply.data.status !== 'OK') throw new Error(reply.data.message || エラー文);
  return reply.data.data.map(row => ({
    日付: row.日付,
    集計表示: `${件数書式.format(row.伝票件数)}伝票、${件数書式.format(row.明細件数)}明細`,
  }));
}
