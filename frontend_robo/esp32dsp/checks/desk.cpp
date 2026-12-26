// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <cstring>
#include "../aidiy_esp32dsp/firmware/esp32dsp/touch_ui.h"
using namespace displayui;

static Calculator keys(const char *sequence){
  Calculator c;
  while(*sequence)c.press(*sequence++);
  return c;
}
static void expect(const char *sequence,const char *expected){
  const Calculator c=keys(sequence);
  assert(c.error==Calculator::Error::None);
  assert(!strcmp(c.text,expected));
}

int main(){
  expect("111","111");expect("0..50","0.50"); // 小数点2回の入力
  expect("123+456=","579");expect("1~+3=","2");expect("86*5/2=","215");
  expect("1/3=","0.33333333");expect("0.1+0.2-0.3=","0");expect("1-4=","-3");
  expect("0.12+0.34=","0.46");expect("1/20=","0.05");expect("12+-8=","4");
  expect("200+15%=","230");expect("300-20%=","240");expect("500*2%=","10");
  expect("123.4<<","123");expect("73C5+3=","8");expect("1/0=9","9");
  expect("99999999999","9999999999");expect("~1<","0");
  expect("1/100000000=","0.00000001");expect("12-3=5","5");
  assert(keys("1/0=").error==Calculator::Error::Zero);
  assert(keys("9999999999+1=").error==Calculator::Error::Limit);

  Timer t;
  t.set(10000);assert(t.preset==5970);t.set(0);assert(t.preset==30);
  const uint32_t start=0xffffff00u;
  t.toggle(start);assert(t.tick(start+1050)&&t.seconds()==29);
  t.toggle(start+1500);assert(!t.running&&t.left==28500);
  t.toggle(3000);t.tick(31500);assert(!t.running&&!t.left);
  t.toggle(32000);assert(t.running&&t.seconds()==30);
  Stopwatch w;
  w.toggle(start);w.tick(start+1333);w.split();
  assert(w.lap==1333&&w.elapsed==1333);
  w.tick(start+2000);w.split();assert(w.lap==667);
  w.toggle(start+2045);assert(!w.running&&w.elapsed==2045);
  w.toggle(3000);w.tick(3000+Stopwatch::limit);assert(!w.running&&w.elapsed==Stopwatch::limit);
  w.split();assert(w.elapsed==0);

  Memo m;
  m.stroke({0,44},{319,239});
  for(int x=0;x<320;x++)assert(m.at(x,44+x*195/319)==1);
  m.color=0;m.stroke({319,239},{0,44});assert(!m.at(0,44)&&!m.at(319,239));
  for(int i=0;i<4;i++){m.color=i;m.stamp(i*80+10,210);assert(m.at(i*80+10,210)==i);}
  assert(sizeof(m.pixels)==15680);

  Mole mole;
  mole.start(start);
  const Point pos={35+mole.target%3*70,74+mole.target/3*64};
  mole.tap(pos,start+40);mole.tap(pos,start+60);assert(mole.score==1);
  mole.tick(start+30000);assert(!mole.running&&mole.seconds==0);
  mole.start(32000);assert(mole.score==0&&mole.best==1);

  Bricks b;
  b.move(-100);assert(b.paddle==b.half);b.launch(start);b.advance(start+100);
  assert(b.y<(Bricks::paddleY-Bricks::r-1)*8);
  b.x=Bricks::r*8;b.vx=-8;b.step();assert(b.vx>0);
  b.y=(Bricks::paddleY-Bricks::r)*8;b.x=b.paddle*8;b.vy=8;b.step();
  assert(b.vy<0&&b.life==3);
  for(int i=0;i<3;i++){
    b.launch(40000);b.y=244*8;b.vy=8;b.step();assert(!b.flying&&b.life==2-i);
  }
  assert(b.over());b.launch(41000);assert(!b.over()&&b.flying&&b.life==3);
  for(int i=0;i<Bricks::count;i++){
    b.x=(b.bx(i)+20)*8;b.y=(b.by(i)+14+Bricks::r)*8+1;b.vy=-8;b.vx=0;b.step();
    assert(!(b.blocks&(1u<<i))&&b.left==Bricks::count-i-1);
  }
  assert(!b.flying&&b.over()&&b.life==3);
  b.launch(42000);assert(b.left==Bricks::count);

  // ボールやブロックを直接置き換えず、バー移動と発射だけで全消しできることも検証する。
  Bricks rally;
  uint32_t now=0xfffff000u,seed=653;
  rally.move(75);rally.launch(now);
  int offset=0;
  for(int frame=0;frame<2000&&!rally.over();frame++){
    if(frame%7==0){seed=seed*1664525u+1013904223u;offset=int((seed>>16)%39)-19;}
    rally.move(bound(rally.x/8+offset,rally.paddle-25,rally.paddle+25));
    now+=67;rally.advance(now);
    if(!rally.flying&&!rally.over())rally.launch(now);
    assert(rally.paddle>=rally.half&&rally.paddle<=320-rally.half);
  }
  assert(rally.left==0&&rally.blocks==0);
}
