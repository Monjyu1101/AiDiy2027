// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
// Arduino ESP32 + NimBLE-Arduino 2.3.7 + TFT_eSPI (ideaspark付属設定を使用)。
#include <Arduino.h>
#include <NimBLEDevice.h>
#include <TFT_eSPI.h>
#include <esp_system.h>
#include "receiver.h"
#if !defined(ST7789_DRIVER) && !defined(ST7789_2_DRIVER)
#error Configure TFT_eSPI using the ideaspark 2.8-inch maker sample before compiling.
#endif

static constexpr char SERVICE[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d601";
static constexpr char WRITE[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d602";
static constexpr char STATUS[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d603";
static TFT_eSPI tft;
static aidiy::Receiver receiver;
static SemaphoreHandle_t mutex;
static uint16_t active=BLE_HS_CONN_HANDLE_NONE;
static bool displayPin=false,clearPin=false,pinVisible=false;
static uint32_t pinCode=0;
static bool locked(){return xSemaphoreTake(mutex,portMAX_DELAY)==pdTRUE;}
static void unlock(){xSemaphoreGive(mutex);}
static bool authorized(const NimBLEConnInfo &info){return info.getConnHandle()==active&&info.isEncrypted()&&info.isAuthenticated();}
static void idleScreen(){
  tft.fillScreen(TFT_BLACK);tft.setTextColor(TFT_WHITE,TFT_BLACK);
  tft.drawCentreString("AiDiy ESP32 Dev",120,120,4);
  tft.drawCentreString("Bluetooth display",120,160,2);
}
class ServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *server,NimBLEConnInfo &info) override {
    if(!locked())return;
    const bool accept=active==BLE_HS_CONN_HANDLE_NONE;
    if(accept)active=info.getConnHandle();
    unlock();
    if(!accept)server->disconnect(info.getConnHandle());
  }
  void onDisconnect(NimBLEServer*,NimBLEConnInfo &info,int) override {
    if(!locked())return;
    if(info.getConnHandle()==active){active=BLE_HS_CONN_HANDLE_NONE;receiver.reset();displayPin=false;clearPin=true;}
    const bool idle=active==BLE_HS_CONN_HANDLE_NONE;unlock();
    // 未承認の2台目が切断された場合は広告を再開しない。
    if(idle)NimBLEDevice::startAdvertising();
  }
  uint32_t onPassKeyDisplay() override {
    if(!locked())return 0;
    pinCode=100000+esp_random()%900000;
    displayPin=true;clearPin=false;
    const auto pin=pinCode;unlock();return pin;
  }
  void onAuthenticationComplete(NimBLEConnInfo &info) override {
    if(!locked())return;
    const bool allowed=authorized(info);
    if(info.getConnHandle()==active){displayPin=false;clearPin=true;}
    unlock();
    if(!allowed)NimBLEDevice::getServer()->disconnect(info.getConnHandle());
  }
};
class Characteristics : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    const auto value=chr->getValue();
    if(!locked())return;
    if(authorized(info))receiver.accept(value.data(),value.size(),millis());
    unlock();
  }
  void onRead(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    if(!locked())return;
    if(authorized(info)){uint8_t value[4];receiver.expire(millis());receiver.status(value);chr->setValue(value,sizeof(value));}
    unlock();
  }
};
static ServerCallbacks serverCallbacks;
static Characteristics callbacks;
static uint16_t rgb332(uint8_t p){
  return (((p>>5)*31/7)<<11)|((((p>>2)&7)*63/7)<<5)|((p&3)*31/3);
}
static void paint(){
  static uint16_t line[240];
  tft.startWrite();
  for(unsigned y=0;y<320;y++){
    for(unsigned x=0;x<240;x++){
      if(receiver.mode==1)line[x]=rgb332(receiver.pixels[(y/2)*120+x/2]);
      else{const auto i=y*240+x;line[x]=(receiver.pixels[i/8]&(128>>(i%8)))?TFT_WHITE:TFT_BLACK;}
    }
    tft.pushImage(0,y,240,1,line);
  }
  tft.endWrite();
}
void setup(){
  Serial.begin(115200);
  mutex=xSemaphoreCreateMutex();
  if(!mutex){Serial.println("ESP32 Dev: BLE mutex unavailable");return;}
  tft.init();tft.setRotation(0);tft.setSwapBytes(true);
  if(tft.width()!=240||tft.height()!=320){Serial.println("ESP32 Dev: configure vendor TFT_eSPI pins and 240x320 portrait");return;}
  idleScreen();
  NimBLEDevice::init("AiDiy ESP32 Dev");
  NimBLEDevice::setMTU(185);
  NimBLEDevice::setSecurityAuth(true,true,true);
  NimBLEDevice::setSecurityIOCap(BLE_HS_IO_DISPLAY_ONLY);
  auto server=NimBLEDevice::createServer();
  server->setCallbacks(&serverCallbacks,false);
  server->advertiseOnDisconnect(false);
  auto service=server->createService(SERVICE);
  auto input=service->createCharacteristic(WRITE,NIMBLE_PROPERTY::WRITE|NIMBLE_PROPERTY::WRITE_ENC|NIMBLE_PROPERTY::WRITE_AUTHEN,128);
  auto state=service->createCharacteristic(STATUS,NIMBLE_PROPERTY::READ|NIMBLE_PROPERTY::READ_ENC|NIMBLE_PROPERTY::READ_AUTHEN,4);
  input->setCallbacks(&callbacks);state->setCallbacks(&callbacks);service->start();
  auto ads=NimBLEDevice::getAdvertising();
  ads->addServiceUUID(SERVICE);
  NimBLEAdvertisementData scanResponse;scanResponse.setName("AiDiy ESP32 Dev");
  ads->enableScanResponse(true);ads->setScanResponseData(scanResponse);ads->start();
}
void loop(){
  if(mutex&&locked()){
    receiver.expire(millis());
    if(displayPin){
      displayPin=false;pinVisible=true;
      char number[7];snprintf(number,sizeof(number),"%06lu",static_cast<unsigned long>(pinCode));
      tft.fillScreen(TFT_BLACK);tft.setTextColor(TFT_WHITE,TFT_BLACK);
      tft.drawCentreString("Bluetooth pairing",120,110,2);tft.drawCentreString(number,120,154,4);
    }
    if(clearPin){clearPin=false;if(pinVisible){pinVisible=false;idleScreen();}}
    if(receiver.state==aidiy::Ready){paint();receiver.state=aidiy::Shown;}
    unlock();
  }
  delay(10);
}
