// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include "photo_view.h"
#include <dirent.h>
#include <errno.h>
#include <new>
#include <sys/stat.h>

namespace album {
inline bool equalName(const char *s,const char *name){
  while(*s&&*name){
    const char c=*s++;
    if((c>='A'&&c<='Z'?c+32:c)!=*name++)return false;
  }
  return !*s&&!*name;
}
inline bool supported(const char *s){
  const auto ext=strrchr(s,'.');
  return ext&&(equalName(ext,".jpg")||equalName(ext,".jpeg")||equalName(ext,".jfif")||
              equalName(ext,".jpe")||equalName(ext,".png")||equalName(ext,".bmp"));
}
inline bool ignore(const char *name){
  return !strcmp(name,".")||!strcmp(name,"..")||!strncmp(name,"._",2)||
         equalName(name,"system volume information")||equalName(name,"$recycle.bin")||
         equalName(name,".trashes")||equalName(name,".spotlight-v100");
}

// 走査時の一時領域は展開器と共用。長いパスや大量の写真で再帰・メモリ使用量を増やさない。
struct Walk {
  char path[1024];
  DIR *dirs[32];
  size_t offsets[32];
  unsigned depth=0;
  ~Walk(){while(depth)closedir(dirs[--depth]);}
  bool open(const char *root,const char *sub=""){
    const size_t n=strlen(root);
    if(!n||n>=sizeof(path))return false;
    memcpy(path,root,n+1);
    if(!*sub)return descend(n);
    if(n+1+strlen(sub)>=sizeof(path))return false;
    path[n]='/';memcpy(path+n+1,sub,strlen(sub)+1);
    return descend(n+1+strlen(sub));
  }
  bool descend(size_t n){
    if(depth>=sizeof(dirs)/sizeof(dirs[0]))return false;
    DIR *d=opendir(path);
    if(!d)return false;
    dirs[depth]=d;offsets[depth++]=n;
    return true;
  }
  bool folder(const dirent *entry) const {
#if defined(DT_DIR) && defined(DT_UNKNOWN)
    if(entry->d_type!=DT_UNKNOWN)return entry->d_type==DT_DIR;
#else
    (void)entry;
#endif
    struct stat info;
    return !stat(path,&info)&&S_ISDIR(info.st_mode);
  }
};
struct Catalog {
  unsigned count=0,cached=0,skipped=0;
  bool hasPng=false;
  // ルート直下に images があれば、その中に写真がない場合も対象範囲を広げない。
  char sub[7]={};
  bool imagesOnly() const {return sub[0]!=0;}
  bool chooseRoot(Walk &it,const char *root,Pump pump){
    sub[0]=0;
    if(!it.open(root))return false;
    const size_t n=strlen(root);
    if(n+sizeof("/images")>sizeof(it.path))return false;
    for(;;){
      if(!pump())return false;
      errno=0;
      auto entry=readdir(it.dirs[0]);
      if(!entry)return errno==0;
      if(!equalName(entry->d_name,"images"))continue;
      it.path[n]='/';memcpy(it.path+n+1,entry->d_name,sizeof(sub));
      if(it.folder(entry)){
        memcpy(sub,entry->d_name,sizeof(sub));
        return true;
      }
    }
  }
  char *names=nullptr;
  size_t capacity=0,used=0;

  // パスはRAMに収まる分だけ。収まらない番号も全件から選び、必要時に再走査する。
  bool walk(Walk &it,const char *root,Pump pump,unsigned wanted=~0u){
    if(!it.open(root,sub))return false;
    unsigned index=0;
    while(it.depth){
      if(!pump())return false;
      errno=0;
      auto entry=readdir(it.dirs[it.depth-1]);
      if(!entry){
        if(errno)return false;
        closedir(it.dirs[--it.depth]);continue;
      }
      if(ignore(entry->d_name))continue;
      const auto base=it.offsets[it.depth-1],len=strlen(entry->d_name);
      const auto n=base+1+len;
      if(n>=sizeof(it.path)){if(wanted==~0u)skipped++;continue;}
      it.path[base]='/';memcpy(it.path+base+1,entry->d_name,len+1);
      if(it.folder(entry)){
        if(!it.descend(n)&&wanted==~0u)skipped++;
        continue;
      }
      if(!supported(entry->d_name))continue;
      if(wanted==index)return true;
      if(wanted==~0u&&equalName(strrchr(entry->d_name,'.'),".png"))hasPng=true;
      if(wanted==~0u&&index==cached&&n+1<=capacity-used){
        memcpy(names+used,it.path,n+1);used+=n+1;cached++;
      }
      ++index;
    }
    if(wanted!=~0u)return false;
    count=index;
    return true;
  }
  bool scan(void *work,const char *root,char *cache,size_t bytes,Pump pump=always){
    count=cached=skipped=0;hasPng=false;names=cache;capacity=cache?bytes:0;used=0;
    auto it=new(work) Walk;
    const bool selected=chooseRoot(*it,root,pump);
    it->~Walk();
    if(!selected)return false;
    it=new(work) Walk;
    const bool ok=walk(*it,root,pump);
    it->~Walk();
    return ok;
  }
  const char *path(void *work,const char *root,unsigned index,Pump pump=always){
    if(index>=count)return nullptr;
    if(index<cached){
      const char *p=names;for(unsigned i=0;i<index;i++)p+=strlen(p)+1;
      return p;
    }
    auto it=new(work) Walk;
    const bool found=walk(*it,root,pump,index);
    it->~Walk();
    // pathはWalkの先頭。次に作業領域を使う前にfopenする。
    return found?static_cast<const char*>(work):nullptr;
  }
};

// 1周内は重複させない。小さいアルバムはシャッフル、大量の場合は互いに素な歩幅で巡回。
struct Order {
  using Random=uint32_t(*)();
  unsigned count=0,left=0,pos=0,step=1,last=~0u;
  uint8_t sequence[256];
  static unsigned gcd(unsigned a,unsigned b){
    while(b){const auto r=a%b;a=b;b=r;}
    return a;
  }
  unsigned next(unsigned total,Random random){
    if(!total)return ~0u;
    if(total!=count||!left){
      left=count=total;
      if(count<=sizeof(sequence)){
        for(unsigned i=0;i<count;i++)sequence[i]=uint8_t(i);
        for(unsigned i=count-1;i>0;i--){
          const unsigned j=random()%(i+1);
          const auto v=sequence[i];sequence[i]=sequence[j];sequence[j]=v;
        }
        if(count>1&&sequence[count-1]==last){
          sequence[count-1]=sequence[0];sequence[0]=uint8_t(last);
        }
      }else{
        pos=random()%count;
        if(pos==last)pos=(pos+1)%count;
        step=1+random()%(count-1);
        while(gcd(step,count)!=1)if(++step==count)step=1;
      }
    }
    --left;
    if(count<=sizeof(sequence))return last=sequence[left];
    last=pos;
    pos=pos>=count-step?pos-(count-step):pos+step;
    return last;
  }
};
} // namespace album
