import {smooth} from './track.js'

// Distances are centre to centre. Keep the passing threshold in sync
// with the contact solver. A second car can block the chosen side.
export const PASS_WIDTH=1.97
const CLEAR_MARGIN=.28
const STRAIGHT_SPEED=62
const CLOSE=14, APPROACH=24
const MAX_GAIN=.03, HOLD=3.5, RELEASE=2

export class Comeback {
  constructor(count){
    this.remaining=new Float64Array(count-1)
    this.reserve=0
    this.clearance=1
    this.towScale=1
    this.gain=0
    this.drafting=false
  }
  update(race,safe,dt){
    const slots=this.remaining,b=race.me
    if(!slots.length)return
    // Keep each gained place for a few seconds. Swapping first and second
    // must never renew a larger bonus earned further down the field.
    const ahead=race.rank-1
    let credit=0
    for(let i=0;i<slots.length;i++){
      slots[i]=i<ahead?HOLD+RELEASE:Math.max(0,slots[i]-dt)
      credit+=smooth(slots[i]/RELEASE)
    }
    const fraction=credit/slots.length
    this.reserve=MAX_GAIN*fraction*(1.5-.5*fraction)

    this.clearance=1
    this.drafting=false
    for(const other of race.all){
      if(other===b||other.finished)continue
      const gap=other.s-b.s
      if(gap<=0||gap>=APPROACH||Math.abs(other.air-b.air)>1.45)continue
      const side=Math.abs(other.d-b.d)
      if(gap>1.8&&side<1.45)this.drafting=true
      const distance=smooth((gap-CLOSE)/(APPROACH-CLOSE))
      const open=Math.max(distance,smooth((side-PASS_WIDTH)/CLEAR_MARGIN))
      this.clearance=Math.min(this.clearance,open)
    }

    // Only extend the upper end on fast stretches. Keep normal starts,
    // cornering limits and braking. Blocking the lane does not spend credit.
    const speed=smooth((b.v/STRAIGHT_SPEED-.5)/.3)
    const straight=smooth((safe/STRAIGHT_SPEED-.8)/.2)
    const fast=speed*straight
    // Keep ordinary low-speed drafting. At speed the slipstream must not
    // override a closed lane. Preserve the draft signal for sound and PUSH.
    this.towScale=1-(1-this.clearance)*fast
    this.gain=b.off||b.air>0?0:this.reserve*this.clearance*fast
  }
}
