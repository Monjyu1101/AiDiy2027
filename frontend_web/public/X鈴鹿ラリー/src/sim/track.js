// Metres, seconds, XZ ground plane. Positive offset and curvature turn right.
import { CatmullRomCurve3, Vector3 } from '../three.js';

export const LENGTH = 5821;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export const wrap=(s,n=LENGTH)=>((s%n)+n)%n;
export const delta=(s,t)=>wrap(s-t+LENGTH*.5)-LENGTH*.5;
export const ease=(v,target,rate,dt)=>mix(v,target,1-Math.exp(-rate*dt));
export function random(seed) {
  return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
}

// Original control net based on the public circuit guide. Height is artistic.
const points=[
 [2121,492,13,'メインストレート'],[2307,686,9],[2506,896,6],
 [2533,929,5,'第1コーナー'],[2546,959,4.1],[2548,991,3.3],[2540,1045,2.3],
 [2530,1068,2,'第2コーナー'],[2512,1089,2],[2488,1102,2],[2458,1107,2],[2429,1100,2],[2408,1082,2],
 [2296,935,4],[2271,910,5],[2246,898,6,'S字コーナー'],[2214,894,6.5],[2160,898,7],[2131,892,7.5],[2105,875,8],[2088,852,9],
 [2057,763,10],[2040,736,11],[2017,716,12],[1988,704,13,'逆バンク'],[1954,702,14],[1894,705,15],
 [1858,698,16],[1829,681,16],[1807,654,15.5],[1795,619,15],[1797,585,15],
 [1819,505,16],[1820,458,17,'ダンロップ'],[1806,422,18],[1781,394,20],[1748,378,22],
 [1680,362,25],[1610,359,28],[1548,370,31],[1484,400,33],[1435,441,35],[1407,480,37],
 [1313,622,35],[1300,634,34,'デグナー 1'],[1285,637,33],
 [1136,666,28],[1115,666,27,'デグナー 2'],[1101,656,26.5],[1094,640,26],[1071,557,24,'立体交差 下'],
 [1000,326,20],[995,284,20,'110R'],[1001,245,20],[1033,157,21],
 [1034,143,21.6],[1028,132,22,'ヘアピン'],[1018,125,22],[1005,123,22],[993,128,22],[984,141,22],
 [919,274,24],[897,310,25,'200R'],[872,341,26],[852,357,27],
 [836,361,28],[816,353,28.5],[801,350,29,'西シケイン'],[788,354,29.5],[765,380,30],[739,397,31],
 [706,403,32],[655,404,33],[591,396,35],[522,378,37],[467,354,39],[412,319,41],[375,277,43],
 [263,84,48],[239,57,49,'スプーン 1'],[210,44,50],[181,43,50.5],[136,50,51],[100,63,51.7],
 [73,83,52,'スプーン 2'],[58,112,52],[56,143,52],[66,174,52],[92,206,51],[146,249,50],
 [248,308,47,'西ストレート'],[357,358,44],[490,405,42],[603,434,41],
 [1071,557,35,'立体交差 上'],[1112,567,34,'130R'],[1153,564,33],[1208,542,32],
 [1274,500,31],[1332,450,30],[1453,307,29],[1507,259,29],[1524,251,28,'シケイン'],
 [1540,256,28],[1564,278,28],[1580,282,27.5],[1594,277,27],[1634,237,26],
 [1668,217,25],[1713,208,24,'最終コーナー'],[1778,215,22],[1838,242,21],[1909,290,19],[1990,358,17]
].map(([u,v,h,n])=>{
  // Turn the north-oriented guide into the conventional circuit silhouette.
  const a=2.53,x=u-1300,z=v-550
  return [500+Math.cos(a)*x-Math.sin(a)*z,320+Math.sin(a)*x+Math.cos(a)*z,h,n]
});
const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)),true);
curve.arcLengthDivisions=points.length*96;
const lengths=curve.getLengths(), scale=LENGTH/curve.getLength();
const limit=points.map((_,i)=>lengths[i*96]*scale);
export const sections=points.flatMap((p,i)=>p[3]?[{s:limit[i],name:p[3]}]:[]);
export const at=name=>sections.find(e=>e.name===name).s;
const turns=sections.filter(c=>!c.name.includes('立体')&&!c.name.includes('ストレート'));
export function nextTurn(s){
  const here=wrap(s)+12;
  return turns.find(c=>c.s>here);
}
export const under=at('立体交差 下'), over=at('立体交差 上');
export const splits=[at('逆バンク'),under-42,at('130R')-200,LENGTH];

