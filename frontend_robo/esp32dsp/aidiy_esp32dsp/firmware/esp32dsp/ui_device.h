// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <Preferences.h>
#include <TFT_eSPI.h>
#include "ui_draw.h"

namespace displayui {
struct Device {
  Panel ui;
  View view;
  uint32_t sampled=0,rendered=0;
  int band=View::H;
  Page drawing=Page::Message;
  bool enabled=false;
  static constexpr int touchIRQ=27;
  static constexpr bool defaultBgr=TFT_MAD_COLOR_ORDER==TFT_MAD_BGR;

  // setRotation() は色順ビットも書き直す。保存した指定が標準と異なる場合だけ
  // ST7789_Rotation.h と同じ縦(0)・横(1)の向きに、選択した色順を組み合わせる。
  void orient(TFT_eSPI &screen,bool landscape){
    screen.setRotation(landscape?1:0);
    if(ui.info.bgr==defaultBgr)return;
    const uint8_t axes=landscape?(TFT_MAD_MX|TFT_MAD_MV):0;
    screen.startWrite();
    screen.writecommand(TFT_MADCTL);
    screen.writedata(axes|(ui.info.bgr?TFT_MAD_BGR:TFT_MAD_RGB));
    screen.endWrite();
  }

  void begin(TFT_eSPI &screen,const uint8_t *font,size_t bytes){
    enabled=view.open(font,bytes);
    pinMode(touchIRQ,INPUT_PULLUP);
    screen.getTouchRawZ();
    ui.info.bgr=defaultBgr;
    Preferences prefs;
    if(prefs.begin("aidiy-display",true)){
      ui.info.bgr=prefs.getBool("colorBgr",defaultBgr);
      Point points[5];
      if(prefs.getBytesLength("touch5v1")==sizeof(points)&&
          prefs.getBytes("touch5v1",points,sizeof(points))==sizeof(points))ui.cal.fit(points);
      prefs.end();
    }
    Serial.printf("LCD order=%s\n",ui.info.bgr?"BGR":"RGB");
  }
  void storeColor(){
    Preferences prefs;
    ui.info.colorSaved=false;
    if(prefs.begin("aidiy-display",false)){
      ui.info.colorSaved=prefs.putBool("colorBgr",ui.info.bgr)>0;
      prefs.end();
    }
  }
  void store(){
    ui.save=false;ui.saved=false;
    Preferences prefs;
    if(prefs.begin("aidiy-display",false)){
      ui.saved=prefs.putBytes("touch5v1",ui.samples,sizeof(ui.samples))==sizeof(ui.samples);
      prefs.end();
    }
  }
  static uint16_t median(uint16_t a,uint16_t b,uint16_t c){
    if(a>b){const auto t=a;a=b;b=t;}
    return c<a?a:c>b?b:c;
  }
  bool contact(TFT_eSPI &screen,Point &point){
    // 液晶とSDを使っていない間だけ、XPT2046をTFT_eSPIの低速SPIで読む。
    if(digitalRead(touchIRQ)!=LOW)return false;
    const auto pressure=screen.getTouchRawZ();
    if(pressure<(ui.down?240:350)||pressure>4095)return false;
    uint16_t x[3],y[3];
    for(int i=0;i<3;i++)screen.getTouchRaw(x+i,y+i);
    point={median(x[0],x[1],x[2]),median(y[0],y[1],y[2])};
    return point.x>0&&point.x<4095&&point.y>0&&point.y<4095;
  }
  void poll(TFT_eSPI &screen,uint32_t now,bool standby){
    if(!enabled||uint32_t(now-sampled)<6)return;
    sampled=now;
    Point raw{};
    const bool pressed=contact(screen,raw);
    const bool oldBgr=ui.info.bgr;
    ui.input(pressed,raw,now,standby);
    if(oldBgr!=ui.info.bgr){
      orient(screen,true);
      storeColor();
      band=View::H;
    }
    if(ui.save)store();
  }
  // 1回に1帯だけ転送し、帯と帯の間でもタッチを読み取る。
  void render(TFT_eSPI &screen,uint32_t now){
    // 連続した筆跡やスクロールの更新で、描画が毎回先頭の帯へ戻らないようにする。
    const bool active=(ui.page==Page::Game&&!ui.game.over)||(ui.page==Page::BrickGame&&ui.bricks.flying);
    if(drawing!=ui.page||(band==View::H&&(ui.dirty||(active&&uint32_t(now-rendered)>=40)))){
      ui.dirty=false;rendered=now;band=0;drawing=ui.page;
      if(ui.page==Page::Game)ui.game.advance(now);
      if(ui.page==Page::BrickGame)ui.bricks.advance(now);
    }
    if(band==View::H){delay(3);return;}
    view.draw(ui,band);
    screen.pushImage(0,band,View::W,View::Rows,view.pixels);
    band+=View::Rows;
    if(band%32==0)delay(1);
  }
};
} // namespace displayui
