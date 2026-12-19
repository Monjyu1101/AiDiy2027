import {TextureLoader,SRGBColorSpace} from '../three.js'

// The build embeds the artwork as data URLs so the same page works on file: and HTTP.
export let day,trees
export async function loadArt(){
  const loader=new TextureLoader()
  const maps=await Promise.all([DAY_IMAGE,TREE_IMAGE].map(uri=>loader.loadAsync(uri)))
  for(const map of maps){
    map.colorSpace=SRGBColorSpace
    map.anisotropy=4
  }
  ;[day,trees]=maps
}
