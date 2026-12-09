// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import axios from 'axios';
import apiClient from '@/api/client';

export type 税率マスタ = 'M税率区分' | 'M税率設定';
export interface 税率区分行 { 税率区分ID: number; 税率区分名: string }
export interface 税率明細 { 税率区分ID: number; 税率: string }
export interface 税率設定行 { 税率適用日付: string; 明細: 税率明細[] }
export interface 一覧結果<T> { items: T[]; total: number }

export async function 税率API<T>(master: 税率マスタ, op: string, body: object = {}) {
  const { data } = await apiClient.post<{ status: string; message: string; data: T }>(`/apps/${master}/${op}`, body);
  if (data.status !== 'OK') throw new Error(data.message);
  return data;
}

export function エラー表示(error: unknown) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) return detail.map(item => String(item?.msg ?? '')).join('　') || error.message;
  }
  return error instanceof Error ? error.message : '処理に失敗しました。';
}

export const 表示日付 = (value: string) => value.replace(/-/g, '/');
export const 半角URL = (value: string) => value.replace(/／/g, '/').replace(/？/g, '?').replace(/＆/g, '&').replace(/＝/g, '=');
