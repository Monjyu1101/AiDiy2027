// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import axios from 'axios';
import apiClient from '@/api/client';

export type 税率マスタ = 'M税率区分' | 'M税率設定';
export interface 管理項目 {
  有効: boolean;
  登録日時: string;
  登録利用者ID: string;
  登録利用者名: string | null;
  登録端末ID: string;
  更新日時: string;
  更新利用者ID: string;
  更新利用者名: string | null;
  更新端末ID: string;
}
export interface 税率区分行 extends 管理項目 {
  税率区分ID: number;
  税率区分名: string;
  税率区分備考: string | null;
}
export interface 税率明細 { 税率区分ID: number; 税率: string }
export interface 税率設定行 extends 管理項目 { 税率適用日付: string; 明細: 税率明細[] }
export interface 一覧結果<T> { items: T[]; total: number; limit: number | null }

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


export async function 税率区分名を取得() {
  const { data } = await 税率API<一覧結果<税率区分行>>('M税率区分', '一覧', { 無効も表示: true });
  return Object.fromEntries(data.items.map(item => [item.税率区分ID, item.税率区分名]));
}

export function 税率区分表示(id: number | null, name?: string | null) {
  if (id == null) return '';
  return name ? `${id} : ${name}` : String(id);
}
