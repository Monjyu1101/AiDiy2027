import {clamp} from './math.js'
import {normalizeInput} from './sim/battle.js'

export const commands={
  pitchUp:'KeyS',pitchDown:'KeyW',rollLeft:'KeyA',rollRight:'KeyD',
  yawLeft:'KeyQ',yawRight:'KeyE',throttleUp:'ShiftLeft',throttleDown:'ControlLeft',
  follow:'KeyR',gun:'Space',missile:'KeyF',flare:'KeyC',cycle:'KeyT',level:'KeyL'
}
const flight=new Set([...Object.values(commands),'ShiftRight','ControlRight','ArrowLeft','ArrowRight',
  'ArrowUp','ArrowDown','KeyZ','KeyB','Tab'])
const shortcuts=new Set(['KeyM','KeyV','KeyH','KeyP','Enter','Escape'])
const bindings=[
  ['W S','機首'],['A D','旋回'],['R','追尾'],['Space','機銃'],['F','ミサイル'],['C','フレア'],
  ['V','視点切替'],['P','一時停止'],['Shift Ctrl','加減速'],['Q E','ヨー'],['T','目標変更'],
  ['L','水平復帰'],['Z','ズーム'],['B','後方確認'],['H','計器切替'],['M','サウンド']
]
const taps=[
  ['操縦桿','左右で旋回、上下で機首操作'],['追尾','長押しで敵に機首を向ける'],
  ['GUN','長押しで機銃を連射'],['MSL','ロック後にミサイル発射'],
  ['フレア','敵の誘導弾をかわす'],['目標','追いかける敵を変更'],
  ['加速 減速','飛行速度の調節'],['視点','機内と後方視点を切替']
]

export class Controls {
  constructor(action) {
    this.action=action
    this.held=new Set()
    this.taps=new Set()
    this.stick=document.getElementById('stick')
    this.touch=matchMedia('(pointer: coarse)').matches
    this.reset()
    const guide=bindings.map(([keys,label])=>'<span>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+label+'</span>')
    document.getElementById('brief').innerHTML=guide.slice(0,9).join('')
    document.getElementById('guide').innerHTML=this.touch
      ?taps.map(([button,tip])=>'<span><kbd>'+button+'</kbd>'+tip+'</span>').join(''):guide.join('')
    window.addEventListener('keydown',ev=>{
      if(ev.altKey||ev.metaKey||ev.isComposing)return
      const code=ev.code
      if(!shortcuts.has(code)&&!flight.has(code))return
      if(ev.target instanceof HTMLButtonElement && (code==='Space'||code==='Enter'))return
      if(code==='Tab'&&(ev.target instanceof HTMLButtonElement||document.body.dataset.screen!=='play'))return
      ev.preventDefault()
      if(!ev.repeat)this.press(code)
    })
    window.addEventListener('keyup',ev=>this.release(ev.code))
    for(const b of document.querySelectorAll('[data-key]')){
      const key=b.dataset.key
      b.onpointerdown=e=>{
        e.preventDefault()
        b.setPointerCapture(e.pointerId)
        b.classList.add('down')
        this.press(key)
      }
      b.onlostpointercapture=()=>{b.classList.remove('down');this.release(key)}
    }
    this.stick.onpointerdown=e=>{
      e.preventDefault()
      if(this.pointer!=null)return
      this.pointer=e.pointerId
      this.stick.setPointerCapture(e.pointerId)
      this.action('flight')
      this.stick.onpointermove(e)
    }
    this.stick.onpointermove=e=>{
      if(this.pointer!==e.pointerId)return
      const box=this.stick.getBoundingClientRect(),r=box.width*.33
      const x=e.clientX-box.left-box.width/2,y=e.clientY-box.top-box.height/2
      const scale=Math.max(r,Math.hypot(x,y))
      this.x=x/scale
      this.y=y/scale
      this.stick.firstElementChild.style.transform='translate('+this.x*r+'px,'+this.y*r+'px)'
    }
    this.stick.onlostpointercapture=()=>this.center()
  }
  center() {
    this.x=this.y=0
    this.pointer=null
    this.stick.firstElementChild.style.transform=''
  }
  reset() {
    this.held.clear()
    this.taps.clear()
    this.center()
    document.querySelectorAll('#touch-pad .down').forEach(b=>b.classList.remove('down'))
  }
  press(code) {
    if(shortcuts.has(code))return this.action(code)
    if(!flight.has(code)||!this.action('flight'))return
    if(!this.held.has(code))this.taps.add(code)
    this.held.add(code)
  }
  release(code) {this.held.delete(code)}
  down(key,other) {return this.held.has(key)||this.taps.has(key)||this.held.has(other)||this.taps.has(other)}
  sample() {
    const state=normalizeInput({
      pitch:clamp(this.y+Number(this.down('KeyS','ArrowDown'))-this.down('KeyW','ArrowUp'),-1,1),
      roll:clamp(this.x+Number(this.down('KeyD','ArrowRight'))-this.down('KeyA','ArrowLeft'),-1,1),
      yaw:this.down('KeyE')-this.down('KeyQ'),
      throttle:this.down('ShiftLeft','ShiftRight')-this.down('ControlLeft','ControlRight'),
      gun:this.down('Space'),missile:this.down('KeyF'),flare:this.down('KeyC'),
      follow:this.down('KeyR'),cycle:this.down('KeyT','Tab'),level:this.down('KeyL')
    })
    this.taps.clear()
    return state
  }
}
