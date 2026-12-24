// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <string.h>

namespace aidiy {
enum State : uint8_t {Idle, Receiving, Ready, Shown, Invalid, Local};
inline uint16_t le16(const uint8_t *p){return uint16_t(p[0])|(uint16_t(p[1])<<8);}
inline uint32_t le32(const uint8_t *p){return uint32_t(le16(p))|(uint32_t(le16(p+2))<<16);}
inline uint32_t crc32(const uint8_t *data,size_t size){
  uint32_t crc=0xffffffffu;
  while(size--){crc^=*data++;for(int i=0;i<8;i++)crc=(crc>>1)^((0u-(crc&1u))&0xedb88320u);}
  return ~crc;
}
constexpr uint8_t VERSION=3;
constexpr uint16_t MASK_BYTES=9600, IMAGE_BYTES=19200;
inline bool landscape(uint8_t mode){return mode==2||mode==4||mode==6;}
inline bool withImage(uint8_t mode){return mode==3||mode==4;}
inline bool withText(uint8_t mode){return mode==5||mode==6;}
inline uint16_t frameSize(uint8_t mode){
  return mode>=1&&mode<=4?2+(withImage(mode)?IMAGE_BYTES:2)+MASK_BYTES:0;
}
inline bool validSize(uint8_t mode,uint16_t n){
  return withText(mode)?n>=6&&n<=526&&n%2==0:n&&n==frameSize(mode);
}
inline uint16_t rgb332To565(uint8_t p){
  return (((p>>5)*31/7)<<11)|((((p>>2)&7)*63/7)<<5)|((p&3)*31/3);
}
inline uint16_t pixel(const uint8_t *bytes,uint8_t mode,unsigned x,unsigned y){
  const auto width=landscape(mode)?320u:240u;
  const bool image=withImage(mode);
  const auto mask=bytes+(image?2+IMAGE_BYTES:4);
  const auto i=y*width+x;
  if(mask[i/8]&(128>>(i%8)))return le16(bytes);
  return image?rgb332To565(bytes[2+(y/2)*(width/2)+x/2]):le16(bytes+2);
}
struct Receiver {
  uint8_t pixels[2+IMAGE_BYTES+MASK_BYTES];
  State state=Idle;
  uint16_t size=0,received=0;
  uint8_t mode=0;
  uint32_t expected=0,last=0;
  void reset(){state=Idle;size=received=0;}
  void expire(uint32_t now){if(state==Receiving&&uint32_t(now-last)>=15000)reset();}
  void accept(const uint8_t *data,size_t n,uint32_t now){
    expire(now);
    if(!n||n>128){state=Invalid;return;}
    if(state==Ready)return; // loopが描画を終えるまで別フレームで上書きしない
    if(data[0]==4&&n==1){reset();return;}
    // 短文は1回の応答付き書き込みで確定。CRC32には本文と配色・書体・サイズを含める。
    if(data[0]==5&&n>=12){
      mode=data[1];size=n-6;received=0;
      if(!withText(mode)||!validSize(mode,size)||le32(data+2)!=crc32(data+6,size)){
        state=Invalid;return;
      }
      memcpy(pixels,data+6,size);received=size;state=Ready;return;
    }
    if(data[0]==1&&n==8){
      mode=data[1];size=le16(data+2);expected=le32(data+4);received=0;
      state=validSize(mode,size)?Receiving:Invalid;
      last=now;return;
    }
    if(state!=Receiving){state=Invalid;return;}
    if(data[0]==2&&n>3&&le16(data+1)==received&&n-3<=size_t(size-received)){
      memcpy(pixels+received,data+3,n-3);received+=n-3;last=now;return;
    }
    if(data[0]==3&&n==1&&received==size&&crc32(pixels,received)==expected){state=Ready;return;}
    state=Invalid;
  }
  void status(uint8_t out[4]) const {out[0]=VERSION;out[1]=state;out[2]=received&255;out[3]=received>>8;}
};
}
