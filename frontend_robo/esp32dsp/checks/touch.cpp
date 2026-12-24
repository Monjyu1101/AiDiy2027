// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <cstdio>
#include <fstream>
#include <vector>
#include "../aidiy_esp32dsp/firmware/esp32dsp/ui_draw.h"
using namespace displayui;
static Point raw(int x,int y){return {int(2050+(y-120)*14.65f),int(2050+(x-160)*10.98f)};}
static Point raw(Point p){return raw(p.x,p.y);}
static void capture(View &view,Panel &panel,const char *name){
  std::ofstream file(name,std::ios::binary);
  for(int band=0;band<View::H;band+=View::Rows){
    view.draw(panel,band);
    file.write(reinterpret_cast<const char*>(view.pixels),sizeof(view.pixels));
  }
  assert(file.good());
}
int main(int argc,char **argv){
  assert(argc==2);
  std::ifstream file(argv[1],std::ios::binary);assert(file);
  const std::vector<uint8_t> bytes{std::istreambuf_iterator<char>(file),{}};
  View view;
  assert(view.open(bytes.data(),bytes.size()));
  Panel ui;
  uint32_t now=0xffffff00u;
  const auto finger=[&](Point p,int duration=50){
    for(int t=0;t<duration;t+=10)ui.input(true,p,now+t);
    ui.input(false,{},now+duration);ui.input(false,{},now+duration+30);now+=duration+100;
  };
  const auto triple=[&](){
    now+=900;
    for(int i=0;i<3;i++)finger(raw(102+i*2,98-i*2));
  };
  // 指先のノイズ・離す直前の揺れ・離れた位置での3回はメニューを開かない。
  for(int i=0;i<5;i++)finger(raw(20,20),10);
  for(int i=0;i<3;i++)finger(raw(20+80*i,100));
  assert(!ui.local());
  now=0xffffff00u;ui.taps=0;
  for(int i=0;i<3;i++)finger(raw(180,120));
  assert(ui.page==Page::Menu);
  capture(view,ui,"menu.rgb565");
  finger(raw(140,80));assert(ui.page==Page::Calibrate);
  capture(view,ui,"corner.rgb565");
  for(int i=0;i<5;i++){
    now+=400;finger(raw(targets[i]));
    if(i==3)capture(view,ui,"center.rgb565");
  }
  assert(ui.page==Page::Done&&ui.save);ui.saved=true;
  capture(view,ui,"done.rgb565");
  for(const auto &target:targets)assert(near(ui.cal.map(raw(target)),target,1));
  triple();assert(!ui.local());triple();assert(ui.page==Page::Menu);
  finger(raw(2,10),1100);assert(ui.page==Page::Calibrate&&ui.stage==0);
  for(int i=0;i<5;i++){now+=410;finger(i==4?raw(40,120):raw(targets[i]));}
  assert(ui.page==Page::Retry&&!ui.save);
  for(const auto &target:targets)assert(near(ui.cal.map(raw(target)),target,1));
  capture(view,ui,"retry.rgb565");
  triple();assert(!ui.local());
  Calibration alternate;
  Point rotated[5]={};
  for(int i=0;i<5;i++){
    const auto p=raw(targets[i]);
    rotated[i]={4095-p.y,p.x};
  }
  assert(alternate.fit(rotated));
  for(int i=0;i<5;i++)assert(near(alternate.map(rotated[i]),targets[i],1));
  rotated[0]=rotated[1];assert(!alternate.fit(rotated));
  triple();finger(raw(160,160));assert(ui.page==Page::Game);
  auto &g=ui.game;
  const auto drag=[&](int from,int to){
    for(int i=0;i<=12;i++)ui.input(true,raw(from+i*(to-from)/12,180),now+i*15);
    ui.input(false,{},now+200);ui.input(false,{},now+230);now+=260;
  };
  drag(50,150);assert(g.ship>235&&!g.shots[0].active);
  drag(30,300);assert(g.ship==304);
  drag(310,2);assert(g.ship<35);
  g.move(160);finger(raw(180,210));assert(g.shots[0].active&&g.shots[0].x==160);
  for(int i=0;i<11;i++)g.step();
  g.move(111);g.fire();
  g.drops[0].active=true;g.drops[0].x=237;g.drops[0].y=141;
  capture(view,ui,"game.rgb565");
  g.shots[0].active=true;g.shots[0].x=g.drones[0].x;g.shots[0].y=g.drones[0].y+6;g.step();
  assert(!g.drones[0].alive&&g.score>0);
  for(int i=1;i<12;i++){
    g.shots[0].active=true;g.shots[0].x=g.drones[i].x;g.shots[0].y=g.drones[i].y+6;g.step();
  }
  assert(g.pause&&g.remaining==0);capture(view,ui,"wave.rgb565");
  for(int i=0;i<55;i++)g.step();
  assert(g.wave==2&&g.remaining==12&&g.life==3);
  for(int i=0;i<3;i++){
    g.immune=0;auto &drop=g.drops[0];drop.active=true;drop.x=g.ship;drop.y=205;g.step();
  }
  assert(g.over&&g.life==0);
  capture(view,ui,"over.rgb565");
  now+=1200;finger(raw(70,140));assert(!g.over&&g.life==3&&g.score==0);
  triple();assert(!ui.local());
  triple();finger(raw(160,80));finger(raw(targets[0]));triple();assert(!ui.local());
  triple();triple();assert(!ui.local());
  std::puts("UI: triple tap, five calibration points, retry, rotated axes, drag, shot, waves, lives, replay and return OK");
}
