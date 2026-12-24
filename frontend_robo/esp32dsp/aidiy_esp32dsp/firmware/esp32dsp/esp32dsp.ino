// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
// Arduino ESP32 + NimBLE-Arduino 2.3.7 + TFT_eSPI (ideasparkの配線表に合わせて設定)。
#include <Arduino.h>
// Arduino-ESP32 3.3.13 では setup より前に未使用のBLEメモリが解放される。
// NimBLE-Arduino 2.3.7 はこの宣言を含まないため、スケッチで利用を宣言する。
#if __has_include(<esp32-hal-alloc-ble-mem.h>)
#include <esp32-hal-alloc-ble-mem.h>
#endif
#include <NimBLEDevice.h>
#include <TFT_eSPI.h>
#include <Preferences.h>
#include "receiver.h"
#include "text.h"
#include "ui_device.h"
extern "C" const uint8_t aidiy_display_font[],aidiy_display_font_end[];
#if !defined(ST7789_DRIVER) && !defined(ST7789_2_DRIVER)
#error Compile with the ideaspark 2.8-inch build_opt.h in the sketch folder.
#endif

static constexpr char DEVICE_NAME[]="AiDiy ESP32 Display";
static constexpr char SERVICE_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d601";
static constexpr char WRITE_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d602";
static constexpr char STATUS_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d603";
static TFT_eSPI tft;
static aidiy::Receiver receiver;
static displayui::Device panel;
// 受信途中の切断・破損フレームがあっても、戻り先は最後に描画できたメッセージ。
static uint8_t shown[sizeof(receiver.pixels)],shownMode=0;
static bool localScreen=false;
static SemaphoreHandle_t mutex;
static uint16_t active=BLE_HS_CONN_HANDLE_NONE;
static bool locked(){return xSemaphoreTake(mutex,portMAX_DELAY)==pdTRUE;}
static void unlock(){xSemaphoreGive(mutex);}
static bool authorized(const NimBLEConnInfo &info){return info.getConnHandle()==active&&info.isEncrypted();}
static void idleScreen(const char* status="Bluetooth ready"){
  tft.setRotation(0);tft.fillScreen(TFT_BLACK);tft.setTextColor(TFT_WHITE,TFT_BLACK);
  tft.drawCentreString(DEVICE_NAME,120,120,4);
  tft.drawCentreString(status,120,160,2);
  tft.setTextColor(TFT_LIGHTGREY,TFT_BLACK);
  if(panel.enabled)tft.drawCentreString("Triple tap for menu",120,194,2);
  tft.drawCentreString("ideaspark docs & code",120,242,2);
  tft.setTextColor(TFT_CYAN,TFT_BLACK);
  tft.drawCentreString("www.github.com/GJKJ/ESP3228LCD",120,264,2);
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
    if(info.getConnHandle()==active){active=BLE_HS_CONN_HANDLE_NONE;receiver.reset();}
    const bool idle=active==BLE_HS_CONN_HANDLE_NONE;unlock();
    // 未承認の2台目が切断された場合は広告を再開しない。
    if(idle)NimBLEDevice::startAdvertising();
  }
  void onAuthenticationComplete(NimBLEConnInfo &info) override {
    if(!locked())return;
    const bool allowed=authorized(info);
    unlock();
    if(!allowed)NimBLEDevice::getServer()->disconnect(info.getConnHandle());
  }
};
class Characteristics : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    const auto value=chr->getValue();
    if(!locked())return;
    if(authorized(info)&&!localScreen)receiver.accept(value.data(),value.size(),millis());
    unlock();
  }
  void onRead(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    if(!locked())return;
    if(authorized(info)){
      uint8_t value[4]={aidiy::VERSION,aidiy::Local,0,0};
      if(!localScreen){receiver.expire(millis());receiver.status(value);}
      chr->setValue(value,sizeof(value));
    }
    unlock();
  }
};
static ServerCallbacks serverCallbacks;
static Characteristics callbacks;
static void paint(){
  static uint16_t line[320];
  const bool sideways=aidiy::landscape(shownMode);
  const unsigned width=sideways?320:240,height=sideways?240:320;
  tft.setRotation(sideways?1:0);
  tft.startWrite();
  for(unsigned y=0;y<height;y++){
    for(unsigned x=0;x<width;x++)line[x]=aidiy::pixel(shown,shownMode,x,y);
    tft.pushImage(0,y,width,1,line);
  }
  tft.endWrite();
}
void setup(){
  Serial.begin(115200);
  // ideaspark 2.8 Touch の共用SPI。液晶の初期化前にSDとタッチの選択を解除する。
  constexpr uint8_t sdCS=13,touchCS=TOUCH_CS;
  pinMode(sdCS,OUTPUT);digitalWrite(sdCS,HIGH);
  pinMode(touchCS,OUTPUT);digitalWrite(touchCS,HIGH);
  pinMode(TFT_BL,OUTPUT);digitalWrite(TFT_BL,TFT_BACKLIGHT_ON);
  mutex=xSemaphoreCreateMutex();
  if(!mutex){Serial.println("esp32dsp: BLE mutex unavailable");return;}
  tft.init();tft.setRotation(0);tft.setSwapBytes(true);
  if(tft.width()!=240||tft.height()!=320){Serial.println("esp32dsp: configure vendor TFT_eSPI pins and 240x320 portrait");return;}
  panel.begin(tft,aidiy_display_font,aidiy_display_font_end-aidiy_display_font);
  idleScreen("Starting Bluetooth...");
  if(!NimBLEDevice::init(DEVICE_NAME)){
    idleScreen("Bluetooth init failed");
    Serial.println("esp32dsp: BLE init failed");return;
  }
  if(!NimBLEDevice::setMTU(185)){
    idleScreen("Bluetooth MTU failed");
    Serial.println("esp32dsp: BLE MTU failed");return;
  }
  // Just Works。ボンディングとSecure Connectionsを有効にし、通信の暗号化を必須にする。
  NimBLEDevice::setSecurityAuth(true,false,true);
  NimBLEDevice::setSecurityIOCap(BLE_HS_IO_NO_INPUT_OUTPUT);
  auto server=NimBLEDevice::createServer();
  server->setCallbacks(&serverCallbacks,false);
  server->advertiseOnDisconnect(false);
  auto service=server->createService(SERVICE_UUID);
  auto input=service->createCharacteristic(WRITE_UUID,NIMBLE_PROPERTY::WRITE|NIMBLE_PROPERTY::WRITE_ENC,128);
  auto state=service->createCharacteristic(STATUS_UUID,NIMBLE_PROPERTY::READ|NIMBLE_PROPERTY::READ_ENC,4);
  input->setCallbacks(&callbacks);state->setCallbacks(&callbacks);service->start();
  auto ads=NimBLEDevice::getAdvertising();
  NimBLEAdvertisementData scanResponse;
  ads->enableScanResponse(true);
  if(ads->addServiceUUID(SERVICE_UUID)&&scanResponse.setName(DEVICE_NAME)&&
      ads->setScanResponseData(scanResponse)&&ads->start()){
    idleScreen();
    Serial.print(DEVICE_NAME);Serial.println(" READY");
  }else{
    idleScreen("Bluetooth start failed");
    Serial.println("esp32dsp: BLE advertising failed");
  }
}
void loop(){
  panel.poll(tft,millis());
  if(panel.ui.local()!=localScreen&&mutex&&locked()){
    localScreen=panel.ui.local();
    receiver.reset();
    if(localScreen)tft.setRotation(1);
    else if(shownMode)paint();
    else idleScreen();
    unlock();
  }
  if(localScreen){panel.render(tft,millis());return;}
  if(mutex&&locked()){
    receiver.expire(millis());
    if(receiver.state==aidiy::Ready){
      if(aidiy::withText(receiver.mode)&&
          !aidiy::expandText(receiver,aidiy_display_font,aidiy_display_font_end-aidiy_display_font)){
        receiver.state=aidiy::Invalid;
      }else{
        shownMode=receiver.mode;
        memcpy(shown,receiver.pixels,aidiy::withImage(shownMode)?sizeof(shown):4+aidiy::MASK_BYTES);
        paint();receiver.state=aidiy::Shown;
      }
    }
    unlock();
  }
  delay(4);
}
