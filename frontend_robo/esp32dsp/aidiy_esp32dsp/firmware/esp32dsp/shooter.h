// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <stdint.h>

namespace displayui {
inline int bound(int v,int low,int high){return v<low?low:v>high?high:v;}
inline int distance(int a,int b){return a>b?a-b:b-a;}
struct Point {int x,y;};

// 320×240の横画面用。物理演算は描画周期から切り離し、20ms単位で進める。
struct Shooter {
  static constexpr int shipY=207;
  struct Shot {int x=0,y=0;bool active=false;};
  struct Drone {int x=0,y=0,kind=0;bool alive=false;};
  struct Spark {int x=0,y=0,life=0;};
  Shot shots[5],drops[6];
  Drone drones[12];
  Spark sparks[6];
  int ship=160,score=0,wave=1,life=3,remaining=0,immune=0;
  int tick=0,offset=0,direction=1,descent=0,pause=0,fireDelay=0;
  uint32_t updated=0,randomState=1;
  bool over=false;

  void formation(){
    remaining=12;tick=offset=descent=0;direction=1;pause=0;
    for(auto &s:shots)s.active=false;
    for(auto &d:drops)d.active=false;
    for(int i=0;i<12;i++){
      auto &d=drones[i];
      d.kind=(i+i/4+wave)%3;d.alive=true;
      d.x=62+62*(i%4);d.y=49+28*(i/4);
    }
  }
  void start(uint32_t now){
    *this=Shooter();updated=now;randomState=now|1;formation();
  }
  void move(int x){if(!over)ship=bound(x,15,304);}
  void fire(){
    if(over||pause||fireDelay)return;
    for(auto &s:shots)if(!s.active){
      s.active=true;s.x=ship;s.y=shipY-12;fireDelay=5;break;
    }
  }
  void burst(int x,int y){
    for(auto &s:sparks)if(!s.life){s.x=x;s.y=y;s.life=10;return;}
  }
  void damage(){
    if(immune||over)return;
    burst(ship,shipY);immune=65;
    if(--life<=0)over=true;
  }
  void step(){
    if(over)return;
    if(immune>0)immune--;
    if(fireDelay>0)fireDelay--;
    for(auto &s:sparks)if(s.life>0)s.life--;
    if(pause){if(!--pause){wave++;formation();}return;}
    tick++;
    if(tick%3==0||wave>=4){
      offset+=direction;
      if(offset>=38||offset<=-38){direction=-direction;descent+=3;}
    }
    for(int i=0;i<12;i++){
      auto &d=drones[i];if(!d.alive)continue;
      const int phase=(tick/3+13*i)%32;
      d.x=62+62*(i%4)+offset+(i/4==1?12:-3);
      d.y=49+28*(i/4)+descent+distance(phase,16)/2-4;
      if(d.y>=shipY-12){over=true;return;}
    }
    for(auto &s:shots)if(s.active){
      s.y-=6;
      if(s.y<28){s.active=false;continue;}
      for(auto &d:drones)if(d.alive&&distance(s.x,d.x)<=12&&distance(s.y,d.y)<=10){
        s.active=false;d.alive=false;score+=10*(d.kind+1);burst(d.x,d.y);
        if(--remaining==0){score+=50;pause=55;}
        break;
      }
    }
    if(pause)return;
    if(tick%bound(51-wave*4,17,47)==0){
      randomState=randomState*1664525u+1013904223u;
      const unsigned start=(randomState>>8)%12;
      for(unsigned n=0;n<12;n++){
        const auto &d=drones[(n+start)%12];if(!d.alive)continue;
        for(auto &s:drops)if(!s.active){s.active=true;s.x=d.x;s.y=d.y+9;break;}
        break;
      }
    }
    for(auto &s:drops)if(s.active){
      s.y+=bound(2+(wave-1)/3,2,5);
      if(s.y>221)s.active=false;
      else if(distance(s.x,ship)<=12&&distance(s.y,shipY)<=8){s.active=false;damage();}
    }
  }
  void advance(uint32_t now){
    if(uint32_t(now-updated)>160)updated=now-160;
    while(uint32_t(now-updated)>=20){updated+=20;step();}
  }
};
} // namespace displayui
