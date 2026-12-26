#include <cassert>
#include <cstdio>
#include "../aidiy_esp32dsp/firmware/esp32dsp/receiver.h"
int main(){
  aidiy::DisplayLink connection;
  assert(!connection.authenticate(0,false)&&connection.idle());
  assert(!connection.connect(connection.none)&&!connection.authorized(connection.none,true));
  for(int authFirst=0;authFirst<=1;authFirst++){
    if(authFirst)assert(connection.authenticate(0,true));
    else assert(connection.connect(0));
    assert(!connection.authorized(0,false));
    assert(connection.authenticate(0,true)&&connection.connect(0));
    assert(connection.authorized(0,true));
    assert(!connection.connect(1)&&!connection.authenticate(1,true)&&!connection.authorized(1,true));
    assert(!connection.disconnect(1)&&connection.authorized(0,true));
    assert(connection.disconnect(0)&&connection.idle()&&!connection.authorized(0,true));
  }
  aidiy::Receiver r;
  assert(aidiy::crc32(reinterpret_cast<const uint8_t*>("123456789"),9)==0xcbf43926u);
  auto send=[&](int mode,uint16_t size,int chunk,bool good){
    r.reset();
    uint8_t image[28802]={};
    for(unsigned i=0;i<size;i++)image[i]=i%251;
    uint32_t crc=aidiy::crc32(image,size)+(good?0:1);
    uint8_t header[]={1,uint8_t(mode),uint8_t(size),uint8_t(size>>8),uint8_t(crc),uint8_t(crc>>8),uint8_t(crc>>16),uint8_t(crc>>24)};
    r.accept(header,sizeof(header),1);
    assert(r.state==aidiy::Receiving);
    for(unsigned i=0;i<size;){
      auto n=size-i<unsigned(chunk)?size-i:unsigned(chunk);
      uint8_t packet[128]={2,uint8_t(i),uint8_t(i>>8)};
      memcpy(packet+3,image+i,n);r.accept(packet,n+3,i+2);
      i+=n;
    }
    assert(r.received==size&&memcmp(image,r.pixels,size)==0);
    uint8_t commit=3;r.accept(&commit,1,size+1);
    assert(r.state==(good?aidiy::Ready:aidiy::Invalid));
    if(good)r.accept(header,sizeof(header),size+2); // 描画中は次の送信で置き換えない
    if(good)assert(r.state==aidiy::Ready);
  };
  send(1,9604,17,true);send(2,9604,125,true);
  send(3,28802,17,true);send(4,28802,125,true);send(4,28802,17,false);
  uint8_t frame[28802]={};
  frame[1]=0xf8;frame[2]=0x1f;frame[4]=128; // 赤い文字・青背景
  assert(aidiy::pixel(frame,1,0,0)==0xf800 && aidiy::pixel(frame,1,1,0)==0x001f);
  frame[2]=0x1c;frame[3]=0x03;frame[2+160]=0xe0;
  frame[2+aidiy::IMAGE_BYTES]=32; // 横画面2行目の背景と第3ピクセルの文字
  assert(aidiy::pixel(frame,4,0,0)==0x07e0 && aidiy::pixel(frame,4,0,2)==0xf800);
  assert(aidiy::pixel(frame,4,2,0)==0xf800 && aidiy::pixel(frame,4,3,0)==0x001f);
  uint8_t response[4];r.status(response);assert(response[0]==3);
  r.reset();uint8_t bad[]={1,2,1,0,0,0,0,0};r.accept(bad,8,0);assert(r.state==aidiy::Invalid);
  uint8_t header[]={1,2,132,37,0,0,0,0};r.accept(header,8,10);assert(r.state==aidiy::Receiving);
  uint8_t wrongOffset[]={2,1,0,0};r.accept(wrongOffset,4,11);assert(r.state==aidiy::Invalid);
  r.accept(header,8,10);r.expire(15010);assert(r.state==aidiy::Idle);
  r.accept(header,8,15011);uint8_t abort=4;r.accept(&abort,1,15012);assert(r.state==aidiy::Idle);
  std::puts("ESP32 firmware receiver: modes, CRC, order, timeout, abort OK");
}
