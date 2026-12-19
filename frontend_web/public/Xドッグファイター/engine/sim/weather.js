import {smooth} from '../math.js'

// A common cloud layer and lightning clock for the image and the sound.
export const rainAmount=(sky,height)=>sky===2?1-smooth(2030,3430,height):0
export const lightningPhase=time=>(time+7)%18.5
