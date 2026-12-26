// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
#pragma once
#include <initializer_list>
#include <SPI.h>
#include <SD.h>
#include <TFT_eSPI.h>

namespace album {
// この機種のTFT_eSPIは独自のVSPIインスタンスを持つ。SDも同じインスタンスを使い、
// ほかのデバイスを動かす前にカードをSPIモードにする。ファイルシステムは変更しない。
struct Card {
  static constexpr uint8_t CS=13;
  bool mounted=false;
  uint8_t response=0xff;

  uint8_t enterSPI(){
    auto &bus=TFT_eSPI::getSPIinstance();
    digitalWrite(TFT_CS,HIGH);
    digitalWrite(TOUCH_CS,HIGH);
    digitalWrite(CS,HIGH);
    bus.beginTransaction(SPISettings(400000,MSBFIRST,SPI_MODE0));
    // MOSIとCSをHIGHにして初期クロックを送り、CMD0のR1応答を調べる。
    for(int i=0;i<20;i++)bus.transfer(0xff);
    uint8_t r=0xff;
    for(int n=0;n<3&&r!=1;n++){
      digitalWrite(CS,LOW);
      bus.transfer(0xff);
      bus.transfer(0x40);
      for(int i=0;i<4;i++)bus.transfer(0);
      bus.transfer(0x95);
      for(int i=0;i<16;i++){r=bus.transfer(0xff);if(!(r&0x80))break;}
      digitalWrite(CS,HIGH);
      bus.transfer(0xff);
      delay(2);
    }
    bus.endTransaction();
    return response=r;
  }
  bool mount(bool boot=false){
    if(mounted)return true;
    auto &bus=TFT_eSPI::getSPIinstance();
    if(!bus.begin(TFT_SCLK,TFT_MISO,TFT_MOSI,-1)){
      Serial.println("PHOTO SPI unavailable");return false;
    }
    // 未挿入のまま待つ場合、応答がないたびに低速のマウント処理で操作を止めない。
    const uint8_t r=enterSPI();
    Serial.printf("PHOTO SD %s CMD0=%02x\n",boot?"boot":"retry",unsigned(r));
    if(!boot&&r!=1)return false;
    // 初期通信は400kHzのまま。データ転送は高速から試し、不調なら段階的に下げる。
    // 同時に開く画像は1つなので、FATのファイル用バッファは2つに抑える。
    for(uint32_t hz:{20000000u,4000000u,1000000u}){
      if(SD.begin(CS,bus,hz,"/sd",2,false)){
        mounted=true;response=1;
        Serial.printf("PHOTO SD mounted hz=%u sizeMiB=%u\n",unsigned(hz),unsigned(SD.cardSize()>>20));
        return true;
      }
      if(r!=1)break;
      delay(10);
    }
    Serial.println(r==1?"PHOTO SD mount error":"PHOTO SD not responding");
    return false;
  }
  void boot(){
    pinMode(TFT_CS,OUTPUT);digitalWrite(TFT_CS,HIGH);
    pinMode(TOUCH_CS,OUTPUT);digitalWrite(TOUCH_CS,HIGH);
    pinMode(CS,OUTPUT);digitalWrite(CS,HIGH);
    mount(true);
  }
  void close(){
    if(mounted){SD.end();mounted=false;}
    digitalWrite(CS,HIGH);
  }
};
} // namespace album
