// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "shooter.h"

namespace displayui {
static constexpr Point targets[5]={{22,22},{297,22},{297,217},{22,217},{160,120}};
inline bool near(Point a,Point b,int radius){
  return distance(a.x,b.x)<=radius&&distance(a.y,b.y)<=radius;
}

// 4隅の水平・垂直のベクトルと5点の平均から変換。軸の交換、反転、傾きに対応する。
struct Calibration {
  float cx=2050,cy=2050,hx=0,hy=3020,vx=2860,vy=0;
  Point map(Point raw,bool clip=true) const {
    const float det=hx*vy-hy*vx,dx=raw.x-cx,dy=raw.y-cy;
    const int x=int(160.f+275.f*(dx*vy-dy*vx)/det);
    const int y=int(120.f+195.f*(hx*dy-hy*dx)/det);
    return {clip?bound(x,0,319):x,clip?bound(y,0,239):y};
  }
  bool fit(const Point (&p)[5]){
    Calibration next;
    int sx=0,sy=0;
    for(const auto &point:p){
      if(point.x<1||point.x>4094||point.y<1||point.y>4094)return false;
      sx+=point.x;sy+=point.y;
    }
    next.cx=sx/5.f;next.cy=sy/5.f;
    next.hx=(p[1].x+p[2].x-p[0].x-p[3].x)*.5f;
    next.hy=(p[1].y+p[2].y-p[0].y-p[3].y)*.5f;
    next.vx=(p[2].x+p[3].x-p[0].x-p[1].x)*.5f;
    next.vy=(p[2].y+p[3].y-p[0].y-p[1].y)*.5f;
    const float det=next.hx*next.vy-next.hy*next.vx;
    if(det>-2000000.f&&det<2000000.f)return false;
    for(int i=0;i<5;i++)if(!near(next.map(p[i],false),targets[i],14))return false;
    *this=next;return true;
  }
};

enum class Page {Message,Menu,Calibrate,Done,Retry,Game};
struct Panel {
  Page page=Page::Message;
  Calibration cal;
  Shooter game;
  Point samples[5]={};
  int stage=0;
  bool save=false,saved=false,dirty=false;
  bool local() const {return page!=Page::Message;}
  void change(Page next){
    page=next;dirty=true;
    if(next==Page::Calibrate){stage=0;save=false;}
  }

  // 3回は生の座標で判定し、未補正時にもメニューを開けるようにする。
  unsigned taps=0;
  Point origin={0,0};
  uint32_t first=0,last=0;
  void tap(Point raw,uint32_t now){
    if(!taps||uint32_t(now-last)>380||uint32_t(now-first)>850||!near(raw,origin,390)){
      taps=0;origin=raw;first=now;
    }
    taps++;last=now;
    if(taps==3){
      taps=0;change(local()?Page::Message:Page::Menu);return;
    }
    const Point p=cal.map(raw);
    switch(page){
      case Page::Menu:
        if(p.x>=18&&p.x<=301){
          if(p.y>=59&&p.y<=122)change(Page::Calibrate);
          else if(p.y>=132&&p.y<=195){game.start(now);change(Page::Game);}
        }
        break;
      case Page::Calibrate:
        if(taps>1||(stage>0&&near(raw,samples[stage-1],470)))return;
        samples[stage++]=raw;
        if(stage==5){
          if(cal.fit(samples)){save=true;change(Page::Done);}
          else change(Page::Retry);
        }
        dirty=true;break;
      case Page::Retry:
        if(taps==1)change(Page::Calibrate);
        break;
      case Page::Game:
        if(game.over)game.start(now);
        else game.fire();
        dirty=true;break;
      default:break;
    }
  }

  // 短い接触ノイズと離す直前の揺れを除き、押下中はドラッグ、離した時はタップを判定する。
  bool down=false,releasing=false,moved=false,held=false;
  Point start={0,0},smooth={0,0};
  int shipAtStart=0;
  uint32_t pressedAt=0,releasedAt=0;
  unsigned reads=0;
  void input(bool pressed,Point raw,uint32_t now){
    if(pressed){
      releasing=false;
      if(!down){
        down=true;start=smooth=raw;pressedAt=now;reads=1;moved=held=false;shipAtStart=game.ship;
        return;
      }
      reads++;
      smooth={(smooth.x+raw.x+1)/2,(smooth.y+raw.y+1)/2};
      if(!near(start,smooth,110))moved=true;
      if(moved&&page==Page::Game){
        game.move(shipAtStart+cal.map(smooth).x-cal.map(start).x);
        taps=0;
      }
      // 初回の座標が合わないときもメニュー上の長押しで補正に進める。
      if(page==Page::Menu&&!moved&&!held&&uint32_t(now-pressedAt)>=950){
        held=true;taps=0;change(Page::Calibrate);
      }
      return;
    }
    if(!down)return;
    if(!releasing){releasing=true;releasedAt=now;return;}
    if(uint32_t(now-releasedAt)<22)return;
    down=releasing=false;
    const uint32_t duration=releasedAt-pressedAt;
    if(held||reads<2||duration<12)return;
    if(page==Page::Calibrate){
      if(near(start,smooth,220))tap(smooth,releasedAt);
    }else if(!moved&&duration<500)tap(smooth,releasedAt);
    else taps=0;
  }
};
} // namespace displayui
