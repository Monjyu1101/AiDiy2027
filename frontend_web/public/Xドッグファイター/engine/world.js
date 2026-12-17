import {clamp, lerp} from './math.js'

// X east, Y up, -Z north. All coordinates in metres. The map includes the last row/column.
export const CELLS = 2048
export const GRID = CELLS+1
export const STEP = 24
export const WIDTH = CELLS*STEP
export const HALF = WIDTH/2
export const MAX_HEIGHT = 3600
export const BASE_HEIGHT = -400
export const SCALE = 16
export const FIELD = {x:-2380, z:3350, alt:22, length:2400}
export const BRIDGE = {x1:-1620, x2:1930, z:6350, alt:62}
export const CITIES = [
  {x:-3370, z:4720, w:1160, h:860, alt:26},
  {x:2560, z:6390, w:1370, h:1220, alt:36},
  {x:8070, z:-5040, w:1580, h:980, alt:24},
  {x:-11550, z:-3940, w:880, h:1240, alt:39},
]

export class HeightField {
  constructor(bytes, channels=4) {
    if (bytes.length !== GRID*GRID*channels) throw Error('Invalid height field')
    const data = this.data = new Uint16Array(GRID*GRID)
    for (let i=0,j=0;i<data.length;i++,j+=channels) data[i] = bytes[j]*256+bytes[j+1]
  }
  surface(x,z) {
    if (Math.abs(x)>=HALF || Math.abs(z)>=HALF) return BASE_HEIGHT
    const fx = (x+HALF)/STEP, fz = (z+HALF)/STEP
    const ix = fx|0, iz = fz|0, i = iz*GRID+ix
    const a = fx-ix, b = fz-iz, v = this.data
    return lerp(lerp(v[i],v[i+1],a),lerp(v[i+GRID],v[i+GRID+1],a),b)/SCALE+BASE_HEIGHT
  }
  at(x,z) { return Math.max(0,this.surface(x,z)) }
  // A tile bound, shared by culling, LOD and shore tests.
  range(x,z,n) {
    let min=65535,max=0
    for (let j=z;j<=z+n;j++) {
      const end = j*GRID+x+n
      for (let i=end-n;i<=end;i++) {
        const h=this.data[i]
        if (h<min) min=h
        if (h>max) max=h
      }
    }
    return [min/SCALE+BASE_HEIGHT,max/SCALE+BASE_HEIGHT]
  }
  encode(h) { return clamp(Math.round((h-BASE_HEIGHT)*SCALE),0,65535) }
}
