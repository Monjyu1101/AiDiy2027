// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <cstdio>
#include <fstream>
#include <vector>
#include "../aidiy_esp32dsp/firmware/esp32dsp/text.h"

int main(int argc,char **argv){
  assert(argc==3);
  std::ifstream source(argv[1],std::ios::binary),cases(argv[2],std::ios::binary);
  assert(source&&cases);
  const std::vector<uint8_t> font{std::istreambuf_iterator<char>(source),{}};
  aidiy::Receiver r;
  unsigned count=0;
  uint8_t header[8]={1},payload[526],expected[9604];
  while(cases.read(reinterpret_cast<char*>(header+1),7)){
    const unsigned n=aidiy::le16(header+2);
    assert(n>=6&&n<=sizeof(payload));
    assert(cases.read(reinterpret_cast<char*>(payload),n));
    assert(cases.read(reinterpret_cast<char*>(expected),sizeof(expected)));
    auto compare=[&](){
      assert(r.state==aidiy::Ready);
      assert(aidiy::expandText(r,font.data(),font.size()));
      assert(!memcmp(expected,r.pixels,sizeof(expected)));
      r.state=aidiy::Shown;
      uint8_t status[4];r.status(status);
      assert(status[0]==3&&status[1]==3&&aidiy::le16(status+2)==n);
    };
    if(n+6<=128){
      uint8_t one[128]={5,header[1]};
      memcpy(one+2,header+4,4);memcpy(one+6,payload,n);
      r.accept(one,n+6,0);compare();
      one[2]^=1;r.accept(one,n+6,0);assert(r.state==aidiy::Invalid);
    }
    r.accept(header,8,0);
    for(unsigned pos=0;pos<n;pos+=17){
      const unsigned length=n-pos<17?n-pos:17;
      uint8_t packet[20]={2,uint8_t(pos),uint8_t(pos>>8)};
      memcpy(packet+3,payload+pos,length);r.accept(packet,length+3,pos);
    }
    uint8_t done=3;r.accept(&done,1,n);compare();count++;
  }
  assert(count==528);
  r.mode=5;r.size=6;r.pixels[4]=12;r.pixels[5]=0;
  assert(!aidiy::expandText(r,font.data(),15));
  r.pixels[4]=11;assert(!aidiy::expandText(r,font.data(),font.size()));
  r.pixels[4]=97;assert(!aidiy::expandText(r,font.data(),font.size()));
  r.pixels[4]=28;r.pixels[5]=3;assert(!aidiy::expandText(r,font.data(),font.size()));
  r.pixels[5]=0;r.size=8;r.pixels[6]=r.pixels[7]=255;
  assert(!aidiy::expandText(r,font.data(),font.size()));
  r.size=10;memset(r.pixels+6,10,4);r.pixels[7]=r.pixels[9]=0;r.pixels[4]=96;
  assert(!aidiy::expandText(r,font.data(),font.size()));
  for(const auto bad:{0,4,7,527,528,65535}){
    uint8_t wrong[8]={1,6,uint8_t(bad),uint8_t(bad>>8)};
    r.accept(wrong,sizeof(wrong),0);assert(r.state==aidiy::Invalid);
  }
  std::printf("%u previews matched all firmware pixels, single/fragmented packets, bad payloads rejected\n",count);
}