const N=LENGTH;
const path=Array.from({length:N},(_,i)=>{
  const p=curve.getPointAt(i/N);
  const j=limit.findLastIndex(k=>k<=i);
  const h=mix(points[j][2],points[(j+1)%points.length][2],(i-limit[j])/((limit[j+1]??N)-limit[j]));
  return {x:(p.x-500)*scale,z:(p.z-320)*scale,y:h};
});
// All local sampling radii are shorter than a single lap.
const sample=i=>path[i<0?i+N:i>=N?i-N:i];
function blur(key,r){
  const weights=Float64Array.from({length:r*2+1},(_,i)=>1+Math.cos(Math.PI*(i-r)/r));
  const total=weights.reduce((a,b)=>a+b,0);
  const out=path.map((p,i)=>{
    let val=0;
    for(let d=-r;d<=r;d++)val+=sample(i+d)[key]*weights[d+r];
    return val/total;
  });
  path.forEach((p,i)=>p[key]=out[i]);
}
blur('x',10);blur('z',10);blur('y',44);

// Keep the horizontal circuit unchanged. The rolling terrain and the compact,
// rounded jump faces are sampled by both the road mesh and the suspension.
export const jumps=[
  [208,3.2,39],[788,2.35,27],[1660,2.82,35],[1982,3.4,33],
  [2475,2.58,39],[2850,2.4,28],[3245,3.1,33],[3506,2.65,32],
  [4004,3.6,43],[4410,3.35,55],[5066,2.7,43],[5580,3.1,40]
].map(([s,height,run])=>({s,height,run}))
export function toCrest(s){
  const here=wrap(s)
  return (jumps.find(j=>j.s>here)?.s??LENGTH+jumps[0].s)-here
}
path.forEach((p,i)=>{
  const a=i*Math.PI*2/N
  const weight=smooth((Math.abs(delta(i,0))-63)/128)*smooth((Math.abs(delta(i,over))-75)/90)*
    smooth((Math.abs(delta(i,under))-110)/95)
  p.y+=weight*(3.9*Math.sin(a*8)+1.5*Math.cos(a*19)+.33*Math.sin(a*39))
  for(const j of jumps){
    const d=delta(i,j.s),width=j.run*(d>0?1.34:1)
    // A progressive approach with a rounded lip and a longer landing slope.
    const f=clamp((Math.sqrt(d*d+16)-4)/width,0,1)
    p.y+=j.height*(1-f)**1.52
  }
})
blur('y',3);
path.forEach((p,i)=>{
  let a=sample(i-1),b=sample(i+1),len=Math.hypot(b.x-a.x,b.z-a.z);
  p.tx=(b.x-a.x)/len;p.tz=(b.z-a.z)/len;p.grade=(b.y-a.y)/len;
  p.width=5.95+1.25*smooth((365-Math.abs(delta(i,0)))/210)+.27*Math.sin(i*12*Math.PI/N);
});
path.forEach((p,i)=>{
  const a=sample(i-4),b=sample(i+4);
  p.k=Math.atan2(a.tx*b.tz-a.tz*b.tx,a.tx*b.tx+a.tz*b.tz)/8;
  p.bank=-clamp(p.k*4,-.065,.065);
});
blur('bank',35);
path.forEach((p,i)=>{
  let avg=0,peak=0;
  for(let d=-12;d<=12;d+=2){
    const k=Math.abs(sample(i+d).k);
    avg+=k/13;peak=Math.max(peak,k);
  }
  p.cap=Math.min(62,Math.sqrt(12.9/Math.max(.001,avg*.87+peak*.13)));
  p.line=0;
  for(let d=-26;d<=26;d+=2)p.line+=sample(i+d).k/27;
  p.line=clamp(p.line*285,-3.85,3.85);
});
// Backwards pass for braking points, followed by a short look-ahead.
path.forEach((p,i)=>{
  p.safe=p.cap;p.apex=i;
  for(let d=2;d<=410;d+=2) {
    const t=sample(i+d);
    const v=Math.sqrt(t.cap*t.cap+2*9.7*d);
    if(v<p.safe){p.safe=v;p.apex=(i+d)%N;}
  }
  p.line=clamp(p.line-(sample(i+65).k+sample(i-65).k)*120,-3.85,3.85);
});
blur('line',40);
export const road=i=>path[i>=0&&i<N?Math.floor(i):wrap(Math.floor(i))];
export function frame(s){
  const i=Math.floor(s),t=s-i,a=road(i),b=road(i+1);
  const tx=mix(a.tx,b.tx,t),tz=mix(a.tz,b.tz,t);
  return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),
    tx,tz,grade:mix(a.grade,b.grade,t),yaw:Math.atan2(-tx,-tz),k:mix(a.k,b.k,t),
    bank:mix(a.bank,b.bank,t),width:mix(a.width,b.width,t)};
}
export function locate(s,d=0,h=0){
  const f=frame(s);
  return new Vector3(f.x-d*f.tz,f.y+h+f.bank*d,f.z+d*f.tx);
}
export function sectionAt(s){
  return wrap(s)>LENGTH-288?sections[0]:sections.findLast(c=>c.s<=wrap(s)+72);
}
export function segment(s,lo,hi,margin=0) {
  return wrap(s-lo+margin)<wrap(hi-lo)+2*margin;
}
export function trackMap(step=14){
  const pts=[];
  for(let i=0;i<LENGTH;i+=step)pts.push(road(i));
  return pts;
}
