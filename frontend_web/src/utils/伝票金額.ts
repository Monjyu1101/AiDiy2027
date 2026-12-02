// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.

const formatter = new Intl.NumberFormat('ja-JP');
export const 最大明細金額 = 99_999_999_999_999n;
const 最大単価 = 99_999_999_999_999n;

function 小数入力(value: unknown): RegExpExecArray | null {
  const text = String(value ?? '').normalize('NFKC').trim();
  return /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/.exec(text);
}

export function 単価最小単位(value: unknown): bigint | null {
  const match = 小数入力(value === '' ? '0' : value);
  if (!match || (match[2]?.length ?? 0) > 2) return null;
  const units = BigInt(match[1].replace(/,/g, '')) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
  return units <= 最大単価 ? units : null;
}

export function 円金額入力(value: unknown): bigint | null {
  const match = 小数入力(value);
  return match ? BigInt(match[1].replace(/,/g, '')) : null;
}

export function 単価文字列(units: bigint): string {
  return `${units / 100n}.${String(units % 100n).padStart(2, '0')}`;
}

export function 単価入力整形(value: string): string {
  const units = value.trim() ? 単価最小単位(value) : null;
  return units === null ? value : 単価文字列(units);
}

export function 単価表示(value: unknown): string {
  const units = value == null || value === '' ? null : 単価最小単位(value);
  return units === null ? '' : `${formatter.format(units / 100n)}.${String(units % 100n).padStart(2, '0')}`;
}

export function 金額書式(円: bigint): string {
  return formatter.format(円);
}

export function 金額表示(value: unknown): string {
  const 円 = 円金額入力(value);
  return 円 === null ? '' : 金額書式(円);
}

export function 明細金額(数量: string, 単価: string): bigint | null {
  const price = 単価最小単位(単価);
  return price !== null && /^\d+$/.test(数量) && Number.isSafeInteger(Number(数量)) && Number(数量) > 0
    ? BigInt(数量) * price / 100n : null;
}
