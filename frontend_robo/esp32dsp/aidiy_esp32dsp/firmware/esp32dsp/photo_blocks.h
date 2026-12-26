// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stdint.h>
#include <string.h>

namespace album {
// 4×4画素につきRGB565の両端色2個、各画素の階調2ビット。1枚320×240で38,400バイト。
// 格納先は常にuint16_t単位。下位2ワードに色、上位2ワードに上から2行ずつの階調を置く。
namespace blocks {
inline uint16_t third(uint16_t a,uint16_t b){
  const unsigned r=(2*(a>>11)+(b>>11)+1)/3;
  const unsigned g=(2*((a>>5)&63)+((b>>5)&63)+1)/3;
  const unsigned blue=(2*(a&31)+(b&31)+1)/3;
  return uint16_t((r<<11)|(g<<5)|blue);
}
inline void row(const uint16_t *image,unsigned width,unsigned y,uint16_t *out){
  const auto src=image+(y/4)*width;
  for(unsigned x=0;x<width;x+=4){
    const auto block=src+x;
    const uint16_t a=block[0],b=block[1];
    const uint16_t colors[]={a,third(a,b),third(b,a),b};
    const unsigned indices=block[2+(y&3)/2]>>((y&1)*8);
    for(unsigned i=0;i<4;i++)out[x+i]=colors[(indices>>(2*i))&3];
  }
}

struct Color {
  int r,g,b;
  explicit Color(uint16_t v):r(v>>11),g((v>>5)&63),b(v&31){}
  // RGB565の量子化幅を考慮し、写真の明暗に効く緑と赤を重くする。
  int dot(const Color &a,const Color &end) const {
    return 2*(r-a.r)*(end.r-a.r)+(g-a.g)*(end.g-a.g)+(b-a.b)*(end.b-a.b);
  }
};
inline uint16_t farthest(const uint16_t *p,uint16_t start){
  const Color a(start);
  int best=0;
  for(int i=0;i<16;i++){
    const Color c(p[i]);
    const int d=c.dot(a,c);
    if(d>best){best=d;start=p[i];}
  }
  return start;
}
inline int fit(int n,int den,int maximum){
  if(n<=0)return 0;
  const int value=(n*3+den/2)/den;
  return value>maximum?maximum:value;
}
inline void encode(const uint16_t *p,uint16_t *block){
  // 遠い2色の間に16画素を射影し、4階調に分けた後、誤差が小さくなるよう両端を調整する。
  const uint16_t lo=farthest(p,p[0]),hi=farthest(p,lo);
  if(lo==hi){block[0]=block[1]=lo;block[2]=block[3]=0;return;}
  const Color a(lo),b(hi);
  const int range=b.dot(a,b);
  int aa=0,ab=0,bb=0,ar=0,ag=0,az=0,br=0,bg=0,bz=0;
  uint32_t indices=0;
  for(int i=0;i<16;i++){
    const Color c(p[i]);
    const int v=6*c.dot(a,b);
    const int j=(v>range)+(v>3*range)+(v>5*range),k=3-j;
    indices|=uint32_t(j)<<(2*i);
    aa+=k*k;ab+=k*j;bb+=j*j;
    ar+=k*c.r;ag+=k*c.g;az+=k*c.b;
    br+=j*c.r;bg+=j*c.g;bz+=j*c.b;
  }
  const int d=aa*bb-ab*ab; // 両端に必ず1画素以上ある。
  block[0]=uint16_t((fit(bb*ar-ab*br,d,31)<<11)|(fit(bb*ag-ab*bg,d,63)<<5)|fit(bb*az-ab*bz,d,31));
  block[1]=uint16_t((fit(aa*br-ab*ar,d,31)<<11)|(fit(aa*bg-ab*ag,d,63)<<5)|fit(aa*bz-ab*az,d,31));
  block[2]=uint16_t(indices);block[3]=uint16_t(indices>>16);
}

// JPEGは横方向に分割された帯、PNGとBMPは1行ずつ届く。未完成の4×4だけを保持し、
// 16画素がそろうたびに格納先へ圧縮する。全画面分のRGB565作業領域は不要。
struct Encoder {
  // 分割された帯の縦と横の境界をまたぐ分（最大80列＋60行）に端の余裕を持たせる。
  static constexpr unsigned slots=152;
  uint16_t tile[slots][16];
  unsigned head=0,columns=0,remaining=0;
  bool failed=false;
  void begin(uint16_t *out,unsigned w,unsigned h){
    columns=w;remaining=w*h/16;head=0;failed=false;
    memset(out,0,w*h/2);
    for(unsigned i=0;i<slots;i++)tile[i][0]=uint16_t(i+1);
  }
  void put(uint16_t *out,unsigned pos,uint16_t value){
    if(failed)return;
    const unsigned y=pos/columns,x=pos-y*columns;
    auto block=out+(y/4)*columns+(x&~3u);
    const unsigned k=(y&3)*4+(x&3);
    if(!block[1]){
      if(head>=slots){failed=true;return;}
      block[0]=uint16_t(head);head=tile[head][0];
    }
    const unsigned slot=block[0];
    if(slot>=slots||(block[1]&(1u<<k))){failed=true;return;}
    tile[slot][k]=value;
    block[1]|=uint16_t(1u<<k);
    if(block[1]==0xffff){
      encode(tile[slot],block);
      tile[slot][0]=uint16_t(head);head=slot;--remaining;
    }
  }
};
} // namespace blocks
} // namespace album
