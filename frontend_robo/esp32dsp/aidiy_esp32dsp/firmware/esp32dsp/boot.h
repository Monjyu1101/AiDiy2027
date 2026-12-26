// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "ui_draw.h"

namespace displayui {
constexpr char PROJECT_URL[]="https://github.com/Monjyu1101/AiDiy2027";
// PROJECT_URLのQRコード。Version 3、誤り訂正M、マスク5。各行の最下位ビットが左端。
constexpr uint32_t PROJECT_QR[29]={
  0x1fc5a27f,0x10460f41,0x175cb55d,0x175a015d,0x175aa25d,0x10553841,
  0x1fd5557f,0x00180900,0x0e6b6d41,0x0da89a34,0x01119df9,0x023016ac,
  0x10d565f6,0x19d1b73e,0x0734f1d4,0x15887837,0x06aedacc,0x1dc9151d,
  0x130ee95b,0x00505e01,0x1dfe1865,0x0310bd00,0x075df67f,0x191c3c41,
  0x1bfdaa5d,0x16391e5d,0x0ffdae5d,0x16c0f641,0x05ce777f
};

// タッチメニューの8行バッファを共用し、待受時だけフラッシュから読み出す。
inline void drawBoot(View &v,int y,const uint16_t *logo,const char *name,const char *status,const char16_t *photos=nullptr,bool problem=false){
  v.top=y;
  v.rect(0,y,View::W,View::Rows,View::night);
  v.label(160,6,name,28,View::ink);
  v.rect(16,43,288,1,View::edge);

  constexpr int left=56,top=59;
  v.rect(left-1,top-1,66,66,View::sky);
  for(int row=bound(y-top,0,64);row<bound(y+View::Rows-top,0,64);row++){
    memcpy(v.pixels+(top+row-y)*View::W+left,logo+row*64,64*sizeof(uint16_t));
  }
  const bool ready=strcmp(status,"Bluetooth ready")==0;
  v.label(88,134,status,ready?20:15,ready?View::mint:View::amber);
  if(ready&&photos)v.label(88,156,photos,16,problem?View::amber:View::sky);

  // 1モジュール3ピクセル、四辺に4モジュールの白い余白を確保する。
  constexpr int x0=188,y0=53,scale=3,margin=4,side=(29+2*margin)*scale;
  v.rect(x0,y0,side,side,0xffff);
  for(int row=0;row<29;row++){
    const int py=y0+(row+margin)*scale;
    if(py>=y+View::Rows||py+scale<=y)continue;
    for(int col=0;col<29;col++){
      if(PROJECT_QR[row]&(1u<<col))v.rect(x0+(col+margin)*scale,py,scale,scale,0);
    }
  }
  v.label(160,178,PROJECT_URL,15,0x865f);
  v.rect(0,bootMenuTop,View::W,View::H-bootMenuTop,View::panel);
  v.label(160,215,u"3回タップでメニュー",16,View::ink);
}
} // namespace displayui
