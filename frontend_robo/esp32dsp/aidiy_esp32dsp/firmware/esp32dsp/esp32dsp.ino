// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE.
// Arduino ESP32 + NimBLE-Arduino 2.3.7 + TFT_eSPI (ideasparkの配線表に合わせて設定)。
#include <Arduino.h>
// Arduino-ESP32 3.3.13 では setup より前に未使用のBLEメモリが解放される。
// NimBLE-Arduino 2.3.7 はこの宣言を含まないため、スケッチで利用を宣言する。
#if __has_include(<esp32-hal-alloc-ble-mem.h>)
#include <esp32-hal-alloc-ble-mem.h>
#endif
#include <NimBLEDevice.h>
#include <nimble/nimble/host/services/gap/include/services/gap/ble_svc_gap.h>
#include <nimble/nimble/host/services/gatt/include/services/gatt/ble_svc_gatt.h>
#include <TFT_eSPI.h>
#include <Preferences.h>
#include <esp_ota_ops.h>
#include <SD.h>
#include "photo_decode.h"
#include "receiver.h"
#include "device_logs.h"
#include "text.h"
#include "ui_device.h"
#include "boot.h"
extern "C" const uint8_t aidiy_display_font[],aidiy_display_font_end[];
extern "C" const uint16_t aidiy_boot_logo[64*64];
extern "C" const uint8_t aidiy_ui_font[],aidiy_ui_font_end[];
extern "C" const uint8_t aidiy_faces[],aidiy_faces_end[];
#if !defined(ST7789_DRIVER) && !defined(ST7789_2_DRIVER)
#error Compile with the ideaspark 2.8-inch build_opt.h in the sketch folder.
#endif

