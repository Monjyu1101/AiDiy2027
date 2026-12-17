// HUD and 3D have independent backing stores. Never rescale text while
// adjusting the terrain mesh or the number of shaded pixels in the scene.
const steps=[
  {height:432,detail:0},{height:540,detail:0},{height:612,detail:0},
  {height:720,detail:1},{height:810,detail:1},{height:900,detail:1},
  {height:1080,detail:2},{height:1260,detail:2},{height:1440,detail:2}
]
export class Quality {
  constructor(view) {
    this.view=view
    this.index=3
    this.mode=0
    this.cadence=60
    this.hold=0
    this.clear()
  }
  clear() {this.t=0;this.frames=0;this.slow=0;this.quick=0;this.overloaded=0}
  probe() {
    this.cadence=60
    this.hold=1.18
    this.clear()
  }
  set(mode,preview=false) {
    this.mode=mode
    if(mode!==0)this.index=[3,1,4,7][mode]
    else this.index=Math.min(this.index,this.maximum())
    this.preview=preview
    this.hold=1.15
    this.clear()
    this.apply()
  }
  maximum() {
    let i=0
    while(i<steps.length-1&&steps[i].height<innerHeight*devicePixelRatio*.98)i++
    return i
  }
  apply() {
    const next=steps[this.preview?Math.min(5,this.index):this.index]
    this.view.resize(innerWidth,innerHeight,next.height)
    this.view.quality=next.detail
  }
  sample(dt,cap=60,adaptRate=false) {
    if((this.mode!==0&&!adaptRate)||dt<=0||dt>.3)return
    if (this.hold>0) {this.hold-=dt;return}
    this.frames++
    this.t+=dt
    if(this.t<1.42)return
    const fps=this.frames/this.t
    this.t=this.frames=0
    const target=cap*.81
    this.slow=fps<target?this.slow+1:0
    this.quick=fps>cap*.968?this.quick+1:0
    // At or below 720p prefer a stable presentation and a legible scene
    // over scaling down indefinitely. Probe again on a resize or setting
    // change. An explicit 60 Hz preference may still trade more detail.
    const limited=adaptRate&&cap===60&&(this.mode!==0||this.index<=3)
    this.overloaded=limited&&fps<target?this.overloaded+1:0
    if(this.overloaded>=2) {
      this.cadence=30
      this.clear()
      this.hold=1.12
      return
    }
    if(this.mode!==0||this.overloaded)return
    // Rendering one frame every two refresh intervals cannot reveal the
    // remaining GPU headroom, so 30 fps mode has a conservative upper bound.
    const ceiling=Math.min(this.maximum(),cap<50?4:6)
    let next=this.index
    if(fps<target*.79||this.slow>=2)next=Math.max(0,next-1)
    if(this.quick>=6&&next<ceiling)next++
    if(next!==this.index) {
      this.index=next
      this.hold=1.33
      this.clear()
      this.apply()
    }
  }
}
