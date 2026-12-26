// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <set>
#include <string>
#include <vector>
#include "../aidiy_esp32dsp/firmware/esp32dsp/photo_catalog.h"
#include "../aidiy_esp32dsp/firmware/esp32dsp/photo_decode.h"
#include "../aidiy_esp32dsp/firmware/esp32dsp/photo_playback.h"
using namespace album;
alignas(8) static uint8_t work[28802];
static uint32_t randomValue(){static uint32_t n=7;return n=n*1664525u+1013904223u;}
static bool cancel(){return false;}

static void checkCatalog(){
  Catalog c;char cache[36];
  assert(c.scan(work,"catalog",cache,sizeof(cache)));
  assert(c.count==6&&c.cached>0&&c.cached<c.count&&c.hasPng&&!c.skipped);
  std::set<std::string> seen;
  for(unsigned i=0;i<c.count;i++){
    const auto path=c.path(work,"catalog",i);
    assert(path&&supported(path));
    assert(seen.emplace(path).second);
    FILE *f=fopen(path,"rb");assert(f);fclose(f);
  }
  assert(!c.path(work,"catalog",6));
  assert(!c.scan(work,"catalog",nullptr,0,cancel));
  assert(c.scan(work,"catalog",nullptr,0)&&!c.cached&&c.count==6);
  assert(c.scan(work,"empty",cache,sizeof(cache))&&!c.count&&!c.hasPng);
  assert(!c.scan(work,"missing",cache,sizeof(cache)));
  assert(c.scan(work,"scoped",nullptr,0)&&c.imagesOnly()&&c.count==2&&c.hasPng);
  for(unsigned i=0;i<c.count;i++){
    auto path=c.path(work,"scoped",i);
    assert(path&&strstr(path,"scoped/IMages/")==path);
  }
  char large[256];
  assert(c.scan(work,"scoped",large,sizeof(large))&&c.count==2&&c.cached==2);
  for(unsigned i=0;i<c.count;i++)assert(strstr(c.path(work,"scoped",i),"scoped/IMages/"));
  assert(c.scan(work,"scoped-empty",large,sizeof(large))&&c.imagesOnly()&&!c.count);
  assert(!c.path(work,"scoped-empty",0));
  assert(c.scan(work,"scoped-file",large,sizeof(large))&&!c.imagesOnly()&&c.count==1);
  assert(c.scan(work,"nested",large,sizeof(large))&&!c.imagesOnly()&&c.count==2);
  Order order;
  assert(order.next(0,randomValue)==~0u);
  for(unsigned size:{1,2,3,10,127,256,257,1000,10007}){
    unsigned last=~0u;
    for(int cycle=0;cycle<3;cycle++){
      std::set<unsigned> ids;
      for(unsigned i=0;i<size;i++){
        const auto id=order.next(size,randomValue);
        assert(id<size&&(size==1||id!=last)&&ids.insert(id).second);
        last=id;
      }
      assert(ids.size()==size);
    }
  }
}
static void timing(){
  const uint32_t t=0xfffff000u;
  Standby idle;idle.reset(t);
  assert(!idle.due(t+29999)&&idle.due(t+30000));
  assert(!idle.scanDue(t+249)&&idle.scanDue(t+250));
  idle.retry(t+20000,5000);
  assert(!idle.scanDue(t+24999)&&idle.scanDue(t+25000));
  assert(!idle.due(t+29999)&&idle.due(t+30000));
  idle.retry(t+35000);assert(idle.due(t+35001)&&!idle.scanDue(t+49999)&&idle.scanDue(t+50000));
  Playback p;
  assert(p.action(t)==Playback::Prepare&&!p.visible&&p.back()==0);
  p.ready=true;
  assert(p.action(t)==Playback::Show&&!p.visible);
  p.presented(t);
  assert(p.action(t)==Playback::Prepare&&p.front==0&&p.back()==1);
  p.ready=true;
  assert(p.action(t)==Playback::Wait);
  assert(p.action(t+150)==Playback::Animate);
  assert(p.action(t+11999)==Playback::Animate);
  assert(p.action(t+12000)==Playback::Wait&&p.fading&&p.alpha==0);
  unsigned previous=0;
  for(unsigned i=1;i<1500;i++){
    const auto action=p.action(t+12000+i);
    assert(p.front==0&&p.back()==1&&p.ready);
    if(action==Playback::Blend){assert(p.alpha>previous&&p.alpha<32);previous=p.alpha;}
    else assert(action==Playback::Wait);
  }
  assert(p.blends==31&&p.action(t+13500)==Playback::Show&&p.alpha==32);
  const uint32_t second=t+13500;
  p.presented(second);
  assert(!p.fading&&p.front==1&&p.back()==0&&p.action(second)==Playback::Prepare);
  // 先読みが長引いても今の写真を保持。次が整うまではフェードを始めない。
  assert(p.action(second+24000)==Playback::Prepare&&p.progress(second+24000)==1);
  p.ready=true;
  assert(p.action(second+24000)==Playback::Wait&&p.alpha==0);
  assert(p.action(second+24750)==Playback::Blend&&p.alpha==16);
  assert(p.action(second+25500)==Playback::Show);
  p.presented(second+25500);
  p.single=true;
  assert(p.progress(p.started+24000)==0&&p.progress(p.started+18000)==.5f&&p.progress(p.started+12000)==1);
  assert(p.action(p.started+24000)==Playback::Animate&&!p.fading);
}
static void blending(){
  const uint16_t red=0xf800,blue=0x001f;
  uint16_t before[4]={red,red,red,red},after[4]={blue,blue,blue,blue};
  Picture current,next;current.w=current.h=next.w=next.h=2;
  current.pixels=before;next.pixels=after;
  Render renderer;renderer.plan(current,Crop{});
  Fade fade;fade.plan(next);
  unsigned r=31,b=0;
  for(unsigned a=0;a<=32;a++){
    uint16_t row[320];renderer.line(current,120,row);fade.overlay(next,120,row,a);
    const auto v=row[0];assert(row[319]==v);
    if(!a)assert(v==red);
    if(a==32)assert(v==blue);
    assert(unsigned(v>>11)<=r&&(v&31u)>=b);
    r=v>>11;b=v&31;
    if(a==16)assert(r<15&&b==15);
    const auto c=uint16_t(randomValue());
    assert(Fade::pixel(c,v,0)==c&&Fade::pixel(c,v,32)==v);
  }
}
static void geometry(){
  Face face;Crop c;c.fit(1200,2400,face);
  assert(c.x==0&&c.w==1&&c.h==.375f&&c.y==.3125f);
  Motion m;m.plan(c,face);
  assert(fabsf(m.zoom-.18f)<.001f&&fabsf(m.x-m.zoom/2)<.0001f);
  assert(m.at(0).w==1&&m.at(.5f).w<.88f&&fabsf(m.at(1).w-.82f)<.001f);
  face.x=.94f;face.y=.85f;face.w=.1f;face.h=.2f;
  c.fit(4000,1000,face);m.plan(c,face);
  assert(c.x>.66f&&c.w<.34f&&m.x>m.zoom*.5f&&m.y>m.zoom*.5f);
  for(int i=-1;i<=101;i++){
    const auto v=m.at(i*.01f);
    assert(v.x>=0&&v.y>=0&&v.x+v.w<=1.0001f&&v.y+v.h<=1.0001f&&v.w==v.h);
  }
  uint16_t target[6]={};
  const uint16_t image[6]={1,2,3,4,5,6};
  const uint16_t expected[8][6]={{1,2,3,4,5,6},{3,2,1,6,5,4},{6,5,4,3,2,1},{4,5,6,1,2,3},
                                 {1,4,2,5,3,6},{4,1,5,2,6,3},{6,3,5,2,4,1},{3,6,2,5,1,4}};
  for(unsigned o=1;o<=8;o++){
    Sampler sample;Dimensions d;d.width=3;d.height=2;d.orientation=o;
    sample.plan(d,Crop{},target,d.w(),d.h(),false);
    for(int y=0;y<2;y++){
      sample.span(y,0,2,image+y*3);sample.span(y,2,1,image+y*3+2);
    }
    assert(sample.complete()&&!memcmp(target,expected[o-1],sizeof(target)));
  }
  for(int i=0;i<3000;i++){
    const uint16_t a=randomValue(),b=randomValue();
    const unsigned part=(randomValue()>>16)%32;
    const auto ref=[&](unsigned shift,unsigned mask){
      return ((((a>>shift)&mask)*(32-part)+((b>>shift)&mask)*part)/32)<<shift;
    };
    assert(mix(a,b,part)==(ref(0,31)|ref(5,63)|ref(11,31)));
    const auto rounded=[&](unsigned shift,unsigned mask){
      return (((((a>>shift)&mask)*(32-part)+((b>>shift)&mask)*part)+16)/32)<<shift;
    };
    assert(Render::interpolate(a,b,part)==(rounded(0,31)|rounded(5,63)|rounded(11,31)));
  }
}
static void detail(){
  // 幅2画素の縦線と横線は、152×114へ縮めると欠けていた。全方向で等倍保存を確認する。
  constexpr unsigned width=320,height=240;
  const uint16_t paper=0xffff,ink=0x0841;
  std::vector<uint16_t> chart(width*height);
  for(unsigned y=0;y<height;y++)for(unsigned x=0;x<width;x++)
    chart[y*width+x]=((x/2+y/2)&1)?ink:paper;
  for(unsigned o=1;o<=8;o++){
    Dimensions d;d.width=width;d.height=height;d.orientation=o;
    std::vector<uint16_t> packed(width*height/4+2,0x1234),direct(width*height);
    Picture p;p.w=d.w();p.h=d.h();p.packed=true;p.pixels=packed.data()+1;
    assert(p.bytes()==38400);
    Sampler encoded,reference;
    blocks::Encoder encoder;
    encoded.encoder=&encoder;
    encoded.plan(d,Crop{},p.pixels,p.w,p.h,false);
    reference.plan(d,Crop{},direct.data(),p.w,p.h,false);
    // JPEGの横方向の分割と、縦方向の帯のどちらも4画素境界とそろえない。
    for(unsigned top=0;top<height;top+=13)for(unsigned x=0;x<width;x+=91){
      for(unsigned y=top;y<height&&y<top+13;y++){
        auto src=chart.data()+y*width+x;
        const unsigned n=width-x>91?91:width-x;
        encoded.span(y,x,n,src);reference.span(y,x,n,src);
      }
    }
    assert(encoded.complete()&&reference.complete()&&packed.front()==0x1234&&packed.back()==0x1234);
    uint16_t line[320];
    for(unsigned y=0;y<p.h;y++){
      blocks::row(p.pixels,p.w,y,line);
      assert(!memcmp(line,direct.data()+y*p.w,p.w*2));
    }
    if(o==1){
      Render r;r.plan(p,Crop{});
      for(unsigned y=0;y<height;y++){
        r.line(p,y,line);
        assert(!memcmp(line,chart.data()+y*width,width*2));
      }
      Fade fade;fade.plan(p);
      for(unsigned y=0;y<height;y++){
        memset(line,0,sizeof(line));fade.overlay(p,y,line,32);
        assert(!memcmp(line,chart.data()+y*width,width*2));
      }
    }
  }
}
static void decode(const char *path,int expected,bool packed){
  FILE *f=fopen(path,"rb");assert(f);
  std::vector<uint16_t> data(160*120+2,0x1234);
  Picture pic;pic.pixels=&data[1];pic.packed=packed;pic.w=packed?320:160;pic.h=packed?240:120;
  std::vector<uint8_t> model(239632);
  auto weights=fopen("facefinder.bin","rb");assert(weights);
  assert(fread(model.data(),1,model.size(),weights)==model.size());fclose(weights);
  Detector detector{model.data(),model.size()};
  assert(!loadPhoto(f,pic,detector,work,sizeof(work),cancel));
  const size_t bytes=packed&&strstr(path,".jpg")?24704:sizeof(work);
  const auto success=loadPhoto(f,pic,detector,work,bytes);
  fclose(f);
  assert(data.front()==0x1234&&data.back()==0x1234);
  if(!expected){assert(!success);return;}
  assert(success&&!pic.face&&pic.storedW*pic.storedH<=pic.w*pic.h);
  if(packed){
    const bool direct=strstr(path,"progressive")||strstr(path,"small-")||strstr(path,"adam7");
    assert(pic.direct==direct&&pic.blocked()!=direct);
    if(direct)assert(pic.storedW*pic.storedH*2<=pic.bytes());
    if(strstr(path,"small-"))assert(pic.storedW==147&&pic.storedH==110);
    if(strstr(path,"progressive"))assert(pic.storedW==46&&pic.storedH==35);
  }
  assert(pic.area.x>=0&&pic.area.y>=0&&pic.area.x+pic.area.w<=1.0001f&&pic.area.y+pic.area.h<=1.0001f);
  Render renderer;uint16_t line[320];
  for(float t:{0.f,.5f,1.f}){
    renderer.plan(pic,pic.motion.at(t));
    for(unsigned y=0;y<240;y++){
      renderer.line(pic,y,line);
      for(unsigned x:{0u,319u}){
        if(y>0&&y<239)continue;
        const auto v=line[x];
        if(expected==1){
          if(!y&&!x)assert((v&0xf800)>=0xf000&&(v&31)<3);
          if(y&&!x)assert((v&31)>28&&(v&0xf800)==0);
          if(!y&&x)assert((v&0x7e0)>=0x760&&(v&31)<3);
          if(y&&x)assert((v&0xffde)==0xffde);
        }else if(expected==2){
          if(!y&&!x)assert((v&31)>28);
          if(!y&&x)assert((v&0xf800)>=0xf000);
        }
      }
    }
  }
}
int main(int argc,char **argv){
  if(argc==1){checkCatalog();timing();blending();geometry();detail();return 0;}
  assert(argc==3);
  decode(argv[1],atoi(argv[2]),false);
  decode(argv[1],atoi(argv[2]),true);
}
