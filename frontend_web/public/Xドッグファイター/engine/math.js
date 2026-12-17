export const PI = Math.PI
export const TAU = PI*2
export const RAD = PI/180
export const DEG = 180/PI
export const clamp = (x, lo, hi) => x < lo ? lo : x > hi ? hi : x
export const sat = x => clamp(x, 0, 1)
export const lerp = (a,b,t) => a + (b-a)*t
export const damp = (a,b,k,dt) => lerp(a,b,1 - Math.exp(-k*dt))
export const angleDelta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const smooth = (a,b,x) => {
  const v = sat((x-a)/(b-a))
  return v*v*(3-2*v)
}
export const mod = (x,n) => ((x%n)+n)%n
export const pad = (n,w=2) => String(Math.round(n)).padStart(w,'0')
export const clock = t => pad(Math.floor(t/60))+':'+pad(Math.floor(t)%60)
export function randomSource(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
