// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.

const formatter = new Intl.NumberFormat('ja-JP');
export const 最大明細金額 = 9_999_999_999_999_999n;

export function 金額最小単位(value: unknown): bigint | null {
  const text = String(value ?? '').normalize('NFKC').trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
}

export function 単価最小単位(value: string): bigint | null {
  const units = 金額最小単位(value || '0');
  return units !== null && units <= 99_999_999_999_999n ? units : null;
}

export function 金額文字列(units: bigint): string {
  return `${units / 100n}.${String(units % 100n).padStart(2, '0')}`;
}

export function 金額書式(units: bigint): string {
  return `${formatter.format(units / 100n)}.${String(units % 100n).padStart(2, '0')}`;
}

export function 金額表示(value: unknown): string {
  const units = 金額最小単位(value);
  return units === null ? '' : 金額書式(units);
}

export function 明細金額(数量: string, 単価: string): bigint | null {
  const price = 単価最小単位(単価);
  return price !== null && /^\d+$/.test(数量) && Number.isSafeInteger(Number(数量)) && Number(数量) > 0
    ? BigInt(数量) * price : null;
}
