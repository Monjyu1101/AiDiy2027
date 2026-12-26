// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#include <cassert>
#include <fstream>
#include <vector>
#include "../aidiy_esp32dsp/firmware/esp32dsp/receiver.h"

int main(int argc,char **argv){
  assert(argc==2);
  std::ifstream src(argv[1],std::ios::binary);
  assert(src);
  std::vector<uint8_t> rgba(320*240*4);
  unsigned count=0;
  for(int mode;(mode=src.get())!=EOF;){
    assert(mode==3||mode==4);
    const unsigned width=mode==3?240:320,height=mode==3?320:240;
    assert(src.read(reinterpret_cast<char*>(rgba.data()),rgba.size()));
    aidiy::Receiver r;
    memset(r.pixels,0xa5,sizeof(r.pixels));
    uint8_t buffer[128],start[8];
    unsigned now=0;
    while(r.state!=aidiy::Ready){
      const int n=src.get();
      assert(n>0&&n<=128&&src.read(reinterpret_cast<char*>(buffer),n));
      if(!now){assert(n==8&&buffer[0]==1);memcpy(start,buffer,8);}
      r.accept(buffer,n,++now);
      assert(r.mode==mode+4&&(r.state==aidiy::Receiving||r.state==aidiy::Ready));
      const unsigned end=r.drawableRows();
      assert(!r.restorePending&&end%2==0&&end<=height&&end>=r.drawn&&end<=r.drawn+2);
      if(r.state==aidiy::Receiving)assert(end<height);
      if(end==2&&!r.drawn){
        // 受信中止、切断、タイムアウト、別フレーム、順序違いは仮表示を破棄。
        for(int reason=0;reason<5;reason++){
          auto tmp=r;
          tmp.drawn=end;
          const uint8_t abort[]={4},wrong[]={2,0,0,42};
          if(reason==0)tmp.accept(abort,1,now);
          if(reason==1)tmp.reset();
          if(reason==2){tmp.expire(now+14999);assert(tmp.drawn==end);tmp.expire(now+15000);}
          if(reason==3)tmp.accept(start,8,now);
          if(reason==4)tmp.accept(wrong,sizeof(wrong),now);
          assert(!tmp.drawn&&tmp.restorePending&&!tmp.drawableRows());
        }
      }
      if(r.state==aidiy::Receiving&&r.received==r.size){
        assert(end==height-2);
        auto bad=r;
        bad.drawn=end;
        bad.pixels[32]^=1;
        const uint8_t commit=3;
        bad.accept(&commit,1,now);
        assert(bad.state==aidiy::Invalid&&bad.restorePending&&!bad.drawableRows());
      }
      // 受信がそろった時点で各行を一度だけ読み、未着の領域に依存していないか調べる。
      for(unsigned y=r.drawn;y<end;y++)for(unsigned x=0;x<width;x++){
        const auto p=&rgba[(y*width+x)*4];
        const uint16_t expected=((p[0]>>3)<<11)|((p[1]>>2)<<5)|(p[2]>>3);
        assert(p[3]==255&&aidiy::pixel(r.pixels,r.mode,x,y)==expected);
      }
      r.drawn=end;
    }
    assert(r.drawn==height&&r.received==28802);
    ++count;
  }
  assert(count==4);
}
