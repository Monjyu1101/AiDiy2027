// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <cstdio>
#include <fstream>
#include <vector>
#include <string>
#include <cstring>
#include <cstdlib>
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
static void testStandbyBar(){
  Panel ui;
  uint32_t now=0xffffff00u;
  auto touch=[&](Point p,bool start,bool finish,int duration=45){
    ui.input(true,p,now,start);
    ui.input(true,p,now+10,finish);
    ui.input(false,{},now+duration,finish);
    ui.input(false,{},now+duration+30,finish);
    now+=duration+90;
  };
  const Point strip=raw(160,222);
  touch(strip,true,true);
  assert(ui.page==Page::Menu&&ui.scroll==0);
  touch(raw(120,105),false,false);
  assert(ui.page==Page::Presence); // 開いた直後でも別の位置は選べる。
  for(int x:{10,160,296}){
    ui.change(Page::Message);
    // 待受の帯の上端は、メニューの4行目・下矢印と重なる。
    for(int i=0;i<3;i++){
      touch(raw(x,208),i==0,i==0);
      assert(ui.page==Page::Menu&&ui.scroll==0);
    }
  }
  ui.change(Page::Message);
  for(int i=0;i<2;i++)touch(strip,false,false);
  assert(!ui.local());
  touch(strip,false,false);assert(ui.page==Page::Menu); // 通常の3回タップ
  ui.change(Page::Message);
  touch(raw(160,198),true,true);assert(!ui.local());
  touch(strip,false,true);assert(!ui.local()); // 写真から待受へ
  now+=900;
  touch(strip,true,false);assert(!ui.local()); // 押下中に接続
  touch(strip,true,true,600);assert(!ui.local());
  ui.input(true,strip,now,true);ui.input(true,raw(200,224),now+30,true);
  ui.input(false,{},now+50,true);ui.input(false,{},now+80,true);
  assert(!ui.local());
  now+=120;
  touch(strip,true,true);assert(ui.page==Page::Menu);
  now+=420;touch(raw(160,208),false,false);assert(ui.page==Page::Clock);
}
int main(int argc,char **argv){
  testStandbyBar();
  assert(argc==4);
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
  const auto swipe=[&](int x,int y,int toX,int toY){
    for(int i=0;i<=12;i++)ui.input(true,raw(x+i*(toX-x)/12,y+i*(toY-y)/12),now+i*15);
    ui.input(false,{},now+200);ui.input(false,{},now+230);now+=260;
  };
  const auto bottom=[&](){
    swipe(137,205,137,5);swipe(128,145,128,45);
    assert(ui.page==Page::Menu&&ui.scroll==maxScroll);
  };
  const auto back=[&](){finger(raw(33,17));assert(ui.page==Page::Menu);};
  // 指先のノイズ・離す直前の揺れ・離れた位置での3回はメニューを開かない。
  for(int i=0;i<5;i++)finger(raw(20,20),10);
  for(int i=0;i<3;i++)finger(raw(20+80*i,100));
  assert(!ui.local());
  now=0xffffff00u;ui.taps=0;
  for(int i=0;i<3;i++)finger(raw(180,120));
  assert(ui.page==Page::Menu);
  capture(view,ui,"menu.rgb565");
  assert(itemCount==9);
  for(int i=0;i<9;i++)assert(items[i].number==i+1);
  finger(raw(134,60));assert(ui.page==Page::Calc);
  for(int i=0;i<3;i++)finger(raw(32,174));
  assert(ui.page==Page::Calc&&!strcmp(ui.calc.text,"111"));
  finger(raw(220,220));finger(raw(92,174));finger(raw(288,217));
  assert(!strcmp(ui.calc.text,"113"));capture(view,ui,"calc.rgb565");
  finger(raw(220,92));finger(raw(30,219));finger(raw(290,218));
  assert(ui.calc.error==Calculator::Error::Zero);capture(view,ui,"calc-zero.rgb565");
  back();finger(raw(118,105));assert(ui.page==Page::Presence);
  assert(std::u16string(items[1].title)==u"在席離席");
  capture(view,ui,"presence.rgb565");
  const char *states[]={"present.rgb565","away.rgb565","trip.rgb565","meeting.rgb565","break.rgb565","off.rgb565"};
  const Point reopen[]={{265,190},{280,226},{160,120},{53,90},{318,238},{107,10}};
  for(int i=0;i<6;i++){
    finger(raw(53+107*(i%3),90+100*(i/3)));
    assert(ui.page==Page::PresenceSign&&ui.presence==i);
    capture(view,ui,states[i]);
    // 文字・余白・右下の案内・隠れた別のボタンのどれを押しても選択肢を開くだけ。
    finger(raw(reopen[i]));
    assert(ui.page==Page::Presence&&ui.presence==i);
  }
  finger(raw(265,190));assert(ui.page==Page::PresenceSign&&ui.presence==5);
  swipe(120,160,120,60);assert(ui.page==Page::PresenceSign);
  back();  // 大きな状態表示からも左上で直接メニューに戻る。
  finger(raw(118,105));assert(ui.page==Page::Presence&&ui.presence==5);
  back();finger(raw(134,150));assert(ui.page==Page::Note);
  for(int i=0;i<3;i++)finger(raw(22,130));
  assert(ui.page==Page::Note&&ui.memo.at(22,130)==1);
  swipe(54,154,114,74);swipe(110,80,171,161);
  swipe(83,116,146,116);
  finger(raw(132,22));swipe(186,88,186,160);finger(raw(186,65));
  finger(raw(170,19));swipe(45,184,278,169);assert(ui.memo.at(97,181)==3);
  capture(view,ui,"note.rgb565");
  finger(raw(225,20));finger(raw(22,130));assert(!ui.memo.at(22,130));
  back();finger(raw(100,150));assert(ui.memo.at(97,181)==3);
  finger(raw(290,20));assert(ui.memo.confirm);capture(view,ui,"erase.rgb565");
  finger(raw(162,22));assert(!ui.memo.confirm&&ui.memo.at(97,181)==3);
  finger(raw(290,20));finger(raw(265,22));assert(!ui.memo.confirm&&!ui.memo.at(97,181));
  back();finger(raw(117,192));assert(ui.page==Page::Clock);
  capture(view,ui,"timer.rgb565");
  finger(raw(45,151));finger(raw(43,79));assert(ui.timer.preset==30);
  finger(raw(234,208));assert(ui.timer.running);
  now+=1300;finger(raw(234,208));
  assert(!ui.timer.running&&ui.timer.left>28000&&ui.timer.left<29000);
  finger(raw(234,208));assert(ui.timer.running);
  finger(raw(241,20));assert(ui.watchTab);finger(raw(223,210));assert(ui.watch.running);
  now+=5450;finger(raw(78,207));assert(ui.watch.lap>5000&&ui.timer.running);
  capture(view,ui,"watch.rgb565");
  back();now+=26000;ui.input(false,{},now);
  assert(!ui.timer.running&&ui.timer.left==0&&ui.watch.elapsed>30000);
  finger(raw(128,190));finger(raw(218,206));assert(!ui.watch.running&&ui.watch.elapsed<35000);
  finger(raw(70,204));assert(!ui.watch.elapsed);
  finger(raw(130,18));assert(!ui.watchTab);capture(view,ui,"timeup.rgb565");
  finger(raw(65,208));back();
  finger(raw(293,166));assert(ui.scroll==rowHeight);
  finger(raw(294,80));assert(!ui.scroll);
  bottom();capture(view,ui,"last.rgb565");
  finger(raw(125,60));assert(ui.page==Page::MoleGame);
  finger(raw(268,203));assert(ui.mole.running);
  const int mole=ui.mole.target;
  finger(raw(35+mole%3*70,74+mole/3*64));assert(ui.mole.score==1);
  capture(view,ui,"mole-hit.rgb565");now+=200;ui.input(false,{},now);
  assert(ui.mole.target!=mole);capture(view,ui,"mole.rgb565");
  now+=30000;ui.input(false,{},now);assert(!ui.mole.running&&ui.mole.best==1);
  back();assert(ui.scroll==maxScroll);
  finger(raw(108,104));assert(ui.page==Page::BrickGame);
  swipe(180,180,105,180);assert(ui.bricks.paddle<100&&!ui.bricks.flying);
  finger(raw(150,170));assert(ui.bricks.flying);
  ui.bricks.advance(now+100);capture(view,ui,"bricks.rgb565");
  for(int i=1;i<9;i++)ui.bricks.advance(now+100+i*100);
  assert(ui.bricks.left<Bricks::count);
  back();finger(raw(100,145));assert(ui.page==Page::Info);
  ui.info.name="AiDiy ESP32 Display";ui.info.flash=16777216;ui.info.capacity=3145728;
  ui.info.used=std::strtoul(argv[2],nullptr,10);ui.info.fonts=std::strtoul(argv[3],nullptr,10)+bytes.size();
  assert(ui.info.used>=ui.info.fonts&&ui.info.used+ui.info.freeSpace()==ui.info.capacity);
  assert(ui.info.bgr);
  capture(view,ui,"info.rgb565");ui.info.connected=true;capture(view,ui,"connected.rgb565");
  finger(raw(28,220));finger(raw(281,175));assert(ui.info.bgr);
  finger(raw(281,218));assert(!ui.info.bgr&&ui.page==Page::Info);
  capture(view,ui,"info-rgb.rgb565");
  back();finger(raw(100,145));assert(!ui.info.bgr);
  finger(raw(209,218));assert(ui.info.bgr);
  back();finger(raw(104,193));assert(ui.page==Page::Calibrate);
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
  triple();for(int i=0;i<4;i++)finger(raw(297,167));
  capture(view,ui,"games.rgb565");finger(raw(115,58));assert(ui.page==Page::Game);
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
  triple();bottom();finger(raw(110,194));finger(raw(targets[0]));triple();assert(!ui.local());
  triple();finger(raw(274,18));assert(!ui.local());
  std::puts("UI: all nine menu entries, tools, games, calibration and return OK");
}
