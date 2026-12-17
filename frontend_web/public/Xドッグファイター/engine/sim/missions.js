import {RAD} from '../math.js'

export const MISSIONS=[
  {id:'01',title:'群青の海峡',call:'BLUE STRAIT',zone:'凪島海峡',sky:0,count:3,
    start:[0,1520,4820,0],approach:0,pace:.75,
    tip:'正面の敵を約1秒間とらえ、照準が橙色に変わったら F で発射。',
    radio:'こちら管制。海峡の北に敵編隊を確認。アストラ63、迎撃を許可する。'},
  {id:'02',title:'夕映えの追撃',call:'LAST LIGHT',zone:'西岬沖',sky:1,count:4,
    start:[-9580,1840,7390,350],approach:1,pace:.91,
    tip:'敵のミサイルに注意。接近警報が出たら C でフレアを放ち、旋回しよう。',
    radio:'西の海上に4機。敵は誘導弾を装備している。フレアを準備せよ。'},
  {id:'03',title:'嵐の回廊',call:'SQUALL LINE',zone:'東雲諸島',sky:2,count:5,
    start:[5900,1970,1910,25],approach:2,pace:1.055,
    tip:'T で目標を切り替え、R を押し続けて追尾。山越しの敵にはロックできない。',
    radio:'FLR 装備機を確認。1 km 以内に近づき、フレアを封じろ。'},
  {id:'04',title:'暁の決戦',call:'FIRST LIGHT',zone:'白嶺火山',sky:3,count:6,
    start:[-1240,2730,-10650,222],approach:3,pace:1.16,
    tip:'隊長機は耐久が高い。FLR 装備の敵には 1 km 以内から発射しよう。',
    radio:'これが最後の編隊だ。隊長機の旋回は鋭い。アストラ63、空を取り戻せ。'}
]
export const DIFFICULTY=[
  {name:'イージー',en:'EASY',skill:.76,damage:.56,spread:1.4,lock:.79,cone:.39,gun:.089,score:.8},
  {name:'ノーマル',en:'NORMAL',skill:1,damage:1,spread:1,lock:1.04,cone:.31,gun:.058,score:1},
  {name:'ハード',en:'HARD',skill:1.25,damage:1.35,spread:.73,lock:1.18,cone:.28,gun:.032,score:1.32}
]
// Each row is lateral offset, altitude offset, range ahead, initial heading relative to ours.
const formations=[
  [[0,0,2480,171],[3010,162,3140,110],[-4110,-155,1605,259],[1440,287,3300,210],
    [-2040,320,2920,112],[2030,-210,1810,238],[-2160,-160,920,106],[2680,504,-230,278]],
  [[-180,30,1520,39],[483,130,1960,-65],[-4140,-150,-2980,48],[5240,510,-2120,312]],
  [[144,30,2680,155],[-1764,-211,4280,80],[3610,245,3290,290],[-4680,512,-2410,57],
    [5040,-340,-3280,313],[-1970,-263,-2920,31],[4080,288,-2020,302],[0,510,5370,168]],
  [[-142,85,2030,136],[-2473,560,3850,33],[1909,180,4560,215],[4580,-312,-1210,252],
    [-4170,-395,-1790,25],[1020,774,-6740,349]]
]
export function formation(m,terrain) {
  const [x,y,z,h]=m.start,a=h*RAD,c=Math.cos(a),s=Math.sin(a)
  return formations[m.approach].slice(0,m.count).map(([side,d,range,yaw],i)=>{
    const X=x+c*side+s*range,Z=z+s*side-c*range
    return {id:i+1,x:X,z:Z,y:Math.max(y+d,terrain.at(X,Z)+522),heading:(yaw+h)*RAD,
      leader:m.approach===3&&i===m.count-1}
  })
}

