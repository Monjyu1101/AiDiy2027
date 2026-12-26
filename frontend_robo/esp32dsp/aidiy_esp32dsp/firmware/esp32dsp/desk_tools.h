// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <string.h>
#include "shooter.h"

namespace displayui {
// 電卓は演算子を押した順に計算。入力中の小数点と末尾の0はそのまま残す。
struct Calculator {
  enum class Error {None,Zero,Limit};
  char text[16]="0";
  char op=0;
  double held=0;
  bool waiting=false,result=false;
  Error error=Error::None;

  static char key(int col,int row){
    // C=全消去、<=1字消去、~=符号反転
    return "789/C456*<123-~0.%+="[row*5+col];
  }
  double value() const {
    double n=0,scale=1;
    bool fraction=false;
    for(const char *p=text;*p;p++){
      if(*p=='.')fraction=true;
      else if(*p!='-'){
        n=n*10+(*p-'0');
        if(fraction)scale*=10;
      }
    }
    return (text[0]=='-'?-n:n)/scale;
  }
  // 最大10桁、小数部は8桁まで。小数の文字列変換に大きなprintf実装を使わない。
  void display(double n){
    const bool negative=n<0;
    if(negative)n=-n;
    if(!(n<1e10)){error=Error::Limit;return;}
    unsigned places=8;
    uint64_t scale=100000000;
    while(places&&n*scale+0.5>=1e10){--places;scale/=10;}
    uint64_t v=uint64_t(n*scale+0.5);
    if(v>=10000000000ULL||(n!=0&&v==0)){error=Error::Limit;return;}
    char *out=text;
    if(negative&&v)*out++='-';
    while(places&&v%10==0){v/=10;--places;}
    char reverse[14];unsigned len=0;
    do{
      if(places&&len==places)reverse[len++]='.';
      reverse[len++]=char('0'+v%10);v/=10;
    }while(v||len<=places);
    while(len)*out++=reverse[--len];
    *out=0;
  }
  void press(char k){
    const bool digit=k>='0'&&k<='9';
    if(k=='C'||(error!=Error::None&&(digit||k=='.')))*this=Calculator();
    if(k=='C'||error!=Error::None)return;
    if(digit||k=='.'||k=='~'||k=='<'){
      if(waiting||(result&&(digit||k=='.')))strcpy(text,"0");
      waiting=result=false;
      const size_t len=strlen(text);
      char *number=text+(text[0]=='-');
      if(k=='~'){
        if(text[0]=='-')memmove(text,text+1,len);
        else{memmove(text+1,text,len+1);text[0]='-';}
      }else if(k=='<'){
        text[len-1]=0;
        if(!*number)strcpy(text,"0");
      }else{
        const char *dot=strchr(number,'.');
        if(k=='.'&&dot)return;
        if(digit&&strcmp(number,"0")==0){*number=k;return;}
        if(strlen(number)-(dot!=nullptr)>=10||(dot&&strlen(dot+1)>=8))return;
        text[len]=k;text[len+1]=0;
      }
      return;
    }
    const double n=value();
    if(k=='%'){
      display((op=='+'||op=='-'?held:1)*n/100);
      waiting=false;result=true;return;
    }
    if(waiting&&k!='='){op=k;return;}
    switch(op){
      case '+':case '-':{
        const double before=held;
        held+=op=='+'?n:-n;
        // 0.1+0.2-0.3 などの相殺時に残る丸め誤差は0とする。
        const double tolerance=(before<0?-before:before)*1e-15;
        if(held>-tolerance&&held<tolerance)held=0;
        break;
      }
      case '*':held*=n;break;
      case '/':
        if(n==0){error=Error::Zero;return;}
        held/=n;break;
      default:held=n;
    }
    display(held);
    result=k=='=';waiting=!result;op=result?0:k;
  }
};

struct Timer {
  static constexpr int step=30,limit=99*60+30;
  static int minutes(int i){return i==0?1:i==1?3:i==2?5:25;}
  int preset=180;
  uint32_t left=180000,last=0;
  bool running=false;
  int seconds() const {return (left+999)/1000;}
  void set(int seconds){
    preset=bound(seconds,step,limit);
    left=preset*1000u;running=false;
  }
  bool tick(uint32_t now){
    if(!running)return false;
    const int previous=seconds();
    const uint32_t elapsed=now-last;
    last=now;
    left=elapsed>=left?0:left-elapsed;
    if(!left)running=false;
    return seconds()!=previous;
  }
  void toggle(uint32_t now){
    if(running){tick(now);running=false;return;}
    if(!left)set(preset);
    running=true;last=now;
  }
};

// ミリ秒の差分を加算する。画面を切り替えても計測は続き、millis() の周回にも対応する。
struct Stopwatch {
  static constexpr uint32_t limit=100u*60*60*1000-1;
  uint32_t elapsed=0,last=0,lapStart=0,lap=0;
  bool running=false;
  bool tick(uint32_t now){
    if(!running)return false;
    const uint32_t prev=elapsed,delta=now-last;
    last=now;
    if(delta>=limit-elapsed){elapsed=limit;running=false;}
    else elapsed+=delta;
    return elapsed/100!=prev/100||!running;
  }
  void toggle(uint32_t now){
    if(running){tick(now);running=false;return;}
    if(elapsed==limit)*this=Stopwatch();
    last=now;running=true;
  }
  void split(){
    if(!running){*this=Stopwatch();return;}
    lap=elapsed-lapStart;lapStart=elapsed;
  }
};

// 1画素2ビットで背景とペン3色を保持。電源断で消え、フラッシュには書かない。
struct Memo {
  static constexpr int top=44,width=320,height=240-top;
  uint8_t pixels[width*height/4]={};
  uint8_t color=1;
  bool confirm=false;
  uint8_t at(int x,int y)const{
    const int p=(y-top)*width+x;
    return (pixels[p/4]>>((p%4)*2))&3;
  }
  void stamp(int x,int y){
    const int r=color?2:7;
    for(int j=bound(y-r,top,239);j<=bound(y+r,top,239);j++){
      for(int i=bound(x-r,0,319);i<=bound(x+r,0,319);i++){
        if((i-x)*(i-x)+(j-y)*(j-y)>r*r)continue;
        const int pos=(j-top)*width+i,shift=(pos%4)*2;
        auto &byte=pixels[pos/4];
        byte=(byte&~(3<<shift))|(color<<shift);
      }
    }
  }
  void stroke(Point a,Point b){
    const int dx=b.x-a.x,dy=b.y-a.y;
    const int steps=bound(distance(dx,0)>distance(dy,0)?distance(dx,0):distance(dy,0),1,320);
    for(int i=0;i<=steps;i++)stamp(a.x+dx*i/steps,a.y+dy*i/steps);
  }
};
} // namespace displayui