static constexpr char DEVICE_NAME[]="AiDiy ESP32 Display";
static constexpr uint16_t DISPLAY_APPEARANCE=0x0140; // Bluetooth SIG Generic Display
static constexpr char SERVICE_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d601";
static constexpr char WRITE_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d602";
static constexpr char STATUS_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d603";
static constexpr char LOG_UUID[]="84f434a0-7a7d-4bcf-b5b4-fd0d1d55d604";
using DeviceLogs=aidiy::DeviceLogs;
static DeviceLogs events;
static TFT_eSPI tft;
static aidiy::Receiver receiver;
static displayui::Device panel;
// 受信途中の切断・破損フレームがあっても、戻り先は最後に描画できたメッセージ。
alignas(8) static uint8_t shown[sizeof(receiver.pixels)];
static uint8_t shownMode=0;
static bool localScreen=false;
static SemaphoreHandle_t mutex;
static_assert(aidiy::DisplayLink::none==BLE_HS_CONN_HANDLE_NONE,"Invalid NimBLE handle");
static aidiy::DisplayLink displayLink;
static bool bleReady=false;
static bool locked(){return xSemaphoreTake(mutex,portMAX_DELAY)==pdTRUE;}
static void unlock(){xSemaphoreGive(mutex);}
static bool authorized(const NimBLEConnInfo &info){return displayLink.authorized(info.getConnHandle(),info.isEncrypted());}
// PCの登録情報やアドレス、表示内容は記録せず、接続のどこまで進んだかだけを出す。
static int gapStatus(ble_gap_event *event,void*){
  if(event->type==BLE_GAP_EVENT_ENC_CHANGE)Serial.printf("BLE AUTH status=%d\n",event->enc_change.status);
  // NimBLEServer 2.3.7 は BLE_ERR_UNSUPP_REM_FEATURE を接続成功として扱う。
  if(event->type==BLE_GAP_EVENT_CONNECT&&event->connect.status&&event->connect.status!=BLE_ERR_UNSUPP_REM_FEATURE)
    Serial.printf("BLE CONNECT failed=%d\n",event->connect.status);
  if(event->type==BLE_GAP_EVENT_ADV_COMPLETE)Serial.printf("BLE ADVERTISING end=%d\n",event->adv_complete.reason);
  return 0;
}
static void checkAdvertising(uint32_t now){
  static uint32_t checked=0;
  if(!bleReady||uint32_t(now-checked)<2000)return;
  checked=now;
  auto ads=NimBLEDevice::getAdvertising();
  if(ads->isAdvertising()||!locked())return;
  const bool idle=displayLink.idle();
  unlock();
  // 接続の失敗時や切断直後に広告再開が失敗しても、次の検査で再試行する。
  if(idle&&!NimBLEDevice::getServer()->getConnectedCount())
    Serial.printf("BLE ADVERTISING retry=%d\n",ads->start());
}
static void idleScreen(const char* status="Bluetooth ready",const char16_t* photos=nullptr,bool problem=false){
  // SDの状態が変わったときは、ロゴ下の3帯だけを更新する。
  if(!photos)panel.orient(tft,true);
  if(!panel.enabled){
    if(photos)return;
    // 字形表の初期化に失敗しても、接続状態と機器名は読めるようにする。
    tft.fillScreen(TFT_BLACK);tft.setTextColor(TFT_WHITE,TFT_BLACK);
    tft.drawCentreString(DEVICE_NAME,160,88,4);
    tft.drawCentreString(status,160,132,2);
    return;
  }
  using displayui::View;
  tft.startWrite();
  for(int y=photos?152:0;y<(photos?176:View::H);y+=View::Rows){
    displayui::drawBoot(panel.view,y,aidiy_boot_logo,DEVICE_NAME,status,photos,problem);
    tft.pushImage(0,y,View::W,View::Rows,panel.view.pixels);
  }
  tft.endWrite();
}
class ServerCallbacks : public NimBLEServerCallbacks {
  void onConnect(NimBLEServer *server,NimBLEConnInfo &info) override {
    if(!locked())return;
    const bool accept=displayLink.connect(info.getConnHandle());
    if(accept)events.note(DeviceLogs::Connected,millis());
    unlock();
    Serial.printf("BLE CONNECTED accepted=%d\n",accept);
    if(!accept)server->disconnect(info.getConnHandle());
  }
  void onDisconnect(NimBLEServer*,NimBLEConnInfo &info,int reason) override {
    if(!locked())return;
    if(displayLink.disconnect(info.getConnHandle())){
      receiver.reset();
      events.release();
      events.note(DeviceLogs::Disconnected,millis());
    }
    const bool idle=displayLink.idle();unlock();
    // 未承認の2台目が切断された場合は広告を再開しない。
    const bool advertising=idle&&NimBLEDevice::startAdvertising();
    Serial.printf("BLE DISCONNECTED reason=%d advertising=%d\n",reason,advertising);
  }
  void onAuthenticationComplete(NimBLEConnInfo &info) override {
    if(!locked())return;
    const bool allowed=displayLink.authenticate(info.getConnHandle(),info.isEncrypted());
    events.note(allowed?DeviceLogs::Authenticated:DeviceLogs::AuthFailed,millis());
    unlock();
    Serial.printf("BLE AUTH encrypted=%d bonded=%d\n",info.isEncrypted(),info.isBonded());
    if(!allowed)NimBLEDevice::getServer()->disconnect(info.getConnHandle());
  }
};
// PieCar と同じく暗号化した単一接続で、ページ番号を書いてから JSON を読む。
class LogCallbacks : public NimBLECharacteristicCallbacks {
  static bool available(const NimBLEConnInfo& info){
    return authorized(info)&&receiver.state!=aidiy::Receiving&&receiver.state!=aidiy::Ready;
  }
  void onWrite(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    const auto data=chr->getValue();
    if(!locked())return;
    if(available(info))events.select(data.data(),data.size(),millis());
    else if(authorized(info)) events.release();
    unlock();
  }
  void onRead(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    char page[DeviceLogs::limit+1]={};
    size_t size=0;
    if(locked()){
      if(available(info))size=events.read(page);
      unlock();
    }
    // 前のセッションの値は未認証・不正ページの読取りに使わない。
    chr->setValue(reinterpret_cast<const uint8_t*>(page),size);
  }
};
static LogCallbacks logCallbacks;
// 表示データの版とは別に、GATTのサービス・特性を増減したときだけ更新する。
// 旧版でペアリング済みのPCは表示と状態の2特性を記憶している。広告前に
// Service Changed を予約し、次の接続でログ特性も再検出してもらう。
static void notifyGattChange(){
  static constexpr uint8_t revision=1; // ログ特性を追加
  Preferences prefs;
  const bool opened=prefs.begin("aidiy-display",false);
  if(!opened||prefs.getUChar("gattRevision",0)!=revision){
    if(NimBLEDevice::getNumBonds()>0)ble_svc_gatt_changed(0x0001,0xffff);
    if(opened)prefs.putUChar("gattRevision",revision);
  }
  if(opened)prefs.end();
}
class Characteristics : public NimBLECharacteristicCallbacks {
  void onWrite(NimBLECharacteristic *chr,NimBLEConnInfo &info) override {
    const auto value=chr->getValue();
    if(!locked())return;
    if(authorized(info)&&!localScreen){
      const auto previous=receiver.state;
      receiver.accept(value.data(),value.size(),millis());
      if(previous!=receiver.state){
        if(receiver.state==aidiy::Receiving)events.note(DeviceLogs::Incoming,millis());
        if(receiver.state==aidiy::Invalid)events.note(DeviceLogs::Rejected,millis());
      }
    }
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
static void paintRows(const uint8_t *pixels,uint8_t mode,unsigned first,unsigned end){
  static uint16_t line[320];
  const unsigned width=aidiy::landscape(mode)?320:240;
  tft.startWrite();
  for(unsigned y=first;y<end;y++){
    for(unsigned x=0;x<width;x++)line[x]=aidiy::pixel(pixels,mode,x,y);
    tft.pushImage(0,y,width,1,line);
  }
  tft.endWrite();
}
static void restoreScreen(){
  if(!shownMode){idleScreen();return;}
  const bool sideways=aidiy::landscape(shownMode);
  panel.orient(tft,sideways);
  paintRows(shown,shownMode,0,sideways?240:320);
}
static void receiveScreen(){
  receiver.expire(millis());
  if(receiver.restorePending){
    receiver.restorePending=false;
    restoreScreen();
    events.note(DeviceLogs::Restored,millis());
    Serial.println("LCD image restored");
  }
  const uint16_t rows=receiver.drawableRows();
  if(rows>receiver.drawn){
    const bool sideways=aidiy::landscape(receiver.mode);
    const unsigned height=sideways?240:320;
    if(!receiver.drawn){
      panel.orient(tft,sideways);
      // 同じ向きなら直前の画像の上に描く。待受や異なる向きの内容は残さない。
      if(!shownMode||aidiy::landscape(shownMode)!=sideways)tft.fillScreen(TFT_BLACK);
    }
    paintRows(receiver.pixels,receiver.mode,receiver.drawn,rows);
    if(!receiver.drawn||(receiver.drawn<height/2&&rows>=height/2)||rows==height)
      Serial.printf("LCD image rows=%u/%u\n",unsigned(rows),height);
    receiver.drawn=rows;
  }
  if(receiver.state!=aidiy::Ready)return;
  if(aidiy::withText(receiver.mode)&&
      !aidiy::expandText(receiver,aidiy_display_font,aidiy_display_font_end-aidiy_display_font)){
    receiver.reject();events.note(DeviceLogs::Rejected,millis());return;
  }
  shownMode=receiver.mode;
  memcpy(shown,receiver.pixels,aidiy::withImage(shownMode)?sizeof(shown):4+aidiy::MASK_BYTES);
  if(!aidiy::progressive(shownMode))restoreScreen();
  receiver.drawn=0;
  receiver.state=aidiy::Shown;
  events.note(DeviceLogs::Displayed,millis());
}
// SDの先読み中も待受の案内は押せる。接続中・受信済み画面・写真の表示中は3回タップのみ。
static void pollTouch(uint32_t now,bool showingPhoto){
  bool standby=false;
  if(!localScreen&&!showingPhoto&&!shownMode&&mutex&&locked()){
    standby=displayLink.idle()&&!receiver.drawn&&!receiver.restorePending;
    unlock();
  }
  panel.poll(tft,now,standby);
}
#include "photo_player.h"
void setup(){
  Serial.begin(115200);
  events.note(DeviceLogs::Boot,millis());
  // 同じ配線で液晶とタッチへコマンドを送る前にSDをSPIモードにする。
  album::photos.card.boot();
  pinMode(TFT_BL,OUTPUT);digitalWrite(TFT_BL,TFT_BACKLIGHT_ON);
  mutex=xSemaphoreCreateMutex();
  if(!mutex){Serial.println("esp32dsp: BLE mutex unavailable");return;}
  tft.init();tft.setRotation(0);tft.setSwapBytes(true);
  if(tft.width()!=240||tft.height()!=320){Serial.println("esp32dsp: configure vendor TFT_eSPI pins and 240x320 portrait");return;}
  panel.begin(tft,aidiy_ui_font,aidiy_ui_font_end-aidiy_ui_font);
  idleScreen("Starting Bluetooth...");
  auto &info=panel.ui.info;
  info.name=DEVICE_NAME;
  info.flash=ESP.getFlashChipSize();
  const auto partition=esp_ota_get_running_partition();
  if(partition)info.capacity=partition->size;
  info.used=ESP.getSketchSize();
  info.fonts=(aidiy_display_font_end-aidiy_display_font)+(aidiy_ui_font_end-aidiy_ui_font);
  Serial.printf("Flash=%u App=%u/%u Fonts=%u\n",info.flash,info.used,info.capacity,info.fonts);
  Serial.printf("Photo model=%u\n",unsigned(aidiy_faces_end-aidiy_faces));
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
  NimBLEDevice::setCustomGapHandler(gapStatus);
  auto server=NimBLEDevice::createServer();
  server->setCallbacks(&serverCallbacks,false);
  server->advertiseOnDisconnect(false);
  auto service=server->createService(SERVICE_UUID);
  auto input=service->createCharacteristic(WRITE_UUID,NIMBLE_PROPERTY::WRITE|NIMBLE_PROPERTY::WRITE_ENC,128);
  auto state=service->createCharacteristic(STATUS_UUID,NIMBLE_PROPERTY::READ|NIMBLE_PROPERTY::READ_ENC,4);
  auto logs=service->createCharacteristic(LOG_UUID,NIMBLE_PROPERTY::READ|NIMBLE_PROPERTY::READ_ENC|
      NIMBLE_PROPERTY::WRITE|NIMBLE_PROPERTY::WRITE_ENC,DeviceLogs::limit);
  logs->setCallbacks(&logCallbacks);
  input->setCallbacks(&callbacks);state->setCallbacks(&callbacks);
  if(!service->start()){
    idleScreen("Bluetooth service failed");return;
  }
  server->start();
  notifyGattChange();
  auto ads=NimBLEDevice::getAdvertising();
  NimBLEAdvertisementData scanResponse;
  ads->enableScanResponse(true);
  // 接続後に読めるGAPの機器種別と広告をそろえる。広告はフラグ・種別・UUIDで25バイト、名前はスキャン応答に置く。
  if(ble_svc_gap_device_appearance_set(DISPLAY_APPEARANCE)==0&&
      ads->setConnectableMode(BLE_GAP_CONN_MODE_UND)&&
      ads->setDiscoverableMode(BLE_GAP_DISC_MODE_GEN)&&
      ads->setAppearance(DISPLAY_APPEARANCE)&&ads->addServiceUUID(SERVICE_UUID)&&
      scanResponse.setName(DEVICE_NAME)&&
      ads->setScanResponseData(scanResponse)&&ads->start()){
    bleReady=true;
    if(locked()){events.note(DeviceLogs::Advertising,millis());unlock();}
    idleScreen();
    Serial.print(DEVICE_NAME);Serial.println(" READY");
    Serial.printf("PHOTO heap=%u largest=%u PSRAM=%u\n",ESP.getFreeHeap(),ESP.getMaxAllocHeap(),ESP.getPsramSize());
    album::photos.timer.reset(millis());
  }else{
    idleScreen("Bluetooth start failed");
    Serial.println("esp32dsp: BLE advertising failed");
  }
}
void loop(){
  checkAdvertising(millis());
  pollTouch(millis(),album::photos.painting);
  album::photos.tick();
  if(panel.ui.local()!=localScreen&&mutex&&locked()){
    localScreen=panel.ui.local();
    events.note(localScreen?DeviceLogs::LocalOn:DeviceLogs::LocalOff,millis());
    receiver.reset();
    receiver.restorePending=false; // メニューを閉じるときに確定済みの表示を描き直す
    if(localScreen)panel.orient(tft,true);
    else restoreScreen();
    unlock();
  }
  if(localScreen){
    if(panel.ui.page==displayui::Page::Info&&locked()){
      const bool connected=!displayLink.idle();
      if(panel.ui.info.connected!=connected){panel.ui.info.connected=connected;panel.ui.dirty=true;}
      unlock();
    }
    panel.render(tft,millis());return;
  }
  if(mutex&&locked()){
    receiveScreen();
    unlock();
  }
  delay(4);
}
