// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <fstream>
#include <vector>
#include "../aidiy_esp32dsp/firmware/esp32dsp/boot.h"

int main(int argc,char **argv){
  assert(argc==3);
  std::ifstream file(argv[1],std::ios::binary),icon(argv[2],std::ios::binary);
  const std::vector<uint8_t> font{std::istreambuf_iterator<char>(file),{}};
  uint16_t logo[64*64];
  assert(icon.read(reinterpret_cast<char*>(logo),sizeof(logo))&&icon.peek()==EOF);
  displayui::View view;
  assert(!view.open(font.data(),font.size()-1));
  // 1字の最小データで、連続数の不足と超過を検出する。
  uint8_t runs[]={'U','I','A','1',1,0,0,0, 65,0,16,0,0,0,0,0, 8,0x84,1,0,0,0xff,2};
  assert(view.open(runs,sizeof(runs)));
  runs[22]=0;assert(!view.open(runs,sizeof(runs)));
  runs[22]=3;assert(!view.open(runs,sizeof(runs)));
  assert(!view.open(runs,sizeof(runs)-1));
  assert(view.open(font.data(),font.size()));
  const char *name="AiDiy ESP32 Display";
  const auto check=[&](const char *text,int size){
    for(;*text;text++)assert(view.font.find(*text,size));
  };
  check(name,28);
  check(displayui::PROJECT_URL,15);
  check("Bluetooth ready",20);
  for(const char *text:{"Starting Bluetooth...","Bluetooth init failed","Bluetooth MTU failed","Bluetooth start failed"})check(text,15);
  for(const char16_t *sd:{u"SD 検索中",u"SD 未検出",u"SD 読込エラー",u"images 写真なし",u"SD 写真なし",u"images 123456枚"}){
    for(int y=152;y<176;y+=view.Rows)displayui::drawBoot(view,y,logo,name,"Bluetooth ready",sd,true);
  }
  const auto render=[&](const char *path,const char16_t *status,bool problem){
    std::ofstream frame(path,std::ios::binary);
    for(int y=0;y<view.H;y+=view.Rows){
      displayui::drawBoot(view,y,logo,name,"Bluetooth ready",status,problem);
      frame.write(reinterpret_cast<const char*>(view.pixels),sizeof(view.pixels));
    }
    assert(frame.good());
  };
  render("boot.rgb565",nullptr,false);
  render("boot-photos.rgb565",u"images 125枚",false);
  render("boot-no-card.rgb565",u"SD 未検出",true);
}
