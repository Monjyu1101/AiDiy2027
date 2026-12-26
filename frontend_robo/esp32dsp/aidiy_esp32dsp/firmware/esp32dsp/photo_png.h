// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <new>
#include "photo_sample.h"
#if defined(ARDUINO_ARCH_ESP32) || defined(AIDIY_TEST_TINFL)
#ifndef MINIZ_NO_ZLIB_COMPATIBLE_NAMES
#define MINIZ_NO_ZLIB_COMPATIBLE_NAMES
#endif
#include <miniz.h>

namespace album {
// IDATの分割境界と画像の行は一致しない。ROMの展開器と1行分の復元結果だけを保持。
// PNGのフィルターは元バイト列に対して処理し、色変換は採用する画素だけに行う。
struct PngStream {
  tinfl_decompressor inflater;
  uint8_t block[1024],palette[256][3],opacity[256],upperLeft[8];
  uint8_t *row=nullptr,*window=nullptr;
  bool extra=false,done=false,interlaced=false,transparent=false;
  unsigned width,height,depth,type,components,bits,bpp,palCount=0;
  unsigned pass=0,x0=0,y0=0,dx=1,dy=1,y=0,rowBytes=0,used=0,filter=0;
  unsigned key[3]={};
  size_t head=0;
  ~PngStream(){free(window);if(extra)free(row);}
  static uint32_t be(const uint8_t *p){
    return (uint32_t(p[0])<<24)|(uint32_t(p[1])<<16)|(uint32_t(p[2])<<8)|p[3];
  }
  static unsigned word(const uint8_t *p){return (unsigned(p[0])<<8)|p[1];}
  bool header(Dimensions &dims){
    width=dims.width=be(block);height=dims.height=be(block+4);
    depth=block[8];type=block[9];interlaced=dims.interlaced=block[12]==1;
    if(!dims.valid()||block[10]||block[11]||block[12]>1)return false;
    if(depth!=1&&depth!=2&&depth!=4&&depth!=8&&depth!=16)return false;
    if((depth<8&&type!=0&&type!=3)||(type==3&&depth>8))return false;
    switch(type){
      case 0:case 3:components=1;break;
      case 2:components=3;break;
      case 4:components=2;break;
      case 6:components=4;break;
      default:return false;
    }
    bits=components*depth;bpp=(bits+7)/8;
    return true;
  }
  void startPass(){
    // Adam7のパスは空になる場合がある。非インターレースは等倍の最終パスに相当。
    static const uint8_t pattern[7][4]={
      {0,0,8,8},{4,0,8,8},{0,4,4,8},{2,0,4,4},{0,2,2,4},{1,0,2,2},{0,1,1,2}};
    while(pass<7){
      if(interlaced){
        const auto p=pattern[pass];x0=p[0];y0=p[1];dx=p[2];dy=p[3];
      }
      if(x0<width&&y0<height){
        y=y0;
        rowBytes=(((width-x0+dx-1)/dx)*bits+7)/8;
        memset(row,0,rowBytes);
        return;
      }
      ++pass;
    }
  }
  bool begin(size_t capacity){
    const auto n=(width*bits+7)/8;
    extra=n>capacity-sizeof(*this);
    row=extra?static_cast<uint8_t*>(malloc(n)):reinterpret_cast<uint8_t*>(this+1);
    window=static_cast<uint8_t*>(malloc(TINFL_LZ_DICT_SIZE));
    if(!row||!window)return false;
    memset(opacity,255,sizeof(opacity));
    tinfl_init(&inflater);
    if(!interlaced)pass=6;
    startPass();
    return true;
  }
  bool pixel(unsigned i,uint16_t &v) const {
    const auto p=row+(i*bits)/8;
    unsigned r=0,g=0,b=0,a=255;
    if(type==3||type==0||type==4){
      const unsigned mask=(1u<<depth)-1;
      const unsigned raw=depth==16?word(p):((*p>>(8-depth-(i*bits)%8))&mask);
      if(type==3){
        if(raw>=palCount)return false;
        const auto color=palette[raw];r=color[0];g=color[1];b=color[2];a=opacity[raw];
      }else{
        r=g=b=(raw*255u)/mask;
        if(type==4)a=p[depth/8];else if(transparent&&raw==key[0])a=0;
      }
    }else{
      const unsigned stride=depth/8;
      r=p[0];g=p[stride];b=p[2*stride];
      if(type==6)a=p[3*stride];
      else if(transparent){
        const bool match=depth==8?(r==key[0]&&g==key[1]&&b==key[2]):
          (word(p)==key[0]&&word(p+2)==key[1]&&word(p+4)==key[2]);
        if(match)a=0;
      }
    }
    v=a==255?rgb(r,g,b):rgb(r*a/255,g*a/255,b*a/255);
    return true;
  }
  bool sample(Sampler &target){
    for(unsigned j=target.rows.lower(y);j<target.rows.length&&target.rows.raw[j]==y;j++){
      const unsigned dest=target.rows.dest(j);
      for(unsigned i=0;i<target.cols.length;i++){
        const unsigned x=target.cols.raw[i];
        if(x<x0||(x-x0)%dx)continue;
        uint16_t v;
        if(!pixel((x-x0)/dx,v))return false;
        target.put(dest+target.cols.dest(i),v);
      }
    }
    return true;
  }
  static int paeth(int a,int b,int c){
    const int pa=abs(b-c),pb=abs(a-c),pc=abs(a+b-2*c);
    return pa<=pb&&pa<=pc?a:pb<=pc?b:c;
  }
  bool rows(Source &src,Sampler &target,const uint8_t *p,size_t n){
    while(n){
      if(pass>=7)return false;
      if(!used){
        filter=*p++;--n;
        if(filter>4)return false;
        used=1;
      }
      unsigned i=used-1;
      const unsigned end=n<rowBytes-i?i+unsigned(n):rowBytes;
      n-=end-i;
      for(;i<end;i++){
        const int left=i<bpp?0:row[i-bpp],above=row[i];
        int v=*p++;
        if(filter==1)v+=left;
        if(filter==2)v+=above;
        if(filter==3)v+=(left+above)>>1;
        if(filter==4){
          const unsigned k=i%bpp;
          v+=paeth(left,above,i<bpp?0:upperLeft[k]);upperLeft[k]=uint8_t(above);
        }
        row[i]=uint8_t(v);
      }
      used=end+1;
      if(end==rowBytes){
        if(!sample(target)||!src.active())return false;
        used=0;y+=dy;
        if(y>=height){++pass;startPass();}
      }
    }
    return true;
  }
  bool feed(Source &src,Sampler &target,const uint8_t *p,size_t n){
    while(n){
      if(done)return false;
      size_t consumed=n,produced=TINFL_LZ_DICT_SIZE-head;
      const auto status=tinfl_decompress(&inflater,p,&consumed,window,window+head,&produced,
        TINFL_FLAG_PARSE_ZLIB_HEADER|TINFL_FLAG_HAS_MORE_INPUT);
      if(status<0||(!consumed&&!produced)||!rows(src,target,window+head,produced))return false;
      p+=consumed;n-=consumed;head=(head+produced)&(TINFL_LZ_DICT_SIZE-1);
      done=status==TINFL_STATUS_DONE;
    }
    return true;
  }
  bool parse(Source &src,Sampler &target,size_t capacity,Dimensions &dims,uint16_t *out,
             unsigned w,unsigned h,const Crop &area,bool mono){
    uint8_t tag[8],check[4];
    if(!src.read(tag,8)||memcmp(tag,"\x89PNG\r\n\x1a\n",8))return false;
    bool started=false;
    for(;;){
      if(!src.read(tag,8))return false;
      const uint32_t length=be(tag),id=be(tag+4);
      constexpr uint32_t IHDR=0x49484452,IDAT=0x49444154,PLTE=0x504c5445,tRNS=0x74524e53,IEND=0x49454e44;
      if(length>src.bytes||(!started&&id!=IHDR))return false;
      if(id!=IHDR&&id!=IDAT&&id!=PLTE&&id!=tRNS&&id!=IEND){
        if(!(tag[4]&32)||!src.skip(length+4))return false;
        continue;
      }
      if((id==IHDR&&(started||length!=13))||(id==IEND&&length)||
         (id==PLTE&&(length>768||length%3))||(id==tRNS&&length>256))return false;
      uint32_t crc=mz_crc32(0,tag+4,4);
      for(uint32_t left=length;left;){
        const unsigned n=left>sizeof(block)?sizeof(block):left;
        if(!src.read(block,n))return false;
        crc=mz_crc32(crc,block,n);
        if(id==IDAT&&!feed(src,target,block,n))return false;
        left-=n;
      }
      if(!src.read(check,4)||be(check)!=crc)return false;
      if(id==IHDR){
        if(!header(dims))return false;
        if(!out)return true;
        if(!begin(capacity))return false;
        target.plan(dims,area,out,w,h,mono);started=true;
      }else if(id==PLTE){
        palCount=length/3;memcpy(palette,block,length);
      }else if(id==tRNS){
        if(type==3&&length<=palCount)memcpy(opacity,block,length);
        else if((type==0&&length==2)||(type==2&&length==6)){
          for(unsigned i=0;i<length/2;i++)key[i]=word(block+2*i);
          transparent=true;
        }else return false;
      }else if(id==IEND)return done&&pass==7&&target.complete();
    }
  }
};

inline bool png(Source &src,Sampler &target,uint8_t *buf,size_t capacity,Dimensions &dims,
                uint16_t *out,unsigned w,unsigned h,const Crop &area,bool mono){
  if(capacity<sizeof(PngStream))return false;
  auto p=new(buf) PngStream;
  const bool result=p->parse(src,target,capacity,dims,out,w,h,area,mono);
  p->~PngStream();
  return result;
}
} // namespace album
#else
namespace album {
inline bool png(Source &,Sampler &,uint8_t *,size_t,Dimensions &,uint16_t *,unsigned,unsigned,const Crop &,bool){return false;}
}
#endif
