// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stdint.h>

namespace album {
struct Playback {
  static constexpr uint32_t IdleMs=30000,RetryMs=15000,SlideMs=12000,FadeMs=1500,FrameMs=150;
  enum Action {Prepare,Show,Animate,Blend,Wait};
  bool visible=false,ready=false,single=false;
  unsigned front=0,alpha=0,blends=0;
  bool fading=false;
  uint32_t started=0,drawn=0,fadeStart=0;
  unsigned back() const {return visible?1-front:0;}
  Action action(uint32_t now){
    if(!ready&&(!visible||!single))return Prepare;
    if(ready&&!visible)return Show;
    if(ready&&uint32_t(now-started)>=SlideMs){
      // 次の準備が遅れた場合も、準備完了後にフェードを開始する。
      if(!fading){fading=true;fadeStart=now;alpha=blends=0;}
      const uint32_t elapsed=now-fadeStart;
      if(elapsed>=FadeMs){alpha=32;return Show;}
      const unsigned a=elapsed*32/FadeMs;
      if(alpha==a)return Wait;
      alpha=a;++blends;
      return Blend;
    }
    if(visible&&uint32_t(now-drawn)>=FrameMs)return Animate;
    return Wait;
  }
  void presented(uint32_t now){
    front=back();visible=true;ready=fading=false;started=drawn=now;
  }
  float progress(uint32_t now) const {
    const auto elapsed=uint32_t(now-started);
    if(!single)return elapsed>=SlideMs?1.f:float(elapsed)/SlideMs;
    const auto tick=elapsed%(SlideMs*2);
    return float(tick<SlideMs?tick:SlideMs*2-tick)/SlideMs;
  }
};
struct Standby {
  // 待受の期限と次回のSD探索は別に管理する。読取再試行で表示をさらに30秒遅らせない。
  uint32_t since=0,attempt=0,wait=250;
  void reset(uint32_t now){since=attempt=now;wait=250;}
  void retry(uint32_t now,uint32_t interval=Playback::RetryMs){attempt=now;wait=interval;}
  bool scanDue(uint32_t now) const {return uint32_t(now-attempt)>=wait;}
  bool due(uint32_t now) const {return uint32_t(now-since)>=Playback::IdleMs;}
};
} // namespace album
