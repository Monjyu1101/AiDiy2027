// Shared by the HUD and the warning tones. Flares still work during
// automatic return, so an incoming missile takes precedence.
export function flightWarning({player:p,incoming}) {
  if(incoming&&!incoming.lured)return 'incoming'
  if(p.turning)return 'turn'
  if(p.autoPull||p.low)return 'low'
  if(p.stall)return 'stall'
  return ''
}
