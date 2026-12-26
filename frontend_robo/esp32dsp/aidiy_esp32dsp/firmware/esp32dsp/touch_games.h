// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "shooter.h"

namespace displayui {
// 3×3の穴。1匹をたたけるのは一度だけ。得点が上がるほど素早く隠れる。
struct Mole {
  int target=-1,score=0,best=0;
  uint32_t begin=0,appeared=0,randomState=1;
  int seconds=30;
  bool running=false,hit=false;
  void next(uint32_t now){
    randomState=randomState*1664525u+1013904223u;
    target=(target+1+int(randomState>>29))%9;
    appeared=now;hit=false;
  }
  void start(uint32_t now){
    randomState^=now;
    score=0;seconds=30;begin=now;running=true;
    next(now);
  }
  bool tick(uint32_t now){
    if(!running)return false;
    const int before=seconds;
    const uint32_t elapsed=now-begin;
    if(elapsed>=30000){running=false;seconds=0;target=-1;return true;}
    seconds=30-elapsed/1000;
    if(now-appeared>=uint32_t(hit?160:bound(1050-score*12,460,1050))){
      next(now);return true;
    }
    return before!=seconds;
  }
  void tap(Point p,uint32_t now){
    if(!running){
      if(p.x>=210&&p.y>=172)start(now);
    }else if(!hit&&p.x<210&&p.y>=42&&p.y<234&&
             (p.y-42)/64*3+p.x/70==target){
      hit=true;appeared=now;
      if(++score>best)best=score;
    }
  }
};

// 位置は1/8画素単位。10msの各更新を2分割して、角や薄いバーをすり抜けないようにする。
struct Bricks {
  static constexpr int columns=7,rows=4,count=columns*rows,r=4,paddleY=214,half=29;
  uint32_t blocks=(1u<<count)-1,updated=0;
  int paddle=160,x=160*8,y=(paddleY-r-1)*8,vx=5,vy=-8,life=3,left=count;
  bool flying=false;
  bool over() const {return !left||!life;}
  void move(int pos){
    if(over())return;
    paddle=bound(pos,half,320-half);
    if(!flying){x=paddle*8;y=(paddleY-r-1)*8;}
  }
  void launch(uint32_t now){
    if(over())*this=Bricks();
    if(flying)return;
    vx=paddle>160?-5:5;vy=-8;updated=now;flying=true;
  }
  static int bx(int i){return 7+(i%columns)*44;}
  static int by(int i){return 53+(i/columns)*17;}
  void step(){
    if(!flying)return;
    const int oldX=x,oldY=y;
    x+=vx;y+=vy;
    if(x<r*8||x>(319-r)*8){x=bound(x,r*8,(319-r)*8);vx=-vx;}
    if(y<(40+r)*8){y=(40+r)*8;vy=-vy;}
    if(vy>0&&oldY<=(paddleY-r)*8&&y>=(paddleY-r)*8&&distance(x,paddle*8)<=(half+r)*8){
      y=(paddleY-r)*8;
      vx=bound((x-paddle*8)/22,-10,10);
      if(!vx)vx=x<paddle*8?-1:1;
      vy=-(10-distance(vx,0)/3);
    }
    if(y>=(240+r)*8){life--;flying=false;move(paddle);return;}
    if(y>(by(count-1)+14+r)*8)return;
    for(int i=0;i<count;i++){
      if(!(blocks&(1u<<i)))continue;
      const int l=(bx(i)-r)*8,h=(bx(i)+41+r)*8,t=(by(i)-r)*8,b=(by(i)+14+r)*8;
      if(x<l||x>h||y<t||y>b)continue;
      if((oldX<l||oldX>h)&&oldY>=t&&oldY<=b){x=oldX;vx=-vx;}
      else{y=oldY;vy=-vy;}
      blocks&=~(1u<<i);
      if(!--left)flying=false;
      return;
    }
  }
  void advance(uint32_t now){
    if(!flying)return;
    if(now-updated>150)updated=now-150;
    while(now-updated>=10){updated+=10;step();step();}
  }
};
} // namespace displayui
