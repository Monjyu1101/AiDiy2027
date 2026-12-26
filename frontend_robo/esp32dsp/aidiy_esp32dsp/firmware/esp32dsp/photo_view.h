// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stdint.h>
#include <string.h>
#include <math.h>
#include "photo_blocks.h"

namespace album {
// 顔の中心・辺長は回転後の写真の短辺などを基準にせず、各軸で0～1に正規化する。
struct Face {
  float x=.5f,y=.5f,w=0,h=0;
};
inline float clamp(float x,float a,float b){return x<a?a:x>b?b:x;}
struct Crop {
  float x=0,y=0,w=1,h=1;
  // 元の縦横比を保ち、表示範囲の外へはみ出す長辺だけを切り取る。
  void fit(int width,int height,const Face &face){
    w=clamp((4.f*height)/(3.f*width),0,1);
    h=clamp((3.f*width)/(4.f*height),0,1);
    x=clamp(face.x-w*.5f,0,1-w);
    y=clamp(face.y-h*.5f,0,1-h);
  }
};
struct Motion {
  float x=0,y=0,zoom=0;
  void plan(const Crop &crop,const Face &face){
    float amount=.18f;
    if(face.w>0){
      const float size=fmaxf(face.w/crop.w,face.h/crop.h);
      // 顔が最初から画面いっぱいなら寄りすぎない。
      amount=clamp(.34f-size*.22f,.075f,.30f);
    }
    zoom=amount;
    x=clamp((face.x-crop.x)/crop.w-(1-amount)*.5f,0,amount);
    y=clamp((face.y-crop.y)/crop.h-(1-amount)*.5f,0,amount);
  }
  Crop at(float elapsed) const {
    // 動き出しを早くし、最後は滑らかに減速する。
    const float t=clamp(elapsed,0,1),ease=t*(2-t);
    Crop view;view.x=x*ease;view.y=y*ease;view.w=view.h=1-zoom*ease;
    return view;
  }
};

struct Picture {
  uint16_t *pixels=nullptr;
  unsigned w=0,h=0;             // 確保した領域の基準寸法
  unsigned storedW=0,storedH=0; // 写真ごとに縦横比を変えて格納
  Crop area;
  Motion motion;
  // packedなら4ビット/画素の容量。小さい画像とAdam7はその領域にRGB565を直接格納する。
  bool face=false,packed=false,direct=false;
  bool blocked() const {return packed&&!direct;}
  size_t bytes() const {return packed?w*h/2:w*h*2;}
};

// RGB565の3成分を別々に補間。隣り合うフレームで1画素ずつ跳ねないようにする。
inline uint16_t mix(uint16_t a,uint16_t b,unsigned part){
  constexpr uint32_t lanes=0x07e0f81fu;
  const uint32_t lo=(a|(uint32_t(a)<<16))&lanes,hi=(b|(uint32_t(b)<<16))&lanes;
  const uint32_t color=(lo+(((hi-lo)*part)>>5))&lanes;
  return uint16_t(color|(color>>16));
}
struct Render {
  static constexpr unsigned W=320,H=240;
  uint16_t x[W],y[H];
  unsigned stride,rows;
  uint16_t cache[2][W];
  unsigned cached[2];
  static void map(uint16_t *points,unsigned count,unsigned src,float start,float length){
    const float step=length*(src-1)*32.f/(count-1);
    const float left=start*(src-1)*32.f;
    for(unsigned i=0;i<count;i++){
      const unsigned v=unsigned(left+i*step+.5f);
      points[i]=v<=(src-1)*32?v:(src-1)*32;
    }
  }
  void plan(const Picture &pic,const Crop &view){
    cached[0]=cached[1]=~0u;
    stride=pic.storedW?pic.storedW:pic.w;
    rows=pic.storedH?pic.storedH:pic.h;
    const auto &area=pic.area;
    map(x,W,stride,area.x+view.x*area.w,view.w*area.w);
    map(y,H,rows,area.y+view.y*area.h,view.h*area.h);
  }
  // 色の各成分を四捨五入。ズーム中に縦横の切り捨てが重なって暗くなるのを防ぐ。
  static uint16_t interpolate(uint16_t a,uint16_t b,unsigned t){
    constexpr uint32_t lanes=0x07e0f81fu;
    const uint32_t lo=(a|(uint32_t(a)<<16))&lanes,hi=(b|(uint32_t(b)<<16))&lanes;
    const uint32_t c=((lo*32+(hi-lo)*t+0x02008010u)>>5)&lanes;
    return uint16_t(c|(c>>16));
  }
  // 横方向の補間結果を2行だけ保持。ズーム中も同じ行の展開・補間を繰り返さない。
  const uint16_t *horizontal(const Picture &pic,unsigned row){
    const unsigned slot=row&1;
    auto dest=cache[slot];
    if(cached[slot]==row)return dest;
    uint16_t decoded[W];
    if(pic.blocked())blocks::row(pic.pixels,stride,row,decoded);
    const auto src=pic.blocked()?decoded:pic.pixels+row*stride;
    for(unsigned i=0;i<W;i++){
      const unsigned j=x[i]>>5,k=j+1<stride?j+1:j;
      dest[i]=interpolate(src[j],src[k],x[i]&31);
    }
    cached[slot]=row;
    return dest;
  }
  void line(const Picture &pic,unsigned row,uint16_t *out){
    const unsigned ry=y[row]>>5,fy=y[row]&31;
    const auto a=horizontal(pic,ry);
    if(!fy||ry+1==rows){memcpy(out,a,sizeof(cache[0]));return;}
    const auto b=horizontal(pic,ry+1);
    for(unsigned i=0;i<W;i++)out[i]=interpolate(a[i],b[i],fy);
  }
};

// 今の写真を徐々に暗くし、その上に次の写真を重ねる。画面は消去しない。
// 透明度100%（alpha=0）から0%（alpha=32）。最初と最後は元の画素と完全に一致する。
struct Fade {
  Render next;
  uint16_t line[Render::W];
  void plan(const Picture &pic){next.plan(pic,pic.motion.at(0));}
  static uint16_t pixel(uint16_t old,uint16_t incoming,unsigned alpha){
    const auto dim=mix(old,0,alpha*3/4);
    return mix(dim,incoming,alpha);
  }
  void overlay(const Picture &pic,unsigned y,uint16_t *out,unsigned alpha){
    next.line(pic,y,line);
    for(unsigned i=0;i<Render::W;i++)out[i]=pixel(out[i],line[i],alpha);
  }
};

using Pump=bool(*)();
inline bool always(){return true;}

// pico facefinder（MIT、Copyright (c) 2013 Nenad Markus）の判定木をフラッシュ上でたどる。
// 顔の位置だけを調べる。人の識別や写真・特徴量の保存はしない。
struct Detector {
  const uint8_t *data;
  size_t length;
  static float number(const uint8_t *p){float x;memcpy(&x,p,4);return x;}
  float score(const uint8_t *gray,int stride,int x,int y,int s) const {
    float sum=0,cut=0;
    const uint8_t *p=data+16;
    for(int tree=0;tree<468;tree++,p+=512){
      int node=0;
      for(int level=0;level<6;level++){
        const auto d=reinterpret_cast<const int8_t*>(p+node*4);
        const int a=((y*256+d[0]*s)>>8)*stride+((x*256+d[1]*s)>>8);
        const int b=((y*256+d[2]*s)>>8)*stride+((x*256+d[3]*s)>>8);
        node=node*2+1+(gray[a]<=gray[b]);
      }
      sum+=number(p+252+4*(node-63));
      cut=number(p+508);
      if(sum<=cut)return 0;
    }
    return sum-cut;
  }
  bool find(const uint8_t *gray,int w,int h,Face &face,Pump pump=always) const {
    face=Face{};
    if(!data||length!=16+468*512||data[8]!=6||data[12]!=212||data[13]!=1)return true;
    struct Cluster {float x,y,size,confidence;unsigned hits;};
    Cluster groups[24]={};
    int count=0;
    for(int s=(w<h?w:h)-2;s>=18;s-=s/7){
      const int r=(s+1)/2,step=s/14>2?s/14:2;
      for(int y=r;y<h-r;y+=step){
        if(!pump())return false;
        for(int x=r;x<w-r;x+=step){
          const float q=score(gray,w,x,y,s);
          if(q<=0)continue;
          int i=0;
          while(i<count){
            const auto &c=groups[i];
            if(s>.5f*c.size&&fabsf(c.x-x)<s*.35f&&fabsf(c.y-y)<s*.35f)break;
            ++i;
          }
          if(i==count){if(count==24)continue;count++;}
          auto &c=groups[i];
          const float weight=1.f/(++c.hits);
          c.x+=(x-c.x)*weight;c.y+=(y-c.y)*weight;c.size+=(s-c.size)*weight;
          c.confidence+=q;
        }
      }
    }
    float largest=0;
    for(int i=0;i<count;i++){
      const auto &c=groups[i];
      if(c.hits>=2&&c.confidence>=5.f&&c.size>largest){
        largest=c.size;
        face.x=c.x/w;face.y=c.y/h;face.w=c.size/w;face.h=c.size/h;
      }
    }
    return true;
  }
};
} // namespace album
