// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "desk_tools.h"
#include "touch_games.h"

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

enum class Page {Message,Menu,Calc,Presence,PresenceSign,Note,Clock,Game,MoleGame,BrickGame,Info,Calibrate,Done,Retry};
struct MenuItem {int number;const char16_t *title;Page page;};
constexpr MenuItem items[]={
  {1,u"電卓",Page::Calc},
  {2,u"在席離席",Page::Presence},
  {3,u"手書きメモ",Page::Note},
  {4,u"タイマー・ストップウォッチ",Page::Clock},
  {5,u"インベーダー",Page::Game},
  {6,u"もぐらタッチ",Page::MoleGame},
  {7,u"ブロック崩し",Page::BrickGame},
  {8,u"機器状況",Page::Info},
  {9,u"キャリブレーション",Page::Calibrate}
};
constexpr int menuTop=38,rowHeight=44,visibleRows=4,menuBottom=menuTop+rowHeight*visibleRows;
constexpr int itemCount=sizeof(items)/sizeof(items[0]),maxScroll=(itemCount-visibleRows)*rowHeight;
constexpr int menuRight=272,bootMenuTop=206;
constexpr int presenceTop=40,presenceRowHeight=100;
struct DeviceInfo {
  const char *name="";
  bool connected=false;
  bool bgr=true,colorSaved=true;
  static constexpr int orderTop=198,orderLeft=176,orderWidth=70;
  uint32_t flash=0,capacity=0,used=0,fonts=0;
  uint32_t freeSpace() const {return used&&used<=capacity?capacity-used:0;}
};
struct Panel {
  Page page=Page::Message;
  Calibration cal;
  Shooter game;
  Mole mole;
  Bricks bricks;
  Calculator calc;
  Memo memo;
  Timer timer;
  Stopwatch watch;
  DeviceInfo info;
  bool watchTab=false;
  int presence=0,scroll=0;
  Point samples[5]={};
  int stage=0;
  bool save=false,saved=false,dirty=false;
  bool local() const {return page!=Page::Message;}
  void change(Page next){
    if(page==Page::Message)scroll=0;
    page=next;dirty=true;taps=0;
    if(next==Page::Calibrate){stage=0;save=false;}
  }

  void clockTap(Point p,uint32_t now){
    if(p.y<40){
      if(p.x<80)change(Page::Menu);
      else watchTab=p.x>=168;
    }else if(watchTab){
      if(p.y<180)return;
      if(p.x<140)watch.split();else watch.toggle(now);
    }else if(p.y>=180){
      if(p.x<140)timer.set(timer.preset);else timer.toggle(now);
    }else if(!timer.running){
      if(p.y>=128)timer.set(Timer::minutes(p.x/80)*60);
      else if(p.x<72)timer.set(timer.preset-Timer::step);
      else if(p.x>=248)timer.set(timer.preset+Timer::step);
    }
    dirty=true;
  }
  void noteTap(Point p){
    if(p.y>=Memo::top)return;
    if(memo.confirm){
      if(p.x>=212)memset(memo.pixels,0,sizeof(memo.pixels));
      memo.confirm=false;
    }else if(p.x<72)change(Page::Menu);
    else if(p.x<192)memo.color=1+(p.x-72)/40;
    else if(p.x<252)memo.color=0;
    else memo.confirm=true;
    dirty=true;
  }
  void menuTap(Point p,uint32_t now){
    if(p.y<menuTop){
      if(p.x>=232)change(Page::Message);
      return;
    }
    if(p.y>=menuBottom)return;
    if(p.x>=menuRight){
      scroll=bound(scroll+(p.y<(menuTop+menuBottom)/2?-rowHeight:rowHeight),0,maxScroll);
      taps=0;dirty=true;return;
    }
    const auto &item=items[(p.y-menuTop+scroll)/rowHeight];
    if(item.page==Page::Game)game.start(now);
    if(item.page==Page::BrickGame)bricks=Bricks();
    if(item.page==Page::MoleGame){
      const int best=mole.best;
      mole=Mole();mole.best=best;
    }
    change(item.page);
  }

