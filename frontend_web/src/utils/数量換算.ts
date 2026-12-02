// 約分せず、入力された分子・分母をそのまま数量の単位とする。
export function 相手数量(value: string, 分子: number | null, 分母: number | null, reverse = false): string {
  if (!/^\d{1,16}$/.test(value) || !分子 || !分母) return ''
  const max = BigInt(Number.MAX_SAFE_INTEGER)
  const qty = BigInt(value)
  const 入力単位 = BigInt(reverse ? 分子 : 分母)
  const 出力単位 = BigInt(reverse ? 分母 : 分子)
  if (qty <= 0n || qty > max || qty % 入力単位 !== 0n) return ''
  const converted = qty / 入力単位 * 出力単位
  return converted <= max ? String(converted) : ''
}
