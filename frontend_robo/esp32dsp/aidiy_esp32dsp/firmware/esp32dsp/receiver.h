// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stddef.h>
#include <stdint.h>
#include <string.h>

namespace aidiy {
// 登録済みのPCでは暗号化完了が接続通知よりも先に届くことがある。
// 最初の1台をどちらの通知でも確定し、同じハンドルの後続通知は受け入れる。
struct DisplayLink {
  static constexpr uint16_t none=0xffff;
  uint16_t active=none;
  bool idle() const {return active==none;}
  bool connect(uint16_t handle){
    if(handle==none)return false;
    if(idle())active=handle;
    return active==handle;
  }
  bool authenticate(uint16_t handle,bool encrypted){return encrypted&&connect(handle);}
  bool authorized(uint16_t handle,bool encrypted) const {return encrypted&&!idle()&&handle==active;}
  bool disconnect(uint16_t handle){
    if(idle()||active!=handle)return false;
    active=none;return true;
  }
};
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
inline bool landscape(uint8_t mode){return mode==2||mode==4||mode==6||mode==8;}
inline bool progressive(uint8_t mode){return mode==7||mode==8;}
inline bool withImage(uint8_t mode){return mode==3||mode==4||progressive(mode);}
inline bool withText(uint8_t mode){return mode==5||mode==6;}
inline uint16_t frameSize(uint8_t mode){
  if(withImage(mode))return 2+IMAGE_BYTES+MASK_BYTES;
  return mode==1||mode==2?4+MASK_BYTES:0;
}
inline bool validSize(uint8_t mode,uint16_t n){
  return withText(mode)?n>=6&&n<=526&&n%2==0:n&&n==frameSize(mode);
}
inline uint16_t rgb332To565(uint8_t p){
  return (((p>>5)*31/7)<<11)|((((p>>2)&7)*63/7)<<5)|((p&3)*31/3);
}
inline uint16_t pixel(const uint8_t *bytes,uint8_t mode,unsigned x,unsigned y){
  const auto width=landscape(mode)?320u:240u;
  // モード7・8は背景1行と、その上に重ねる等倍の文字マスク2行を一組にする。
  if(progressive(mode)){
    const auto pair=bytes+2+(y/2)*(width*3/4);
    const auto mask=pair+width/2+(y%2)*(width/8);
    return mask[x/8]&(128>>(x%8))?le16(bytes):rgb332To565(pair[x/2]);
  }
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
  uint16_t drawn=0;
  bool restorePending=false;
  // BLEコールバックから液晶には触らない。上書きした行があるときだけloopで戻す。
  void cancelPreview(){
    if(drawn){drawn=0;restorePending=true;}
  }
  void reset(){cancelPreview();state=Idle;size=received=0;}
  void reject(){cancelPreview();state=Invalid;}
  uint16_t drawableRows() const {
    if(!progressive(mode)||(state!=Receiving&&state!=Ready)||received<2)return 0;
    const uint16_t pairBytes=landscape(mode)?240:180;
    // 最後の2行は全体のCRC32に合格するまで保留する。
    if(state==Receiving&&received==size)return (received-2)/pairBytes*2-2;
    return (received-2)/pairBytes*2;
  }
  void expire(uint32_t now){if(state==Receiving&&uint32_t(now-last)>=15000)reset();}
  void accept(const uint8_t *data,size_t n,uint32_t now){
    expire(now);
    if(state==Ready)return; // loopが描画を終えるまで別フレームで上書きしない
    if(!n||n>128){reject();return;}
    if(data[0]==4&&n==1){reset();return;}
    // 短文は1回の応答付き書き込みで確定。CRC32には本文と配色・書体・サイズを含める。
    if(data[0]==5&&n>=12){
      cancelPreview();
      mode=data[1];size=n-6;received=0;
      if(!withText(mode)||!validSize(mode,size)||le32(data+2)!=crc32(data+6,size)){
        reject();return;
      }
      memcpy(pixels,data+6,size);received=size;state=Ready;return;
    }
    if(data[0]==1&&n==8){
      cancelPreview();
      mode=data[1];size=le16(data+2);expected=le32(data+4);received=0;
      state=validSize(mode,size)?Receiving:Invalid;
      last=now;return;
    }
    if(state!=Receiving){reject();return;}
    if(data[0]==2&&n>3&&le16(data+1)==received&&n-3<=size_t(size-received)){
      memcpy(pixels+received,data+3,n-3);received+=n-3;last=now;return;
    }
    if(data[0]==3&&n==1&&received==size&&crc32(pixels,received)==expected){state=Ready;return;}
    reject();
  }
  void status(uint8_t out[4]) const {out[0]=VERSION;out[1]=state;out[2]=received&255;out[3]=received>>8;}
};
}
