// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <new>
#include "photo_sample.h"
#include "src/JPEGDEC/JPEGDEC.h"
#include "photo_png.h"

namespace album {
// 1枚目の表示と次の1枚の準備は同一スレッド。SPIの読み取りと画面転送は重ねない。
struct Decoder {
  Source &source;
  Sampler &sampler;
  uint8_t *scratch;
  size_t capacity;
  Dimensions size;
  enum Kind {Jpeg,Png,Bmp} kind;
  bool progressive=false;

  Decoder(Source &s,Sampler &target,uint8_t *work,size_t n):
    source(s),sampler(target),scratch(work),capacity(n),kind(Jpeg){}

  static int32_t readJPEG(JPEGFILE *f,uint8_t *dst,int32_t n){
    auto &s=*static_cast<Source*>(f->fHandle);
    if(n<=0||f->iPos>=f->iSize||!s.active())return 0;
    if(n>f->iSize-f->iPos)n=f->iSize-f->iPos;
    const int32_t result=int32_t(fread(dst,1,size_t(n),s.file));
    f->iPos+=result;
    return result;
  }
  static int32_t seekJPEG(JPEGFILE *f,int32_t pos){
    auto &s=*static_cast<Source*>(f->fHandle);
    if(pos<0||pos>f->iSize||fseek(s.file,pos,SEEK_SET))return 0;
    return f->iPos=pos;
  }
  static int drawJPEG(JPEGDRAW *block){
    auto &self=*static_cast<Decoder*>(block->pUser);
    if(block->iWidthUsed<=0||block->iWidthUsed>block->iWidth||block->x<0||block->y<0)return 0;
    for(int j=0;j<block->iHeight;j++)
      self.sampler.span(block->y+j,block->x,block->iWidthUsed,block->pPixels+j*block->iWidth);
    return self.source.active()?1:0;
  }
  bool jpeg(uint16_t *out,unsigned w,unsigned h,const Crop &area,bool mono){
    if(sizeof(JPEGDEC)>capacity)return false;
    auto dec=new(scratch) JPEGDEC;
    if(!dec->open(&source,int(source.bytes),nullptr,readJPEG,seekJPEG,drawJPEG))return false;
    size.width=dec->getWidth();size.height=dec->getHeight();size.orientation=dec->getOrientation();
    if(size.orientation<1||size.orientation>8)size.orientation=1;
    progressive=dec->getJPEGType()==JPEG_MODE_PROGRESSIVE;
    bool result=size.valid();
    if(result&&out){
      unsigned scale=1;
      if(progressive)scale=8;
      else while(scale<8&&size.w()*area.w>=2*scale*w&&size.h()*area.h>=2*scale*h)scale*=2;
      Dimensions small=size;
      small.width=(small.width+scale-1)/scale;
      small.height=(small.height+scale-1)/scale;
      sampler.plan(small,area,out,w,h,mono);
      dec->setUserPointer(this);
      result=dec->decode(0,0,scale==1?0:int(scale))&&sampler.complete();
    }
    dec->close();
    return result&&source.active();
  }
  static uint32_t little(const uint8_t *p){
    return p[0]|(uint32_t(p[1])<<8)|(uint32_t(p[2])<<16)|(uint32_t(p[3])<<24);
  }
  bool bitmap(uint16_t *out,unsigned w,unsigned h,const Crop &area,bool mono){
    uint8_t header[54];
    if(!source.read(header,sizeof(header))||little(header+14)<40||little(header+30)!=0||
       header[26]!=1||header[27]!=0||header[29]||(header[28]!=24&&header[28]!=32))return false;
    const unsigned bpp=header[28]/8,offset=little(header+10);
    size.width=little(header+18);
    const int32_t signedH=int32_t(little(header+22));
    size.height=signedH<0?0u-uint32_t(signedH):unsigned(signedH);
    if(!size.valid()||offset<54||offset>=source.bytes)return false;
    const unsigned stride=(size.width*bpp+3)&~3u;
    if(size.height>(source.bytes-offset)/stride)return false;
    if(!out)return true;
    sampler.plan(size,area,out,w,h,mono);
    for(unsigned j=0;j<sampler.rows.length;j++){
      const unsigned y=sampler.rows.raw[j];
      if(j&&y==sampler.rows.raw[j-1])continue;
      const unsigned row=signedH<0?y:size.height-1-y;
      const unsigned n=capacity/bpp;
      if(!n||fseek(source.file,offset+row*stride,SEEK_SET))return false;
      for(unsigned x=0;x<size.width;x+=n){
        const auto count=size.width-x<n?size.width-x:n;
        if(!source.read(scratch,count*bpp))return false;
        auto pixels=reinterpret_cast<uint16_t*>(scratch);
        for(unsigned k=0;k<count;k++){
          const auto p=scratch+k*bpp;
          pixels[k]=rgb(p[2],p[1],p[0]);
        }
        sampler.span(y,x,count,pixels);
      }
    }
    return sampler.complete();
  }
  bool pass(uint16_t *out,unsigned w,unsigned h,const Crop &area,bool mono){
    if(!source.active()||fseek(source.file,0,SEEK_SET))return false;
    if(kind==Jpeg)return jpeg(out,w,h,area,mono);
    if(kind==Bmp)return bitmap(out,w,h,area,mono);
    return png(source,sampler,scratch,capacity,size,out,w,h,area,mono);
  }
  // 小さい元画像は輪郭の明暗だけを少し強める。色の差と平坦な部分は保つ。
  static int light(uint16_t p){return (p>>11)*2+((p>>5)&63)*2+(p&31);}
  static unsigned level(int value,int maxValue){return value<0?0:value>maxValue?maxValue:value;}
  static void enhance(Picture &pic,uint16_t *rows){
    const unsigned w=pic.storedW,h=pic.storedH;
    if(w<3||h<3)return;
    memcpy(rows,pic.pixels,w*2);
    for(unsigned y=1;y+1<h;y++){
      auto dst=pic.pixels+y*w;
      auto above=rows+((y-1)&1)*w,src=rows+(y&1)*w;
      memcpy(src,dst,w*2);
      for(unsigned x=1;x+1<w;x++){
        const auto p=src[x];
        const int d=4*light(p)-light(src[x-1])-light(src[x+1])-light(above[x])-light(dst[x+w]);
        const int edge=d/24;
        if(!edge)continue;
        const int r=p>>11,g=(p>>5)&63,b=p&31;
        const int v=edge<-3?-3:edge>3?3:edge;
        dst[x]=uint16_t((level(r+v,31)<<11)|(level(g+v*2,63)<<5)|level(b+v,31));
      }
    }
  }
  bool load(Picture &pic,const Detector &detector){
    if(!pic.pixels||!pic.w||!pic.h||pic.w>320||pic.h>240)return false;
    uint8_t magic[2];
    if(!source.read(magic,2))return false;
    if(magic[0]==0xff&&magic[1]==0xd8)kind=Jpeg;
    else if(magic[0]==137&&magic[1]=='P')kind=Png;
    else if(magic[0]=='B'&&magic[1]=='M')kind=Bmp;
    else return false;
    if(!pass(nullptr,0,0,Crop{},false))return false;
    if(pic.packed&&((pic.w|pic.h)&3u))return false;
    // 小さい画像や縮小展開されたプログレッシブJPEGは、元の画素をそのまま保持して描画時に1度だけ拡大。
    const unsigned nativeW=progressive?(size.w()+7)/8:size.w();
    const unsigned nativeH=progressive?(size.h()+7)/8:size.h();
    const bool native=pic.packed&&nativeW<=320&&nativeH<=320&&nativeW*nativeH<=pic.w*pic.h/4;
    // Adam7は離れた画素が7回に分かれて届くため、同じ容量に直接書けるRGB565を使う。
    pic.direct=native||size.interlaced;
    const unsigned shrink=pic.packed&&pic.direct?2:1;
    const unsigned targetW=native?nativeW:pic.w/shrink,targetH=native?nativeH:pic.h/shrink;
    if(pic.blocked()){
      if(capacity<sizeof(blocks::Encoder)+sizeof(JPEGDEC))return false;
      capacity=(capacity-sizeof(blocks::Encoder))&~size_t(7);
      sampler.encoder=new(scratch+capacity) blocks::Encoder;
    }
    Face face;
    const unsigned longSide=size.w()>size.h()?size.w():size.h();
    const unsigned w=(size.w()*128+longSide/2)/longSide,h=(size.h()*128+longSide/2)/longSide;
    const unsigned limit=targetW*targetH;
    pic.storedW=targetW;pic.storedH=targetH;pic.area=Crop{};
    if(detector.data&&w>=20&&h>=20&&w*h<=capacity&&limit>=320){
      // 原画の展開は1回。回転後の縦横比に合わせて、同じ画素数のバッファを縦長・横長に使う。
      const unsigned width=unsigned(sqrtf(float(limit)*size.w()/size.h())+.5f);
      pic.storedW=native?nativeW:width>320?320:width;
      if(pic.blocked()){
        const unsigned minimum=((limit+319)/320+3)&~3u;
        pic.storedW=(pic.storedW+2)&~3u;
        if(pic.storedW<minimum)pic.storedW=minimum;
      }
      const unsigned height=limit/pic.storedW;
      pic.storedH=height>320?320:height;
      if(pic.blocked())pic.storedH&=~3u;
      if(!pass(pic.pixels,pic.storedW,pic.storedH,Crop{},false))return false;
      // 展開器が終わった作業領域を検出用の濃淡画像に再利用する。
      Dimensions small;small.width=pic.storedW;small.height=pic.storedH;
      sampler.encoder=nullptr;
      sampler.plan(small,Crop{},reinterpret_cast<uint16_t*>(scratch),w,h,true);
      uint16_t decoded[320];
      for(unsigned y=0;y<small.height;y++){
        if(!source.active())return false;
        if(pic.blocked())blocks::row(pic.pixels,small.width,y,decoded);
        sampler.span(y,0,small.width,pic.blocked()?decoded:pic.pixels+y*small.width);
      }
      if(!sampler.complete()||!detector.find(scratch,w,h,face,source.pump))return false;
      pic.area.fit(size.w(),size.h(),face);
    }else if(native){
      if(!pass(pic.pixels,targetW,targetH,Crop{},false))return false;
      pic.area.fit(size.w(),size.h(),face);
    }else{
      // 極端に細長い写真では、中央の表示範囲に全画素を割り当てる。
      Crop center;center.fit(size.w(),size.h(),face);
      if(!pass(pic.pixels,targetW,targetH,center,false))return false;
    }
    if(native)enhance(pic,reinterpret_cast<uint16_t*>(scratch));
    pic.motion.plan(pic.area,face);
    pic.face=face.w>0;
    return true;
  }
};

inline bool loadPhoto(FILE *file,Picture &pic,const Detector &detector,void *work,size_t bytes,Pump pump=always){
  // 最後に表示したPCのメッセージがない場合だけ、その保存場所を作業用に借りる。
  constexpr size_t header=(sizeof(Sampler)+7)&~size_t(7);
  if(bytes<header+sizeof(JPEGDEC)||!file)return false;
  auto target=new(work) Sampler;
  Source input(file,pump);
  Decoder decoder(input,*target,static_cast<uint8_t*>(work)+header,bytes-header);
  return decoder.load(pic,detector);
}
} // namespace album
