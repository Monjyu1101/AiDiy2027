// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include <time.h>

namespace aidiy {
// 固定長の履歴。画像、送信文字列、アドレス、認証データは保存しない。
// 呼び出し側が BLE 所有者と画面転送の停止を確認し、mutex 内で操作する。
class DeviceLogs {
 public:
  enum Event : uint8_t { Boot, Advertising, Connected, Authenticated, AuthFailed,
    Disconnected, Incoming, Displayed, Rejected, LocalOn, LocalOff, Restored };
  static constexpr size_t limit=480;
  static constexpr unsigned capacity=24;
  void note(Event event,uint32_t tick){
    uint64_t at=elapsed(tick);
    if(event==Authenticated){
      session=position;
      awaitingClock=true;
    }else if(position==session){
      // 直近の接続行が上書きされる場合だけ一つ退避する。
      rows[capacity]=rows[position];
      session=capacity;
    }
    rows[position]={at,synced?origin+int64_t(at):0,zone,event,false};
    if(count<capacity)++count;
    // 先頭の起動は保持し、2件目以降を循環させる。
    if(++position==capacity)position=1;
  }
  void release(){total=selected=0;}
  bool select(const uint8_t* data,size_t size,uint32_t now){
    selected=0;
    if(size==20 && data[0]=='L' && data[1]=='T'){
      if((data[15]!='+'&&data[15]!='-')||data[19]!='#')return false;
      int64_t ms=0;
      int offset=0;
      for(size_t n=2;n<19;n++){
        if(n==15)continue;
        if(data[n]<'0'||data[n]>'9')return false;
        if(n<15)ms=ms*10+data[n]-'0';
        else offset=offset*10+data[n]-'0';
      }
      if(ms<1000000000000LL||ms>=4102444800000LL||offset>(data[15]=='-'?720:840))return false;
      zone=int16_t(data[15]=='-'?-offset:offset);
      origin=ms-int64_t(elapsed(now));
      synced=true;
      const unsigned used=count+(session==capacity?1u:0u);
      for(unsigned i=0;i<used;i++)if(!rows[i].stamp||(awaitingClock&&i==session)){
        rows[i].stamp=origin+int64_t(rows[i].ms);
        rows[i].zone=zone;
        rows[i].converted=true;
      }
      awaitingClock=false;
      return true;
    }
    if(size!=1||!data[0]||data[0]>64)return false;
    if(data[0]==1){
      total=count;
      if(count)snapshot[0]=rows[0];
      if(session==capacity)snapshot[1]=rows[capacity];
      for(unsigned i=session==capacity?2:1;i<count;i++){
        unsigned index=count<capacity?i:1+(position+i-2)%(capacity-1);
        snapshot[i]=rows[index];
      }
    }
    if(!total||(data[0]-1u)*2>=total)return false;
    selected=data[0];
    return true;
  }
  size_t read(char (&out)[limit+1]) const {
    if(!selected)return 0;
    unsigned first=(selected-1)*2;
    size_t n=0;
    if(!append(out,n,"{\"page\":%u,\"entries\":[",selected))return 0;
    for(unsigned i=first;i<total&&i<first+2;i++){
      if(i!=first&&!append(out,n,","))return 0;
      if(!entry(out,n,snapshot[i]))return 0;
    }
    if(first+2<total){
      if(!append(out,n,"],\"next\":%u}",selected+1))return 0;
    }else if(!append(out,n,"],\"next\":null}"))return 0;
    return n;
  }

 private:
  struct Record {uint64_t ms; int64_t stamp; int16_t zone; Event event; bool converted;};
  Record rows[capacity+1]{},snapshot[capacity]{};
  unsigned session=capacity+1;
  bool awaitingClock=false;
  unsigned position=0,count=0,total=0,selected=0;
  int64_t origin=0;
  int16_t zone=0;
  bool synced=false;
  uint32_t previous=0;
  uint64_t uptime=0;
  uint64_t elapsed(uint32_t tick){
    uptime+=uint32_t(tick-previous);
    previous=tick;
    return uptime;
  }
  static bool append(char* out,size_t& n,const char* literal){
    const size_t bytes=strlen(literal);
    if(bytes>limit-n)return false;
    memcpy(out+n,literal,bytes+1);
    n+=bytes;
    return true;
  }
  template<typename... Args>
  static bool append(char* out,size_t& n,const char* format,Args... args){
    const int written=snprintf(out+n,limit+1-n,format,args...);
    if(written<0||size_t(written)>limit-n)return false;
    n+=size_t(written);
    return true;
  }
  static bool entry(char* out,size_t& n,const Record& row){
    struct Text {const char *level,*device,*event;};
    static const Text labels[]={
      {"INFO","本体","起動"},{"INFO","BT","接続待機"},{"INFO","BT","接続"},
      {"INFO","本体","接続初期化"},{"WARNING","BT","認証失敗"},{"INFO","BT","切断"},
      {"DEBUG","表示装置","受信開始"},{"INFO","表示装置","表示完了"},{"WARNING","表示装置","受信中断"},
      {"DEBUG","表示装置","本体メニュー表示"},{"DEBUG","表示装置","本体メニュー終了"},
      {"INFO","表示装置","前の表示を復元"}
    };
    if(unsigned(row.event)>=sizeof(labels)/sizeof(*labels))return false;
    const Text& text=labels[row.event];
    const unsigned long long sec=row.ms/1000;
    const unsigned millisPart=unsigned(row.ms%1000);
    if(!append(out,n,"{\"時刻\":"))return false;
    if(row.stamp>0){
      time_t seconds=time_t(row.stamp/1000)+row.zone*60;
      struct tm date{};
#ifdef _WIN32
      if(gmtime_s(&date,&seconds)!=0)return false;
#else
      if(!gmtime_r(&seconds,&date))return false;
#endif
      int offset=row.zone<0?-row.zone:row.zone;
      if(!append(out,n,"\"%04d-%02d-%02dT%02d:%02d:%02d.%03d%c%02d:%02d\"",
          date.tm_year+1900,date.tm_mon+1,date.tm_mday,date.tm_hour,date.tm_min,date.tm_sec,
          int(row.stamp%1000),row.zone<0?'-':'+',offset/60,offset%60))return false;
    }else if(!append(out,n,"%llu.%03u",sec,millisPart))return false;
    return append(out,n,",\"レベル\":\"%s\",\"機器名\":\"%s\",\"イベント\":\"%s\",\"起動秒\":%llu.%03u,\"通信\":\"BT\"%s}",
      text.level,text.device,text.event,sec,millisPart,row.converted?",\"時刻補正\":true":"");
  }
};
}
