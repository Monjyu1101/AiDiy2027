// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
export const 用紙サイズ一覧 = ['A4', 'A5', 'B5'] as const;
export type 用紙サイズ = typeof 用紙サイズ一覧[number];
export const 既定用紙サイズ: 用紙サイズ = 'A4';
export const 用紙サイズ表示 = (value: 用紙サイズ) => value === 'B5' ? 'B5縦（JIS）' : value + '縦';
