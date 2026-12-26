// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "receiver.h"

namespace displayui {
// make_ui_font.py が出力する実寸字形。サイズと文字コードの順にフラッシュ上で検索する。
struct UiFont {
  const uint8_t *index=nullptr,*data=nullptr;
  unsigned count=0;

  bool open(const uint8_t *bytes,size_t size){
    count=0;
    if(size<8||memcmp(bytes,"UIA1",4)!=0)return false;
    const unsigned n=aidiy::le32(bytes+4);
    if(!n||n>(size-8)/8)return false;
    index=bytes+8;data=index+n*8;
    const size_t length=size-8-n*8;
    if(length<5)return false;
    for(unsigned i=0;i<n;i++){
      const auto entry=index+i*8;
      if(i&&aidiy::le32(entry-8)>=aidiy::le32(entry))return false;
      const unsigned pos=aidiy::le32(entry+4);
      const size_t end=i+1<n?aidiy::le32(entry+12):length;
      if(pos>length-5||end>length||end<pos+5)return false;
      const auto g=data+pos;
      if(!g[0])return false;
      const unsigned bytes=((g[1]&127)*g[2]+1)/2;
      if(g[1]&128){
        unsigned used=0;
        for(const uint8_t *p=g+5;p<data+end;){
          const uint8_t value=*p++;
          if(value==0||value==255){
            if(p>=data+end||!*p)return false;
            used+=*p++;
          }else used++;
          if(used>bytes)return false;
        }
        if(used!=bytes)return false;
      }else if(end-pos-5!=bytes)return false;
    }
    count=n;
    return true;
  }

  // 幅の上位ビットが1の字形だけ、同じ色の連続数を読んで描画位置まで進める。
  // 展開バッファを用意せず、上から下へ読む8行の範囲だけを合成する。
  struct Reader {
    const uint8_t *p;
    bool runs;
    unsigned end=0,value=0;
    explicit Reader(const uint8_t *g):p(g+5),runs((g[1]&128)!=0){}
    unsigned alpha(unsigned pos){
      if(runs){
        while(end<=pos/2){
          value=*p++;
          end+=(value==0||value==255)?*p++:1;
        }
      }else value=p[pos/2];
      return pos%2?value&15:value>>4;
    }
  };

  const uint8_t *find(uint16_t code,unsigned size) const {
    const uint32_t key=(size<<16)|code;
    unsigned left=0,right=count;
    while(left<right){
      const unsigned mid=(left+right)/2;
      const auto p=index+mid*8;
      const auto value=aidiy::le32(p);
      if(value==key)return data+aidiy::le32(p+4);
      if(value<key)left=mid+1;else right=mid;
    }
    return nullptr;
  }

  static uint16_t blend(uint16_t bg,uint16_t fg,unsigned alpha){
    if(alpha==15)return fg;
    const auto mix=[=](unsigned a,unsigned b){return (a*(15-alpha)+b*alpha+7)/15;};
    return (mix(bg>>11,fg>>11)<<11)|(mix((bg>>5)&63,(fg>>5)&63)<<5)|mix(bg&31,fg&31);
  }
};
} // namespace displayui