  // 3回は生の座標で判定する。電卓の連打や手書きの点を終了操作にしない。
  unsigned taps=0;
  bool menuFromBar=false;
  Point origin={0,0};
  uint32_t first=0,last=0;
  void tap(Point raw,uint32_t now,bool standbyTap=false){
    const Point p=cal.map(raw);
    switch(page){
      case Page::Calc:
        if(p.y<40&&p.x<80)change(Page::Menu);
        else if(p.y>=72){calc.press(Calculator::key(p.x/64,(p.y-72)/42));dirty=true;}
        return;
      case Page::Presence:case Page::PresenceSign:
        if(p.y<presenceTop&&p.x<80)change(Page::Menu);
        // 「メニュー」以外の最初のタップは、選択肢を開くだけ。
        else if(page==Page::PresenceSign)change(Page::Presence);
        else if(p.y>=presenceTop){
          presence=(p.y-presenceTop)/presenceRowHeight*3+p.x*3/320;
          change(Page::PresenceSign);
        }
        return;
      case Page::Clock:clockTap(p,now);return;
      case Page::Note:noteTap(p);return;
      case Page::MoleGame:
        if(p.y<40&&p.x<80)change(Page::Menu);
        else{mole.tap(p,now);dirty=true;}
        return;
      case Page::BrickGame:
        if(p.y<40&&p.x<80)change(Page::Menu);
        else{bricks.launch(now);dirty=true;}
        return;
      case Page::Info:
        if(p.y<40&&p.x<80)change(Page::Menu);
        else if(p.y>=DeviceInfo::orderTop&&p.x>=DeviceInfo::orderLeft){
          const bool bgr=p.x<DeviceInfo::orderLeft+DeviceInfo::orderWidth;
          if(bgr!=info.bgr){info.bgr=bgr;dirty=true;}
        }
        return;
      default:break;
    }
    if(!taps||uint32_t(now-last)>380||uint32_t(now-first)>850||!near(raw,origin,390)||
       (menuFromBar&&p.y<bootMenuTop-6)){
      taps=0;origin=raw;first=now;menuFromBar=false;
    }
    taps++;last=now;
    // 案内どおりの3連打で、開いた直後の4行目やスクロール矢印を押さない。
    if(menuFromBar){
      if(taps==3)taps=0;
      return;
    }
    if(taps==3){
      taps=0;change(local()?Page::Message:Page::Menu);return;
    }
    switch(page){
      case Page::Message:
        if(standbyTap&&p.y>=bootMenuTop){
          change(Page::Menu);
          menuFromBar=true;taps=1;origin=raw;first=last=now;
        }
        break;
      case Page::Menu:menuTap(p,now);break;
      case Page::Calibrate:
        if(taps>1||(stage>0&&near(raw,samples[stage-1],470)))return;
        samples[stage++]=raw;
        if(stage==5){
          if(cal.fit(samples)){save=true;change(Page::Done);}
          else change(Page::Retry);
        }
        dirty=true;break;
      case Page::Done:case Page::Retry:
        if(p.y>=180)change(Page::Menu);
        else if(page==Page::Retry&&taps==1){change(Page::Calibrate);taps=1;}
        break;
      case Page::Game:
        if(p.y>=219&&p.x>=232){change(Page::Menu);break;}
        if(game.over)game.start(now);
        else game.fire();
        dirty=true;break;
      default:break;
    }
  }

  // 短い接触ノイズと離す直前の揺れを除き、押下中はドラッグ、離した時はタップを判定する。
  bool down=false,releasing=false,moved=false,held=false;
  Point start={0,0},smooth={0,0},anchor={0,0},pen={0,0};
  int shipAtStart=0,scrollAtStart=0;
  bool drawing=false,scrolling=false,standbyPress=false;
  uint32_t pressedAt=0,releasedAt=0;
  unsigned reads=0;
  void input(bool pressed,Point raw,uint32_t now,bool standby=false){
    // 写真を止めた指や接続状態が変わったときの指を、待受へのタップと扱わない。
    if(!standby)standbyPress=false;
    if(timer.tick(now)&&(page==Page::Clock||(!timer.left&&page==Page::Menu)))dirty=true;
    if(watch.tick(now)&&page==Page::Clock&&watchTab)dirty=true;
    if(page==Page::MoleGame&&mole.tick(now))dirty=true;
    if(pressed){
      releasing=false;
      if(!down){
        down=true;start=smooth=raw;pressedAt=now;reads=1;moved=held=false;
        shipAtStart=page==Page::BrickGame?bricks.paddle:game.ship;
        pen=anchor=cal.map(raw);scrollAtStart=scroll;
        standbyPress=standby&&page==Page::Message&&anchor.y>=bootMenuTop;
        scrolling=page==Page::Menu&&anchor.y>=menuTop&&anchor.y<menuBottom;
        drawing=page==Page::Note&&!memo.confirm&&anchor.y>=Memo::top;
        return;
      }
      reads++;
      smooth={(smooth.x+raw.x+1)/2,(smooth.y+raw.y+1)/2};
      if(!near(start,smooth,110))moved=true;
      if(drawing&&uint32_t(now-pressedAt)>=12){
        Point next=cal.map(smooth);
        next.y=bound(next.y,Memo::top,239);
        if(!near(pen,next,0)||!held){
          memo.stroke(pen,next);pen=next;held=dirty=true;
        }
      }
      if(moved&&scrolling){
        const int next=bound(scrollAtStart+anchor.y-cal.map(smooth).y,0,maxScroll);
        if(scroll!=next){scroll=next;dirty=true;}
        taps=0;
      }
      if(moved&&page==Page::Game){
        game.move(shipAtStart+cal.map(smooth).x-anchor.x);
        taps=0;
      }
      if(moved&&page==Page::BrickGame){
        bricks.move(shipAtStart+cal.map(smooth).x-anchor.x);
        if(!bricks.flying)dirty=true;
      }
      // 初回の座標が合わないときもメニュー上の長押しで補正に進める。
      if(page==Page::Menu&&!moved&&!held&&uint32_t(now-pressedAt)>=950){
        held=true;scrolling=false;change(Page::Calibrate);
      }
      return;
    }
    if(!down)return;
    if(!releasing){releasing=true;releasedAt=now;return;}
    if(uint32_t(now-releasedAt)<22)return;
    down=releasing=false;
    const uint32_t duration=releasedAt-pressedAt;
    if(scrolling&&moved){
      int delta=scroll-scrollAtStart;
      if(distance(delta,0)>=12&&distance(delta,0)<rowHeight)delta=delta<0?-rowHeight:rowHeight;
      scroll=bound((scrollAtStart+delta+rowHeight/2)/rowHeight*rowHeight,0,maxScroll);
      dirty=true;return;
    }
    if(drawing){
      if(!held&&reads>=2&&duration>=12){memo.stamp(pen.x,pen.y);dirty=true;}
      return;
    }
    if(held||reads<2||duration<12)return;
    // tick() は既に now まで進んでいるため、操作確定時刻も now にそろえる。
    if(page==Page::Calibrate){
      if(near(start,smooth,220))tap(smooth,now);
    }else if(!moved&&duration<500)tap(smooth,now,standbyPress);
    else taps=0;
  }
};
} // namespace displayui
