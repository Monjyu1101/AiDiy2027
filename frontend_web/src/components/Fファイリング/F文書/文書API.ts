// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import axios from 'axios';
import apiClient from '../../../api/client';
import { qConfirm } from '../../../utils/qAlert';

export const 分類候補 = ['開発資料', '領収書', 'その他', '売上伝票'] as const;
export type 文書分類 = typeof 分類候補[number];
export const 最大ファイル = 10 * 1024 * 1024;

export interface 文書項目 {
  分類: 文書分類; 文書日付: string; タイトル: string; 取引先: string; 金額: number | null; 備考: string;
}
export interface 文書 extends 文書項目 {
  文書ID: string; ファイル名: string; バイト数: number; 有効: boolean; 印刷確認日時: string | null; 登録日時: string; 更新日時: string;
}
export type 更新情報 = { 件数: number; 最終更新日時: string | null };
export const 変更あり = (before: 更新情報 | undefined, after: 更新情報) =>
  !before || before.件数 !== after.件数 || before.最終更新日時 !== after.最終更新日時;
export interface 一覧結果 { items: 文書[]; total: number; limit: number; ページ: number; 更新情報?: 更新情報 }

export async function 文書操作<T>(操作: '一覧' | '取得' | '登録' | '変更' | '更新確認' | '印刷確認', body: object, signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; message: string; data: T }>(
    '/core/F文書/' + 操作, body, { signal },
  );
  if (data.status !== 'OK') throw new Error(data.message || '処理に失敗しました。');
  return data.data;
}

export function 文書エラー(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    return typeof detail === 'string' ? detail : fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

export function ファイルを読む(file: File): Promise<string> {
  if (file.size === 0 || file.size > 最大ファイル) return Promise.reject(new Error('ファイルは1バイト〜10 MiBまでです。'));
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ファイルを読み込めませんでした。'));
    reader.onload = () => {
      const data = reader.result;
      const comma = typeof data === 'string' ? data.indexOf(',') : -1;
      if (typeof data !== 'string' || comma < 0) reject(new Error('ファイルを読み込めませんでした。'));
      else resolve(data.slice(comma + 1));
    };
    reader.readAsDataURL(file);
  });
}

export async function 文書ダウンロード(row: Pick<文書, '文書ID' | 'ファイル名'>, signal?: AbortSignal) {
  const { data } = await apiClient.post<Blob>('/core/F文書/ファイル', { 文書ID: row.文書ID }, { responseType: 'blob', signal });
  if (signal?.aborted || !(data instanceof Blob)) return;
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = row.ファイル名;
  document.body.appendChild(link);
  try { link.click(); }
  finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
}


// 手元のブラウザーで印刷する。Coreの印刷キューへは登録しない。
export async function ブラウザーでPDFを開く(文書ID: string, signal?: AbortSignal) {
  const tab = window.open('about:blank', '_blank');
  if (!tab) throw new Error('新しいタブを開けません。ポップアップを許可するか、PDFをダウンロードしてください。');
  let url: string | undefined;
  try {
    tab.opener = null;
    const { data } = await apiClient.post<Blob>('/core/F文書/ファイル', { 文書ID }, { responseType: 'blob', signal });
    if (signal?.aborted || tab.closed) { if (!tab.closed) tab.close(); return false; }
    if (!(data instanceof Blob) || data.size > 最大ファイル || await data.slice(0, 5).text() !== '%PDF-') {
      throw new Error('原本をPDFとして開けません。');
    }
    if (signal?.aborted || tab.closed) { if (!tab.closed) tab.close(); return false; }
    url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
    tab.location.replace(url);
    const disposable = url;
    window.setTimeout(() => URL.revokeObjectURL(disposable), 5 * 60 * 1000);
    return true;
  } catch (error) {
    if (url) URL.revokeObjectURL(url);
    if (!tab.closed) tab.close();
    throw error;
  }
}

export const 手動印刷可 = (row: Pick<文書, '有効' | 'ファイル名'>) => row.有効 && /\.pdf$/i.test(row.ファイル名);

export async function 印刷済を記録(row: Pick<文書, '文書ID' | 'タイトル'>, signal?: AbortSignal) {
  const confirmed = await qConfirm(`「${row.タイトル}」を実際に印刷できたことを確認し、印刷済みとして記録しますか？`);
  if (!confirmed || signal?.aborted) return undefined;
  return 文書操作<文書>('印刷確認', { 文書ID: row.文書ID }, signal);
}
