// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "receiver.h"
#if defined(ARDUINO_ARCH_ESP32) || defined(AIDIY_TEST_TINFL)
#define MINIZ_NO_ZLIB_COMPATIBLE_NAMES
#include <miniz.h>
#endif

namespace aidiy {
// フラッシュ中の字形を直接参照する。字形の並びは文字コードの昇順。
struct Font {
  const uint8_t *index,*bits;
  unsigned side,count,stride;
  size_t remaining=0;
  bool packed=false;
  unsigned loaded=~0u;

  bool open(const uint8_t *data,size_t length,unsigned face){
    if(face>=3||length<16)return false;
    packed=memcmp(data,"ADZ1",4)==0;
    if(!packed&&memcmp(data,"ADJ1",4)!=0)return false;
    const size_t offset=le32(data+4+face*4);
    if(offset<16||offset>length-4)return false;
    side=le16(data+offset);count=le16(data+offset+2);
    if(side<12||side>32||!count)return false;
    stride=(side*side+7)/8;
    if(count>(length-offset-4)/3)return false;
    index=data+offset+4;bits=index+3*count;
    remaining=length-(bits-data);
    return packed?4*((count+15)/16+1)<=remaining:count*stride<=remaining;
  }
  const uint8_t *glyph(unsigned id,Receiver &r){
    if(id>=count)return nullptr;
    if(!packed)return bits+id*stride;
#if defined(ARDUINO_ARCH_ESP32) || defined(AIDIY_TEST_TINFL)
    // 文字専用パケットでは画像用バッファの後半が空く。デコーダをスタックに載せない。
    constexpr unsigned work=10240;
    static_assert(work+4+sizeof(tinfl_decompressor)+16*128<=sizeof(r.pixels),"font work area");
    auto inflater=reinterpret_cast<tinfl_decompressor*>((uintptr_t(r.pixels+work)+3)&~uintptr_t(3));
    auto block=reinterpret_cast<uint8_t*>(inflater+1);
    const unsigned group=id/16;
    if(group!=loaded){
      const auto a=le32(bits+group*4),b=le32(bits+group*4+4);
      if(a>=b||b>remaining)return nullptr;
      size_t n=b-a,expected=stride*(count-group*16<16?count-group*16:16),out=expected;
      tinfl_init(inflater);
      if(tinfl_decompress(inflater,bits+a,&n,block,block,&out,
          TINFL_FLAG_PARSE_ZLIB_HEADER|TINFL_FLAG_USING_NON_WRAPPING_OUTPUT_BUF)!=TINFL_STATUS_DONE||
          out!=expected||n!=b-a)return nullptr;
      loaded=group;
    }
    return block+(id%16)*stride;
#else
    (void)r;
    return nullptr;
#endif
  }
  unsigned find(uint16_t code) const {
    unsigned left=0,right=count;
    while(left<right){
      const unsigned mid=(left+right)/2;
      const auto key=le16(index+3*mid);
      if(key==code)return mid;
      if(key<code)left=mid+1;else right=mid;
    }
    return count;
  }
  unsigned advance(unsigned id,unsigned size) const {
    if(id>=count)return 0;
    const unsigned w=index[3*id+2];
    return w<=side?(w*size+side/2)/side:0;
  }
};

// 文字データは最大526バイト。画像用バッファの空き領域に退避し、既存の描画処理と同じ
// RGB565の2色と1ビットの文字マスクに展開する。改行と末尾の省略はPCで決定済み。
inline bool expandText(Receiver &r,const uint8_t *data,size_t length){
  if(!withText(r.mode)||!validSize(r.mode,r.size))return false;
  const unsigned width=landscape(r.mode)?320:240,height=landscape(r.mode)?240:320;
  auto mask=r.pixels+4;
  auto text=mask+MASK_BYTES;
  const unsigned size=r.pixels[4],face=r.pixels[5],chars=(r.size-6)/2;
  Font font;
  if(size<12||size>96||!font.open(data,length,face))return false;
  memcpy(text,r.pixels+6,2*chars);
  memset(mask,0,MASK_BYTES);
  const unsigned step=(size*124+99)/100;
  unsigned lines=1;
  for(unsigned i=0;i<chars;i++)if(le16(text+i*2)==10)lines++;
  const unsigned block=size+step*(lines-1);
  if(block>height-24)return false;
  unsigned top=(height-block)/2;
  for(unsigned begin=0;begin<=chars;){
    unsigned end=begin,lineWidth=0;
    while(end<chars){
      const uint16_t code=le16(text+2*end);
      if(code==10)break;
      const unsigned advance=font.advance(font.find(code),size);
      if(!advance||lineWidth+advance>width-24)return false;
      lineWidth+=advance;end++;
    }
    unsigned left=(width-lineWidth)/2;
    for(unsigned i=begin;i<end;i++){
      const unsigned id=font.find(le16(text+2*i));
      const unsigned advance=font.advance(id,size);
      const auto glyph=font.glyph(id,r);
      if(!glyph)return false;
      for(unsigned y=0;y<size;y++){
        const unsigned row=((2*y+1)*font.side/(2*size))*font.side;
        for(unsigned x=0;x<advance;x++){
          const unsigned src=row+(2*x+1)*font.side/(2*size);
          const unsigned dst=(top+y)*width+left+x;
          if(glyph[src/8]&(128>>(src%8)))mask[dst/8]|=128>>(dst%8);
        }
      }
      left+=advance;
    }
    begin=end+1;top+=step;
  }
  return true;
}
} // namespace aidiy
