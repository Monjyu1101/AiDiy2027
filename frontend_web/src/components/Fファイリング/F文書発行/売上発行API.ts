// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
import apiClient from '../../../api/client';

export async function 売上発行登録(売上伝票ID: string, 印刷依頼: boolean) {
  const 依頼ID = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    value => value.toString(16).padStart(2, '0')).join('');
  const { data } = await apiClient.post<{ status: string; message: string; data: { 状態: string } }>(
    '/core/F文書発行/売上登録', { 売上伝票ID, 依頼ID, 印刷依頼 },
  );
  if (data.status !== 'OK') throw new Error(data.message || '発行依頼を登録できませんでした。');
  return data.data;
}

export async function 売上原本ID(売上伝票ID: string, signal?: AbortSignal) {
  const { data } = await apiClient.post<{ status: string; data: { 文書ID: string | null } }>(
    '/core/F文書印刷/売上原本', { 売上伝票ID }, { signal },
  );
  const id = data.status === 'OK' ? data.data?.文書ID : null;
  return id && /^[0-9a-f]{32}$/.test(id) ? id : '';
}
