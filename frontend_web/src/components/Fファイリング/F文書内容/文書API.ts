// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import axios from 'axios';
import apiClient from '../../../api/client';
import { qConfirm } from '../../../utils/qAlert';
import type { 用紙サイズ } from '../用紙サイズ';

export type 保守情報 = Partial<Record<
  '登録日時' | '登録利用者ID' | '登録利用者名' | '登録端末ID' |
  '更新日時' | '更新利用者ID' | '更新利用者名' | '更新端末ID', string | null
>>;

export const 必須項目欄 = [
  ['文書日付', '日付'], ['タイトル', 'タイトル'], ['取引先ID', '取引先ID'], ['取引先名', '取引先名'],
  ['金額', '金額'], ['伝票番号', '伝票番号'], ['備考', '備考'],
] as const;
export type 必須項目設定 = Record<(typeof 必須項目欄)[number][0], boolean>;
export const 新規分類の必須項目 = (): 必須項目設定 => ({
  文書日付: true, タイトル: true, 取引先ID: false, 取引先名: false,
  金額: false, 伝票番号: false, 備考: false,
});
export type 文書分類 = 保守情報 & { 文書分類ID: string; 文書分類名: string; 有効: boolean; プリンター: string | null; 必須項目: 必須項目設定 };
export async function 文書分類操作<T>(操作: '一覧' | '取得' | '登録' | '変更', body: object, signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; message: string; data: T }>(
    '/core/F文書分類/' + 操作, body, { signal });
  if (data.status !== 'OK') throw new Error(data.message || '処理に失敗しました。');
  return data.data;
}
export async function プリンター候補(signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; message: string; data: string[] }>(
    '/core/F文書印刷/プリンター', {}, { signal });
  if (data.status !== 'OK') throw new Error(data.message || 'Coreホストのプリンターを取得できません。');
  return data.data;
}
export const 最大ファイル = 10 * 1024 * 1024;

export type 取引先候補 = { 取引先ID: string; 取引先名: string; 有効: boolean };
export async function 取引先候補取得(signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; message: string; data: { items: 取引先候補[] } }>(
    '/apps/M取引先/一覧', {}, { signal },
  );
  if (data.status !== 'OK' || !Array.isArray(data.data?.items)) throw new Error('取引先一覧を取得できませんでした。');
  return data.data.items.filter(row => row.有効);
}

export interface 文書項目 {
  用紙サイズ?: 用紙サイズ | null; 文書分類ID: string; 文書日付: string; タイトル: string; 取引先ID?: string | null; 取引先名: string; 伝票番号: string; 金額: number | null; 備考: string;
}
export interface 文書 extends 文書項目, 保守情報 {
  原本ファイル名?: string;
  旧版?: boolean;
  採番ID?: string | null; 伝票キー?: string | null; 文書ID: string; 文書伝票ID: string; 文書束ID: string; 文書分類名: string; 分類プリンター?: string | null; ファイル名: string; バイト数: number; 有効: boolean; 印刷確認日時: string | null; 登録日時: string; 更新日時: string;
}
export type 更新情報 = { 件数: number; 最終更新日時: string | null };
export const 変更あり = (before: 更新情報 | undefined, after: 更新情報) =>
  !before || before.件数 !== after.件数 || before.最終更新日時 !== after.最終更新日時;
export interface 一覧結果 { items: 文書[]; total: number; total_all?: number; limit: number; ページ: number; 更新情報?: 更新情報; 文書分類候補?: 文書分類[] }

export async function 文書操作<T>(操作: '一覧' | '取得' | '登録' | '変更' | '削除' | '更新確認' | '印刷確認' | '解析設定' | 'AI解析' | '取込' | '取込取消', body: object, signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; message: string; data: T }>(
    '/core/F文書内容/' + 操作, body, { signal },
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

export function 原本取得(文書ID: string, signal?: AbortSignal) {
  return apiClient.post<Blob>('/core/F文書内容/ファイル', { 文書ID }, { responseType: 'blob', signal });
}

export async function 文書ダウンロード(row: Pick<文書, '文書ID' | 'ファイル名'>, signal?: AbortSignal) {
  const { data, headers } = await 原本取得(row.文書ID, signal);
  if (signal?.aborted || !(data instanceof Blob)) return;
  const filename = /filename\*=UTF-8''([^;]+)/i.exec(headers['content-disposition'] ?? '')?.[1];
  const downloadName = filename ? decodeURIComponent(filename) : row.ファイル名;
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = downloadName;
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
    const { data } = await 原本取得(文書ID, signal);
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

export async function 初回印刷登録(文書ID: string, signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; message: string }>(
    '/core/F文書印刷/初回登録', { 文書ID }, { signal },
  );
  if (data.status !== 'OK') throw new Error(data.message || '印刷依頼を登録できませんでした。');
}

export async function 印刷済を記録(row: Pick<文書, '文書ID' | 'タイトル'>, signal?: AbortSignal) {
  const confirmed = await qConfirm(`「${row.タイトル}」を実際に印刷できたことを確認し、印刷済みとして記録しますか？`);
  if (!confirmed || signal?.aborted) return undefined;
  return 文書操作<文書>('印刷確認', { 文書ID: row.文書ID }, signal);
}

export type 解析候補 = Pick<文書項目, '金額'> & {
  タイトル: string | null; 備考: string | null;
  文書分類ID: string | null; 文書日付: string | null; 取引先名: string | null; 伝票番号: string | null;
};
type 解析形式 = 'jpeg' | 'pdf' | 'text';
export function 解析形式判定(file: Pick<File, 'name' | 'type'>): 解析形式 | null {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return 'pdf';
  if (['text/plain', 'text/csv', 'text/markdown', 'text/tab-separated-values'].includes(file.type)
      || /\.(txt|csv|tsv|md)$/i.test(file.name)) return 'text';
  if (/^image\/(jpeg|png|webp|bmp|gif|heic|heif)$/.test(file.type)
      || /\.(jpg|jpeg|png|webp|bmp|gif|heic|heif)$/i.test(file.name)) return 'jpeg';
  return null;
}

async function 解析JPEG(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try { await img.decode(); }
    catch { throw new Error('画像を開けません。JPEGまたはPNGを選び直してください。'); }
    if (!img.naturalWidth || !img.naturalHeight || img.naturalWidth * img.naturalHeight > 40_000_000) {
      throw new Error('画像の解像度が大きすぎます。');
    }
    const scale = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('解析用画像を作成できません。');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('解析用画像を作成できません。')), 'image/jpeg', .87));
    return new File([jpeg], 'analysis.jpg', { type: 'image/jpeg' });
  } finally { URL.revokeObjectURL(url); }
}

export async function AI文書解析(file: File, モデル: string, signal?: AbortSignal) {
  const 形式 = 解析形式判定(file);
  if (!形式) throw new Error('AI解析は画像・PDF・テキスト（CSV/TSVを含む）に対応しています。');
  const source = 形式 === 'jpeg' ? await 解析JPEG(file) : file;
  if (signal?.aborted) return;
  const ファイル内容 = await ファイルを読む(source);
  if (signal?.aborted) return;
  return 文書操作<解析候補>('AI解析', { 形式, モデル, ファイル内容 }, signal);
}
