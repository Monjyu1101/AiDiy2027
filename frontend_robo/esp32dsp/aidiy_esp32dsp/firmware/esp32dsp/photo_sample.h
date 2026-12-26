// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "photo_view.h"
#include <stdio.h>
#include <stdlib.h>

namespace album {
struct Source {
  FILE *file;
  Pump pump;
  uint32_t bytes;
  bool cancelled=false;

  Source(FILE *f,Pump p):file(f),pump(p),bytes(0){
    if(!fseek(file,0,SEEK_END)){
      const long end=ftell(file);
      if(end>0&&end<=0x7fffffff)bytes=uint32_t(end);
      rewind(file);
    }
  }
  bool active(){
    if(!cancelled&&!pump())cancelled=true;
    return !cancelled;
  }
  bool read(void *dest,size_t length){
    return active()&&fread(dest,1,length,file)==length;
  }
  bool skip(uint32_t n){
    const long pos=ftell(file);
    return pos>=0&&uint32_t(pos)<=bytes&&n<=bytes-uint32_t(pos)&&!fseek(file,n,SEEK_CUR);
  }
};
struct Dimensions {
  unsigned width=0,height=0,orientation=1;
  bool interlaced=false;
  bool valid() const {return width&&height&&width<=65535&&height<=65535;}
  bool swap() const {return orientation>=5&&orientation<=8;}
  unsigned w() const {return swap()?height:width;}
  unsigned h() const {return swap()?width:height;}
};

// 読み込む前に、必要な元画素と書き込み先を計算する。入力は常に上から順でよい。
// EXIFの回転や反転は出力側の書き込み順に反映する。
struct Axis {
  uint16_t raw[320];
  unsigned length,step;
  bool flip;
  void plan(unsigned size,unsigned n,float start,float span,bool reverse,unsigned pitch){
    length=n;step=pitch;flip=reverse;
    const float offset=reverse?1.f-start-span:start;
    for(unsigned i=0;i<n;i++){
      const float v=(offset+(i+.5f)*span/n)*size;
      raw[i]=uint16_t(clamp(v,0,float(size-1)));
    }
  }
  unsigned lower(unsigned v) const {
    unsigned a=0,b=length;
    while(a<b){
      const unsigned m=(a+b)/2;
      if(raw[m]<v)a=m+1;else b=m;
    }
    return a;
  }
  unsigned dest(unsigned i) const {return step*(flip?length-1-i:i);}
};
inline uint16_t rgb(unsigned r,unsigned g,unsigned b){return ((r&248)<<8)|((g&252)<<3)|(b>>3);}
struct Sampler {
  Axis cols,rows;
  uint16_t *out;
  bool gray;
  blocks::Encoder *encoder=nullptr;
  unsigned written,expected;
  void plan(const Dimensions &d,const Crop &area,uint16_t *data,unsigned w,unsigned h,bool mono){
    out=data;gray=mono;expected=w*h;written=0;
    if(encoder)encoder->begin(out,w,h);
    const unsigned o=d.orientation;
    const bool flipX=o==2||o==3||o==6||o==7,flipY=o==3||o==4||o==7||o==8;
    if(!d.swap()){
      cols.plan(d.width,w,area.x,area.w,flipX,1);
      rows.plan(d.height,h,area.y,area.h,flipY,w);
    }else{
      cols.plan(d.width,h,area.y,area.h,flipY,w);
      rows.plan(d.height,w,area.x,area.w,flipX,1);
    }
  }
  void put(unsigned pos,uint16_t v){
    if(gray){
      const unsigned r=v>>11,g=(v>>5)&63,b=v&31;
      reinterpret_cast<uint8_t*>(out)[pos]=uint8_t((r*77+g*75+b*29)>>5);
    }else if(encoder)encoder->put(out,pos,v);
    else out[pos]=v;
    ++written;
  }
  void span(unsigned y,unsigned x,unsigned n,const uint16_t *pixels){
    const unsigned first=rows.lower(y);
    if(first>=rows.length||rows.raw[first]!=y)return;
    const unsigned start=cols.lower(x);
    for(unsigned j=first;j<rows.length&&rows.raw[j]==y;j++){
      const auto base=rows.dest(j);
      for(unsigned i=start;i<cols.length&&cols.raw[i]<x+n;i++){
        put(base+cols.dest(i),pixels[cols.raw[i]-x]);
      }
    }
  }
  bool complete() const {return written==expected&&(!encoder||(!encoder->failed&&!encoder->remaining));}
};
} // namespace album
