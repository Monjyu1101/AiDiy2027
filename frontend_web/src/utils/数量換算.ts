// 換算係数を整数の千分率として扱い、両方向とも丸めない。
export function 換算係数千分率(value: string): bigint | null {
  const match = /^(\d{1,3})(?:\.(\d{1,3}))?$/.exec(value.normalize('NFKC').trim())
  if (!match) return null
  const scaled = BigInt(match[1]) * 1000n + BigInt((match[2] ?? '').padEnd(3, '0'))
  return scaled > 0n ? scaled : null
}

export function 相手数量(value: string, factor: string, reverse = false): string {
  if (!/^\d+$/.test(value) || value.length > 16) return ''
  const qty = BigInt(value)
  const rate = 換算係数千分率(factor)
  const max = BigInt(Number.MAX_SAFE_INTEGER)
  if (rate === null || qty <= 0n || qty > max) return ''
  const numerator = qty * (reverse ? 1000n : rate)
  const denominator = reverse ? rate : 1000n
  return numerator % denominator === 0n && numerator / denominator <= max
    ? String(numerator / denominator) : ''
}
