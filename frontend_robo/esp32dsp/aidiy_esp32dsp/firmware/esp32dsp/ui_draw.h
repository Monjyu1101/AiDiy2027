// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <initializer_list>
#include "touch_ui.h"
#include "text.h"

namespace displayui {
// 320×240を8行ずつ合成して送る。スプライトを消してから描くちらつきと全画面バッファを避ける。
struct View {
  static constexpr int W=320,H=240,Rows=8;
  static constexpr uint16_t night=0x0863,panel=0x1106,edge=0x224b,ink=0xf7df,
    mint=0x4f5b,sky=0x555f,dim=0x9d36,amber=0xfe67,coral=0xfb6a,lilac=0xb43f;
  uint16_t pixels[Rows*W];
  int top=0;
  aidiy::Font font{};
  bool open(const uint8_t *data,size_t n){return font.open(data,n,0);}
  void dot(int x,int y,uint16_t c){
    if(unsigned(x)<W&&unsigned(y-top)<Rows)pixels[(y-top)*W+x]=c;
  }
  void rect(int x,int y,int w,int h,uint16_t c){
    if(y>=top+Rows||y+h<=top)return;
    const int x1=bound(x,0,W),x2=bound(x+w,0,W),y2=bound(y+h,top,top+Rows);
    for(int j=bound(y,top,top+Rows);j<y2;j++){
      auto line=pixels+(j-top)*W;
      for(int i=x1;i<x2;i++)line[i]=c;
    }
  }
  void box(int x,int y,int w,int h,uint16_t c){
    rect(x+5,y,w-10,h,c);rect(x+2,y+2,w-4,h-4,c);rect(x,y+5,w,h-10,c);
  }
  void diamond(int x,int y,int r,uint16_t c){
    if(y-r>=top+Rows||y+r<top)return;
    for(int j=-r;j<=r;j++){
      const int d=r-distance(j,0);rect(x-d,y+j,d*2+1,1,c);
    }
  }
  void label(int center,int y,const char16_t *str,int size,uint16_t color){
    if(!font.count||y>=top+Rows||y+size<=top)return;
    int width=0;
    for(const char16_t *p=str;*p;p++)width+=font.advance(font.find(*p),size);
    int left=center-width/2;
    for(const char16_t *p=str;*p;p++){
      const auto id=font.find(*p);
      if(id==font.count)continue;
      const auto bits=font.bits+id*font.stride;
      const int w=font.advance(id,size);
      for(int dy=bound(top-y,0,size);dy<bound(top+Rows-y,0,size);dy++){
        const unsigned row=((2*dy+1)*font.side/(2*size))*font.side;
        for(int dx=0;dx<w;dx++){
          const unsigned pos=row+(2*dx+1)*font.side/(2*size);
          if(bits[pos/8]&(128>>(pos%8)))dot(left+dx,y+dy,color);
        }
      }
      left+=w;
    }
  }
  void number(int x,int y,unsigned n,int digits,int size,uint16_t color){
    char16_t text[9]={};
    for(int k=digits-1;k>=0;k--){text[k]=u'0'+n%10;n/=10;}
    label(x,y,text,size,color);
  }
  void cross(int x,int y,uint16_t color){
    rect(x-16,y,33,1,color);rect(x,y-16,1,33,color);
    diamond(x,y,11,color);diamond(x,y,9,night);diamond(x,y,3,ink);
  }
  void drone(int x,int y,int kind,int flap){
    const uint16_t c=kind==0?mint:kind==1?lilac:amber;
    if(y-10>=top+Rows||y+10<top)return;
    for(int side:{-1,1}){
      for(int i=0;i<6;i++){
        const int tip=kind==0?i-4:kind==1?3-i:distance(i,3)-2;
        rect(x+side*(6+i)-1,y+tip+flap,2,5-i/2,c);
      }
    }
    diamond(x,y,7,c);diamond(x,y,5,edge);diamond(x,y,3,c);
    rect(x-1,y-1,3,2,ink);
  }
  void ship(int x,int y,int tick){
    for(int j=0;j<17;j++){
      const int half=j<9?j/2:4+(j-8);
      rect(x-half,y-9+j,1+2*half,1,ink);
    }
    diamond(x,y+1,4,sky);diamond(x,y,2,mint);
    rect(x-2,y+6,5,4,edge);rect(x-1,y+8,3,2+(tick/3)%3,amber);
    rect(x-10,y+5,5,3,mint);rect(x+6,y+5,5,3,mint);
  }
  void footer(const char16_t *text){
    rect(0,219,320,1,edge);rect(0,220,320,20,panel);
    label(160,222,text,14,dim);
  }
  void menu(){
    label(160,14,u"タッチメニュー",24,ink);
    rect(135,45,50,2,mint);
    box(18,59,284,64,0x1170);box(19,60,282,62,panel);
    box(18,132,284,64,0x14f2);box(19,133,282,62,0x0948);
    cross(49,90,mint);drone(49,164,2,0);
    label(181,69,u"キャリブレーション",20,ink);
    label(181,96,u"四隅と中央の5点で補正",14,dim);
    label(181,142,u"インベーダー",21,mint);
    label(181,170,u"ドラッグで移動・タップで発射",14,ink);
    footer(u"長押しで補正　・　3回タップで戻る");
  }
  void calibration(const Panel &ui){
    if(ui.page==Page::Calibrate){
      const int n=ui.stage;
      const char16_t *names[]={u"左上",u"右上",u"右下",u"左下",u"中央"};
      label(160,n==4?25:61,u"キャリブレーション",19,ink);
      label(160,n==4?54:93,u"十字の中心をタップ",16,dim);
      box(101,143,118,33,panel);
      label(132,150,names[n],18,mint);number(171,150,n+1,1,18,ink);
      label(193,150,u"/ 5",18,dim);
      for(int i=0;i<5;i++)rect(110+21*i,185,16,3,i<n?mint:i==n?amber:edge);
      for(int i=0;i<n;i++)diamond(targets[i].x,targets[i].y,4,mint);
      cross(targets[n].x,targets[n].y,amber);
      label(160,207,u"3回タップで戻る",14,dim);
    }else{
      const bool done=ui.page==Page::Done;
      diamond(160,52,17,done?mint:amber);diamond(160,52,11,night);
      label(160,86,done?u"補正完了":u"補正をやり直します",23,ink);
      label(160,130,done?(ui.saved?u"本体に保存しました":u"今回の起動中のみ有効です"):u"タップして左上から再開",16,done?mint:amber);
      footer(u"3回タップでメッセージに戻る");
    }
  }
  void play(const Shooter &g){
    rect(0,0,320,28,panel);rect(0,28,320,1,edge);
    label(32,6,u"SCORE",16,dim);number(85,4,g.score,5,20,mint);
    label(168,6,u"WAVE",16,dim);number(205,5,g.wave,2,18,ink);
    for(int i=0;i<3;i++)diamond(263+18*i,14,6,i<g.life?coral:edge);
    for(int i=0;i<64;i++){
      const int x=(i*137+53)%320,y=32+(i*67+i*i*17)%184;
      dot(x,y,i%7==0?dim:edge);if(i%7==0)dot(x+1,y,edge);
    }
    for(const auto &d:g.drones)if(d.alive)drone(d.x,d.y,d.kind,(g.tick/10+d.kind)%2);
    for(const auto &s:g.shots)if(s.active){rect(s.x-1,s.y-3,3,9,mint);rect(s.x,s.y-4,1,6,ink);}
    for(const auto &s:g.drops)if(s.active){diamond(s.x,s.y,4,coral);diamond(s.x,s.y,1,amber);}
    for(const auto &s:g.sparks)if(s.life){
      for(const int dx:{-1,0,1})for(const int dy:{-1,0,1})
        if(dx||dy)rect(s.x+dx*(12-s.life),s.y+dy*(12-s.life),2,2,s.life>4?amber:coral);
    }
    if(!g.immune||g.immune%8<5)ship(g.ship,g.shipY,g.tick);
    if(g.over||g.pause){
      box(41,79,238,83,edge);box(43,81,234,79,panel);
      label(160,90,g.over?u"GAME OVER":u"WAVE CLEAR",28,g.over?coral:mint);
      label(160,129,g.over?u"タップで再スタート":u"次のウェーブへ",16,ink);
    }
    footer(u"ドラッグで移動　タップで発射　3回で戻る");
  }
  void draw(const Panel &ui,int y){
    top=y;rect(0,y,W,Rows,night);
    if(ui.page==Page::Menu)menu();
    else if(ui.page==Page::Game)play(ui.game);
    else calibration(ui);
  }
};
} // namespace displayui
