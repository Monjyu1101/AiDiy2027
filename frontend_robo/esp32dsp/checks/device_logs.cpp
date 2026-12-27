// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <cstdio>
#include <cstring>
#include "../aidiy_esp32dsp/firmware/esp32dsp/device_logs.h"

int main(){
  using Logs=aidiy::DeviceLogs;
  Logs logs;
  char out[Logs::limit+1]={};
  uint8_t page=1;
  assert(!logs.read(out));
  logs.note(Logs::Boot,0);
  logs.note(Logs::Connected,200);
  assert(logs.select(&page,1,200)&&logs.read(out));
  assert(std::strstr(out,"\"時刻\":0.200"));
  const char clock[]="LT1798190100000+540#";
  auto set=[&](const char* line,uint32_t now){
    return logs.select(reinterpret_cast<const uint8_t*>(line),std::strlen(line),now);
  };
  assert(!set("LT1798190100000+999#",220));
  assert(!set("LT1798190100000-721#",220));
  assert(!set("LT179819010000X+540#",220));
  logs.note(Logs::Authenticated,250);
  assert(set(clock,250)&&!logs.read(out));
  logs.note(Logs::Displayed,725);
  assert(logs.select(&page,1,800));
  logs.note(Logs::Rejected,825); // 途中の追加は次の一括取得で確認
  for(page=1;page<=2;page++){
    if(page>1)assert(logs.select(&page,1,830));
    const size_t n=logs.read(out);
    assert(n&&n==std::strlen(out)&&n<=480);
    std::puts(out);
  }
  assert(!logs.select(&page,1,840)&&!logs.read(out));
  logs.release();
  page=2;
  assert(!logs.select(&page,1,900));
  assert(set("LT1798190101000-210#",1000));
  for(unsigned i=0;i<30;i++)logs.note(Logs::Rejected,1100+i);
  for(page=1;page<=12;page++){
    assert(logs.select(&page,1,1500));
    assert(logs.read(out)&&std::strlen(out)<=480);
    std::puts(out);
  }
  logs.release();
  assert(!logs.read(out));
  logs.note(Logs::Connected,1520);
  logs.note(Logs::Authenticated,1530);
  assert(set("LT1798190102000+540#",1540));
  page=12;
  uint8_t start=1;
  assert(logs.select(&start,1,1560)&&logs.read(out));
  assert(std::strstr(out,"2026-12-25T18:14:59.750+09:00"));
  assert(logs.select(&page,1,1560)&&logs.read(out));
  assert(std::strstr(out,"2026-12-25T18:15:01.990+09:00"));
  Logs rollover;
  rollover.note(Logs::Boot,0);
  rollover.note(Logs::Advertising,0xfffffff0);
  rollover.note(Logs::Connected,0x10);
  page=1;assert(rollover.select(&page,1,0));
  page=2;assert(rollover.select(&page,1,0));
  assert(rollover.read(out)&&std::strstr(out,"4294967.312"));
}
