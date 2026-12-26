// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <initializer_list>
#ifndef ARDUINO
#include <cassert>
#endif
#include "touch_ui.h"
#include "ui_font.h"

namespace displayui {
// 320×240を8行ずつ合成して送る。スプライトを消してから描くちらつきと全画面バッファを避ける。
struct View {
  static constexpr int W=320,H=240,Rows=8;
  static constexpr uint16_t night=0x0863,panel=0x1106,edge=0x224b,ink=0xf7df,
    mint=0x4f5b,sky=0x555f,dim=0x9d36,amber=0xfe67,coral=0xfb6a,lilac=0xb43f;
  uint16_t pixels[Rows*W];
  int top=0;
  UiFont font{};
  bool open(const uint8_t *data,size_t n){return font.open(data,n);}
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
  // 機器名・URLなどのASCIIと、日本語のUTF-16に同じ字形表を使う。
  template<typename Char>
  void label(int center,int y,const Char *str,int size,uint16_t color){
    if(!font.count||y>=top+Rows+4||y+size+4<=top)return;
    int width=0;
    for(const Char *p=str;*p;p++){
      const auto g=font.find(*p,size);
#ifndef ARDUINO
      assert(g&&"missing UI glyph");
#endif
      if(g)width+=g[0];
    }
    int left=center-width/2;
    for(const Char *p=str;*p;p++){
      const auto g=font.find(*p,size);
      if(!g)continue;
      const int w=g[1]&127,h=g[2],x0=left+int8_t(g[3]),y0=y+int8_t(g[4]);
      UiFont::Reader glyph(g);
      for(int dy=bound(top-y0,0,h);dy<bound(top+Rows-y0,0,h);dy++){
        auto line=pixels+(y0+dy-top)*W;
        for(int dx=bound(-x0,0,w);dx<bound(W-x0,0,w);dx++){
          const unsigned alpha=glyph.alpha(dy*w+dx);
          if(alpha)line[x0+dx]=UiFont::blend(line[x0+dx],color,alpha);
        }
      }
      left+=g[0];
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
  void back(int width=80){
    box(3,3,width-6,34,edge);
    label(width/2,12,u"メニュー",16,ink);
  }
  void title(const char16_t *text){
    back();label(198,10,text,19,ink);
  }
  void menu(const Panel &ui){
    static constexpr uint16_t colors[]={mint,sky,lilac,amber,coral,amber,mint,sky,dim};
    for(int i=0;i<itemCount;i++){
      const int y=menuTop+i*rowHeight-ui.scroll;
      if(y>=menuBottom||y+rowHeight<=menuTop||y>=top+Rows||y+rowHeight<=top)continue;
      const auto &item=items[i];
      const auto c=colors[item.number-1];
      box(6,y+2,262,40,panel);
      box(12,y+7,30,30,c);
      number(27,y+12,item.number,1,20,night);
      int width=0;
      for(const char16_t *ch=item.title;*ch;ch++)width+=16;
      label(51+width/2,y+14,item.title,16,ink);
    }
    rect(0,0,W,menuTop,night);rect(0,menuBottom,W,H-menuBottom,night);
    label(81,9,u"タッチメニュー",19,ink);
    box(232,3,82,32,edge);label(273,11,u"表示へ",16,ink);
    const int first=ui.scroll/rowHeight;
    number(175,11,first+1,1,16,dim);label(189,11,u"–",16,dim);
    number(201,11,first+visibleRows,1,16,dim);
    for(int dir:{-1,1}){
      const int mid=126+dir*44;
      const bool on=dir<0?ui.scroll>0:ui.scroll<maxScroll;
      box(menuRight,mid-42,43,84,on?edge:panel);
      for(int j=0;j<10;j++){
        const int y=mid+dir*(5-j);
        rect(291-j,y,5,2,on?mint:dim);rect(291+j,y,5,2,on?mint:dim);
      }
    }
    if(ui.timer.left==0)label(160,220,u"タイマー　時間です",16,coral);
    else label(160,220,u"上下にスワイプ　・　長押しで補正",14,dim);
  }
  static const char16_t *symbol(char op){
    switch(op){
      case '+':return u"＋";
      case '-':return u"−";
      case '*':return u"×";
      case '/':return u"÷";
      case '=':return u"＝";
      case '~':return u"±";
      case '<':return u"←";
      case 'C':return u"AC";
      case '.':return u".";
      default:return u"%";
    }
  }
  void calculator(const Calculator &calc){
    back();label(111,12,u"電卓",16,dim);
    if(calc.op)label(292,5,symbol(calc.op),24,amber);
    if(calc.error==Calculator::Error::None){
      int w=0;
      for(const char *p=calc.text;*p;p++){const auto g=font.find(*p,28);if(g)w+=g[0];}
      label(303-w/2,38,calc.text,28,ink);
    }else label(193,41,calc.error==Calculator::Error::Zero?u"0で割れません":u"表示できる範囲を超えました",16,coral);
    for(int row=0;row<4;row++)for(int col=0;col<5;col++){
      const int x=col*64,y=72+row*42;
      if(y>=top+Rows||y+42<=top)continue;
      const char k=Calculator::key(col,row);
      const bool digit=k>='0'&&k<='9';
      box(x+2,y+2,60,38,k=='='?mint:col>=3?edge:panel);
      if(digit)number(x+32,y+9,k-'0',1,24,ink);
      else label(x+32,y+9,symbol(k),24,k=='='?night:k=='C'?coral:col==3?amber:ink);
    }
  }
  void presence(const Panel &ui){
    static const char16_t *const names[]={u"在席",u"離席",u"出張",u"会議",u"休憩",u"退社"};
    static constexpr uint16_t colors[]={mint,amber,sky,lilac,0x67df,coral};
    back();
    if(ui.page==Page::PresenceSign){
      label(W/2,(H-120)/2,names[ui.presence],120,colors[ui.presence]);
      label(W-40,H-24,u"表示選択",16,dim);
      return;
    }
    for(int i=0;i<6;i++){
      const int x=i%3*W/3,y=presenceTop+i/3*presenceRowHeight;
      const bool selected=i==ui.presence;
      box(x+3,y+3,W/3-6,presenceRowHeight-6,selected?colors[i]:panel);
      label(x+W/6,y+(presenceRowHeight-32)/2,names[i],32,selected?night:colors[i]);
    }
  }
  void note(const Memo &m){
    static constexpr uint16_t palette[]={0xffff,0x08e5,0x127b,0xd90a};
    if(top<Memo::top){
      if(m.confirm){
        label(62,13,u"全消去しますか",16,ink);
        box(126,3,82,37,edge);label(167,13,u"やめる",16,ink);
        box(214,3,102,37,coral);label(265,13,u"消す",16,night);
      }else{
        back(72);
        for(int i=1;i<=3;i++){
          const int x=32+i*40;
          box(x+3,4,34,34,m.color==i?mint:edge);
          box(x+6,7,28,28,0xffff);box(x+8,9,24,24,palette[i]);
        }
        box(194,3,56,36,m.color?panel:mint);label(222,13,u"消し",16,m.color?ink:night);
        box(254,3,63,36,edge);label(285,13,u"全消去",16,ink);
      }
    }
    for(int y=bound(top,Memo::top,H);y<top+Rows;y++){
      auto line=pixels+(y-top)*W;
      for(int x=0;x<W;x++)line[x]=palette[m.at(x,y)];
    }
  }
  void timeText(int center,int y,uint32_t ms,int size,uint16_t color,bool stopwatch){
    char str[]="00:00:00.0";
    for(int i=6;i>=0;i-=3){
      const unsigned divisor=i==6?1000:i==3?60000:3600000;
      const unsigned v=ms/divisor%(i==0||(i==3&&!stopwatch)?100:60);
      str[i]='0'+v/10;str[i+1]='0'+v%10;
    }
    if(stopwatch)str[9]='0'+ms/100%10;
    else str[8]=0;
    label(center,y,str+(stopwatch?0:3),size,color);
  }
  void clockView(const Panel &ui){
    const auto &t=ui.timer;
    const auto &s=ui.watch;
    const bool watch=ui.watchTab,running=watch?s.running:t.running;
    back();
    box(82,3,84,34,watch?panel:sky);
    box(169,3,148,34,watch?sky:panel);
    label(124,12,u"タイマー",16,watch?dim:night);
    label(243,12,u"ストップウォッチ",16,watch?night:dim);
    if(watch){
      timeText(160,59,s.elapsed,44,ink,true);
      if(s.lapStart){
        label(75,128,u"直前ラップ",16,dim);
        timeText(205,122,s.lap,28,mint,true);
      }else label(160,128,u"計測中にラップを記録",16,dim);
      if(!t.left)label(160,157,u"タイマー　時間です",16,coral);
    }else{
      const uint16_t hint=t.running?dim:ink;
      for(int i=0;i<2;i++){
        box(5+244*i,52,66,57,panel);label(38+244*i,73,i?u"＋30秒":u"−30秒",16,hint);
      }
      if(t.left)timeText(160,56,t.seconds()*1000,44,ink,false);
      else label(160,69,u"時間です",24,coral);
      rect(10,117,300,4,edge);rect(10,117,300*t.left/(1000*t.preset),4,mint);
      static const char16_t *const presets[]={u"1分",u"3分",u"5分",u"25分"};
      for(int i=0;i<4;i++){
        const bool active=t.preset==60*Timer::minutes(i);
        box(i*80+4,131,72,43,active?edge:panel);
        label(i*80+40,144,presets[i],16,active?mint:hint);
      }
    }
    box(4,182,132,53,edge);box(142,182,174,53,running?amber:mint);
    label(70,200,watch&&running?u"ラップ":u"リセット",16,ink);
    const bool resume=watch?(s.elapsed>0&&s.elapsed<Stopwatch::limit):(t.left>0&&t.left!=t.preset*1000u);
    label(229,200,running?u"一時停止":resume?u"再開":u"開始",16,night);
  }
  void infoLine(int y,const char16_t *name,uint32_t n,bool mib=false){
    if(y>=top+Rows+2||y+20<=top)return;
    label(79,y,name,16,dim);
    char text[20]={};
    int pos=19;
    text[--pos]='B';
    if(mib){text[--pos]='i';text[--pos]='M';n/=1048576u;}
    text[--pos]=' ';
    for(int i=0;!i||n;i++){
      if(i&&i%3==0)text[--pos]=',';
      text[--pos]='0'+n%10;n/=10;
    }
    label(243,y,text+pos,16,ink);
  }
  void information(const DeviceInfo &info){
    title(u"機器状況");
    box(8,40,304,42,panel);
    label(160,43,info.name,16,ink);
    label(160,62,info.connected?u"Bluetooth 接続中":u"Bluetooth 未接続",16,info.connected?mint:amber);
    infoLine(85,u"フラッシュ",info.flash,true);
    infoLine(105,u"アプリ領域",info.capacity);
    infoLine(125,u"使用中",info.used);
    infoLine(145,u"うちフォント",info.fonts);
    infoLine(165,u"アプリの空き",info.freeSpace());
    rect(14,187,292,5,edge);
    if(info.capacity&&info.used<=info.capacity)rect(14,187,292ULL*info.used/info.capacity,5,mint);
    // 左の原色と文字が一致する方を選ぶ。選択状態は赤青の順に影響されない白黒で示す。
    const int y=DeviceInfo::orderTop;
    static const char16_t *const names[]={u"赤",u"緑",u"青"};
    static constexpr uint16_t colors[]={0xf800,0x07e0,0x001f};
    for(int i=0;i<3;i++){
      box(6+i*38,y+3,35,34,colors[i]);
      label(23+i*38,y+12,names[i],16,i==1?0:0xffff);
    }
    label(148,y+12,info.colorSaved?u"色順":u"未保存",16,ink);
    for(int i=0;i<2;i++){
      const int x=DeviceInfo::orderLeft+i*DeviceInfo::orderWidth;
      const bool selected=info.bgr==(i==0);
      box(x+2,y,DeviceInfo::orderWidth-4,39,selected?0xffff:edge);
      label(x+DeviceInfo::orderWidth/2,y+12,i?u"RGB":u"BGR",16,selected?0:ink);
    }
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
      box(69,181,182,47,edge);label(160,196,u"メニュー",16,ink);
    }
  }
  void moleGame(const Mole &m){
    title(u"もぐらタッチ");
    for(int i=0;i<9;i++){
      const int cx=35+i%3*70,cy=74+i/3*64;
      if(cy-32>=top+Rows||cy+32<=top)continue;
      box(cx-32,cy-29,64,58,panel);
      box(cx-24,cy+6,48,15,night);
      if(m.running?i!=m.target:i!=4)continue;
      if(m.hit&&m.running){
        diamond(cx,cy,19,amber);diamond(cx,cy,13,panel);
        label(cx,cy-8,u"+1",16,mint);
      }else{
        box(cx-16,cy-19,32,34,0xb446);
        box(cx-12,cy-16,24,26,0xd52a);
        rect(cx-9,cy-9,4,6,night);rect(cx+5,cy-9,4,6,night);
        box(cx-11,cy-1,22,13,0xff54);diamond(cx,cy,5,coral);
        box(cx-22,cy+8,10,9,0xff54);box(cx+12,cy+8,10,9,0xff54);
      }
    }
    label(243,53,u"得点",16,dim);number(288,51,m.score,m.score>=100?3:2,20,ink);
    label(243,85,u"最高",16,dim);number(288,83,m.best,m.best>=100?3:2,20,mint);
    number(252,120,m.seconds,2,28,m.seconds>5?ink:coral);label(286,130,u"秒",16,dim);
    if(!m.running){
      box(214,174,102,56,mint);label(265,194,m.seconds?u"開始":u"もう一度",16,night);
    }else{
      label(265,192,u"タッチ！",16,amber);
      rect(220,220,90,4,edge);rect(220,220,3*m.seconds,4,mint);
    }
  }
  void brickGame(const Bricks &b){
    static constexpr uint16_t colors[]={coral,amber,mint,sky};
    back();label(140,12,u"ブロック崩し",16,ink);
    number(217,10,b.count-b.left,2,20,mint);
    for(int i=0;i<3;i++)diamond(257+20*i,19,6,i<b.life?coral:edge);
    rect(0,39,W,1,edge);
    for(int i=0;i<b.count;i++){
      if(!(b.blocks&(1u<<i)))continue;
      const int x=Bricks::bx(i),y=Bricks::by(i);
      rect(x,y,41,14,colors[i/b.columns]);
      rect(x+1,y,39,1,ink);rect(x+1,y+12,39,2,edge);
    }
    rect(b.paddle-b.half,b.paddleY,b.half*2,8,mint);
    rect(b.paddle-16,b.paddleY,32,2,ink);
    const int x=b.x/8,y=b.y/8;
    rect(x-4,y-2,9,5,ink);rect(x-2,y-4,5,9,ink);
    if(b.over()){
      box(37,124,246,78,panel);
      label(160,131,b.left?u"GAME OVER":u"CLEAR",28,b.left?coral:mint);
      label(160,170,u"タップで再スタート",16,ink);
    }else if(!b.flying){
      label(160,148,u"ドラッグで移動　タップで発射",16,ink);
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
    rect(0,219,320,21,panel);label(115,222,u"ドラッグで移動　タップで発射",14,dim);
    rect(232,219,88,21,edge);label(276,222,u"メニュー",14,ink);
  }
  void draw(const Panel &ui,int y){
    top=y;rect(0,y,W,Rows,night);
    if(ui.page==Page::Menu)menu(ui);
    else if(ui.page==Page::Calc)calculator(ui.calc);
    else if(ui.page==Page::Presence||ui.page==Page::PresenceSign)presence(ui);
    else if(ui.page==Page::Note)note(ui.memo);
    else if(ui.page==Page::Clock)clockView(ui);
    else if(ui.page==Page::Info)information(ui.info);
    else if(ui.page==Page::Game)play(ui.game);
    else if(ui.page==Page::MoleGame)moleGame(ui.mole);
    else if(ui.page==Page::BrickGame)brickGame(ui.bricks);
    else calibration(ui);
  }
};
} // namespace displayui
