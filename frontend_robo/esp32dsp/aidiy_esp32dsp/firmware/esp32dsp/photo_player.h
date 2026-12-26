// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "photo_card.h"
#include "photo_catalog.h"
#include "photo_decode.h"
#include "photo_playback.h"

// 受信済みのPC画面を上書きしないよう、起動時の待受に限って動かす。
// TFT・タッチ・SDは同じSPIバス。ファイルの読み取り中に別タスクから描画しない。
namespace album {
static bool photoPump();
struct Player {
  Card card;
  static_assert(sizeof(shown)>=sizeof(Walk)&&sizeof(shown)>sizeof(Sampler)+sizeof(JPEGDEC)+8,
                "Standby work area");
  Standby timer;
  Playback play;
  Catalog catalog;
  Order order;
  Render render;
  Picture pictures[2];
  bool active=false,abort=false,painting=false,notified=false;
  unsigned current=~0u,pending=~0u,failed=0;
  uint32_t polled=0,yielded=0;

  bool allowed() const {
    if(!bleReady||shownMode||localScreen||panel.ui.local()||panel.ui.down||!locked())return false;
    const bool ok=displayLink.idle()&&receiver.state!=aidiy::Receiving&&receiver.state!=aidiy::Ready;
    unlock();
    return ok;
  }
  bool poll(uint32_t now){
    if(abort)return false;
    if(uint32_t(now-polled)<6)return true;
    polled=now;
    pollTouch(now,painting);
    if(!allowed()){abort=true;return false;}
    checkAdvertising(now);
    if(uint32_t(now-yielded)>=35){delay(1);yielded=now;}
    return true;
  }
  bool paint(unsigned slot,float progress,unsigned alpha=0){
    const Picture &pic=pictures[slot];
    // 先読みが完了しファイルを閉じた後だけ、展開器の領域を次の行の合成に使う。
    static_assert(sizeof(Fade)<=sizeof(shown),"Fade work area");
    auto blend=alpha?new(shown) Fade:nullptr;
    if(blend)blend->plan(pictures[play.back()]);
    using displayui::View;
    painting=true;
    render.plan(pic,pic.motion.at(progress));
    for(int top=0;top<View::H;top+=View::Rows){
      if(!poll(millis()))return false;
      for(int row=0;row<View::Rows;row++){
        auto out=panel.view.pixels+View::W*row;
        render.line(pic,top+row,out);
        if(blend)blend->overlay(pictures[play.back()],top+row,out,alpha);
      }
      tft.pushImage(0,top,View::W,View::Rows,panel.view.pixels);
    }
    return true;
  }
  bool pump(){
    const uint32_t now=millis();
    if(!poll(now))return false;
    // 先読み中はSDとCPUに時間を残す。準備完了後は通常のフレーム間隔に戻す。
    const auto interval=Playback::FrameMs+(!play.ready&&!play.single?70:0);
    if(play.visible&&uint32_t(now-play.drawn)>=interval){
      const float t=play.progress(now);
      if(!play.single&&uint32_t(play.drawn-play.started)>=Playback::SlideMs)return true;
      play.drawn=now;
      return paint(play.front,t);
    }
    return true;
  }
  void notice(const char16_t *text,bool problem=false){
    if(!painting&&allowed()){
      idleScreen("Bluetooth ready",text,problem);
      notified=true;
    }
  }
  void countNotice(){
    char16_t text[20]={};
    const char16_t *prefix=catalog.imagesOnly()?u"images ":u"SD ";
    unsigned n=0;
    while(*prefix)text[n++]=*prefix++;
    unsigned scale=1;
    while(catalog.count/scale>=10)scale*=10;
    for(;scale;scale/=10)text[n++]=u'0'+(catalog.count/scale)%10;
    text[n]=u'枚';
    notice(text);
  }
  void stop(bool retry=false){
    card.close();
    for(auto &p:pictures){free(p.pixels);p.pixels=nullptr;}
    free(catalog.names);catalog=Catalog{};
    if((painting||(notified&&!retry))&&!panel.ui.local()&&!shownMode)idleScreen();
    if(active)Serial.println("PHOTO stopped");
    active=abort=painting=false;
    if(retry)timer.retry(millis(),card.response==1?Playback::RetryMs:5000);
    else{timer.reset(millis());notified=false;}
  }
  bool reserve(Picture &next,bool png){
    // PNGの32KiB辞書は展開中だけ必要。JPEGやBMPの2枚が続く間は確保済みの領域を再利用する。
    if(!png&&next.pixels&&next.w==320)return true;
    if(png&&play.visible&&next.pixels){
      auto &front=pictures[play.front];
      // 大きな空き領域が分断されないよう、必要なときだけ表示中の画像を手前に寄せる。
      if(uintptr_t(next.pixels)<uintptr_t(front.pixels)&&next.bytes()>=front.bytes()){
        memcpy(next.pixels,front.pixels,front.bytes());
        free(front.pixels);front.pixels=next.pixels;next.pixels=nullptr;
        if(auto p=static_cast<uint16_t*>(realloc(front.pixels,front.bytes())))front.pixels=p;
      }
    }
    free(next.pixels);next=Picture{};
    const size_t keep=png?TINFL_LZ_DICT_SIZE+12*1024:20*1024;
    for(unsigned w=320;w>=144;w-=16){
      const unsigned h=w*3/4;
      const size_t bytes=w*h/2;
      if(ESP.getFreeHeap()<keep+bytes)continue;
      auto memory=static_cast<uint16_t*>(malloc(bytes));
      if(!memory)continue;
      if(png&&ESP.getMaxAllocHeap()<TINFL_LZ_DICT_SIZE+512){free(memory);continue;}
      next.pixels=memory;next.w=w;next.h=h;next.packed=true;
      Serial.printf("PHOTO buffers=%u %ux%u 4bpp heap=%u largest=%u\n",play.visible?2:1,w,h,
                    ESP.getFreeHeap(),ESP.getMaxAllocHeap());
      return true;
    }
    return false;
  }
  bool start(){
    play=Playback{};order=Order{};failed=0;current=pending=~0u;
    abort=painting=false;
    const auto started=millis();
    if(!card.mount()){
      notice(card.response==1?u"SD 読込エラー":u"SD 未検出",true);
      return false;
    }
    notice(u"SD 検索中");
    auto cache=static_cast<char*>(malloc(4096));
    if(!catalog.scan(shown,"/sd",cache,4096,photoPump)){
      if(!abort){notice(u"SD 読込エラー",true);Serial.println("PHOTO directory error");}
      return false;
    }
    Serial.printf("PHOTO catalog=%u root=%s cached=%u skipped=%u ms=%u heap=%u largest=%u\n",
                  catalog.count,catalog.imagesOnly()?"images":"all",catalog.cached,catalog.skipped,
                  unsigned(millis()-started),ESP.getFreeHeap(),ESP.getMaxAllocHeap());
    if(!catalog.count){
      notice(catalog.imagesOnly()?u"images 写真なし":u"SD 写真なし",true);
      return false;
    }
    // 探索で使わなかったパス一覧の領域を写真に戻す。
    if(catalog.used&&catalog.used<catalog.capacity){
      if(auto trimmed=static_cast<char*>(realloc(catalog.names,catalog.used))){
        catalog.names=trimmed;catalog.capacity=catalog.used;
      }
    }
    countNotice();
    play.single=catalog.count==1;
    active=true;
    return true;
  }
  void prepare(){
    const uint32_t started=millis();
    pending=order.next(catalog.count,esp_random);
    if(pending==current)return;
    auto &pic=pictures[play.back()];
    const auto path=catalog.path(shown,"/sd",pending,photoPump);
    FILE *f=path?fopen(path,"rb"):nullptr;
    // JPEGDECの小分けの要求をまとめて複数の512バイトセクタを一度に読む。
    constexpr size_t readBytes=4096,work=(sizeof(shown)-readBytes)&~size_t(7);
    static_assert(work>=sizeof(Sampler)+sizeof(JPEGDEC)+sizeof(blocks::Encoder)+14,"JPEG read buffer");
    const char *ext=path?strrchr(path,'.'):nullptr;
    const bool buffered=f&&ext&&!equalName(ext,".png")&&!equalName(ext,".bmp")&&
      setvbuf(f,reinterpret_cast<char*>(shown+work),_IOFBF,readBytes)==0;
    const Detector detector{aidiy_faces,size_t(aidiy_faces_end-aidiy_faces)};
    // 拡張子が異なる場合も、PNGの先頭バイトで辞書を見積もる。Sourceが読み出し位置を先頭に戻す。
    const int signature=f?fgetc(f):EOF;
    const bool allocated=signature!=EOF&&reserve(pic,signature==137);
    const bool ok=allocated&&loadPhoto(f,pic,detector,shown,buffered?work:sizeof(shown),photoPump);
    if(f)fclose(f);
    if(abort||!allowed()){stop();return;}
    if(!ok){
      if(!failed)Serial.println(signature!=EOF&&!allocated?"PHOTO insufficient RAM":"PHOTO unreadable image");
      if(++failed>=catalog.count){
        if(play.visible){play.single=true;Serial.println("PHOTO repeating current");}
        else{notice(u"SD 読込エラー",true);stop(true);}
      }
      return;
    }
    failed=0;play.ready=true;
    Serial.printf("PHOTO prepared=%s face=%d ms=%u free=%u stack=%u pixels=%ux%u\n",play.visible?"next":"first",
                  pic.face,unsigned(millis()-started),ESP.getFreeHeap(),unsigned(uxTaskGetStackHighWaterMark(nullptr)),
                  pic.storedW,pic.storedH);
  }
  void tick(){
    const uint32_t now=millis();
    if(!allowed()){
      if(active||card.mounted||notified)stop();
      else timer.reset(now);
      return;
    }
    if(!active){
      if(!timer.scanDue(now))return;
      if(!start()){stop(!abort);return;}
    }
    switch(play.action(millis())){
      case Playback::Prepare:prepare();break;
      case Playback::Blend:
        if(!paint(play.front,1,play.alpha))stop();
        break;
      case Playback::Show:
        // 最初の1枚の抽選・読み込み・構図計算は待受中。2枚目は全画面描画の後に限る。
        if(!play.visible&&!timer.due(millis()))return;
        if(!paint(play.back(),0)){stop();break;}
        if(play.fading)Serial.printf("PHOTO fade frames=%u ms=%u\n",play.blends,unsigned(millis()-play.fadeStart));
        current=pending;play.presented(millis());
        Serial.printf("PHOTO shown=%u at=%u\n",play.front,play.started);
        break;
      case Playback::Animate:if(!pump())stop();break;
      case Playback::Wait:break;
    }
  }
};
static Player photos;
static bool photoPump(){return photos.pump();}
} // namespace album
