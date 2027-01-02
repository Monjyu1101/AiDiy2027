// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { ログを作成 } from '../ログ/ログ状態.mjs'
import { 入力編集を作成 } from '../入力編集/入力編集状態.mjs'
import { USB転送を作成 } from '../USB転送/USB転送状態.mjs'

export function 初期状態() {
  return {
    編集: { テキスト: 'Hello World!', 文字サイズ: 28, 書体: '0', 向き: 'landscape', 背景色: '#000000', 文字色: '#ffffff' },
    編集可能: false, 画像名: '画像なし', 背景解除不可: true, 進捗: null, 表示済み: false,
    入力寸法: '横 · 320 × 240', 表示寸法: '未接続', 接続状態: '未接続', 接続ボタン: 'Bluetooth で接続',
    送信不可: true, 接続不可: true, ログ不可: true, ログ: {}, USB: {},
    案内: '本体を選んで接続すると、現在の表示設定を送信します。',
  }
}

export function 表示操作を作成(画面, { protocol, esp32dsp_text, RoboLogs, chooseDevice, 選択中, preview, sentCanvas }, host = globalThis) {
  const { window, document, navigator, ImageData, performance, setTimeout, clearTimeout,
    createRoboBluetoothReconnect, roboBluetoothError, roboTransientBluetooth, roboBluetoothPairingFailure } = host
  const api = window.リモコン
  const recovery=createRoboBluetoothReconnect()
  const record=(stage,value)=>api.BT記録?.(stage,value)
  let connection, writer, status, sending, shownFrame = null, connecting = false
  let deviceLogs,readingLog=false
  const logPanel=ログを作成(画面.ログ, {
    validate: RoboLogs.jsonl,
    canRead:()=>!!writer && !!deviceLogs && !sending && !connecting && !usb.転送中 && !readingLog,
    request:async()=>{
      const session=deviceLogs,link=connection
      readingLog=true;labels()
      const limit='ログの読取りが時間切れになりました。'
      try {return await withDeadline(()=>session.getLogs(),12000,limit,link.abort.signal)}
      catch(error) {
        if(link===connection && error.message===limit)failed(link,limit,'log_timeout',true)
        else if(link===connection)handleGattError(link,'logs',error,'ログの取得中に通信が途切れました。')
        throw error
      } finally {
        if(deviceLogs===session){readingLog=false;labels()}
      }
    },
    cancel:()=>deviceLogs?.cancelLogs(),
    save:rows=>api.ログ保存(rows),
    busy:()=>labels(),
    description:()=>'Bluetooth　起動と直近の履歴',
    unsupported:'本体のログ機能が見つかりません。「再取得」で確認できます。旧版の場合は「接続を切る」を押し、USBの「プログラム転送」で更新してください。'
  })
  const updateHint='本体の更新が必要です。USBでつないで「プログラム転送」を押してください。'

  function report(text) { 画面.案内 = text }

  const usb = 画面.USB
  const USB = USB転送を作成(usb, api, labels, host)
  const 入力 = 入力編集を作成(画面, {
    api, protocol, esp32dsp_text, preview, display, describe, report, host, 状態変更: labels,
  })

  function labels() {
    画面.接続状態 = sending ? '送信中' : readingLog ? 'ログ取得中' : writer ? '接続中' :
      recovery.pending ? '再接続待ち' : connecting ? '接続処理中' : '未接続'
    画面.状態表示 = !!(sending || writer || connecting)
    画面.接続ボタン = writer ? '接続を切る' : connecting ? '中止' : 'Bluetooth で接続'
    画面.接続不可 = usb.転送中 || 入力.準備中 || (!writer && !connecting && !!sending)
    usb.転送不可 = !usb.ポート || usb.転送中 || usb.取得中 || connecting || !!writer || !!sending
    usb.転送説明 = writer ? '先にBluetooth接続を切ってください。' : 'USBでAiDiy版を本体に転送します。'
    画面.送信不可 = !writer || !!sending || !入力.原稿 || 入力.画像読込中 || readingLog
    画面.ログ不可 = !writer || !!sending || connecting || usb.転送中 || readingLog
  }
  async function withDeadline(run,ms,message,signal){
    const until=performance.now()+ms
    const timeout=()=>new DOMException(message,'TimeoutError')
    const aborted=()=>new DOMException('中止しました。','AbortError')
    // タイマーより先に完了が通知されても、次の書き込みや結果の採用前に必ず期限を調べる。
    function check(){
      if(signal.aborted)throw aborted()
      if(performance.now()>=until)throw timeout()
    }
    check()
    let timer,cancel
    const limit=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(timeout()),ms)
      cancel=()=>reject(aborted())
      signal.addEventListener('abort',cancel,{once:true})
    })
    try{
      const result=await Promise.race([run(check),limit])
      check()
      return result
    }finally{
      clearTimeout(timer)
      signal.removeEventListener('abort',cancel)
    }
  }
  function describe(frame){return (frame.width>frame.height?'横':'縦')+' · '+frame.width+' × '+frame.height}
  function display(canvas,frame){
    canvas.width=frame.width;canvas.height=frame.height
    const context=canvas.getContext('2d')
    context.putImageData(new ImageData(protocol.pixels(frame),frame.width,frame.height),0,0)
  }
  function showSent(frame){
    shownFrame=frame
    if(frame)display(sentCanvas(),frame)
    画面.表示済み=!!frame
    画面.表示寸法=frame?describe(frame):writer?'未表示':'未接続'
  }
  // PC側の右枠は書き込み応答を受けた範囲の仮表示。途中で失敗したら確定済みの表示に戻す。
  function transferPreview(frame){
    let data,drawn=0
    return {
      update(n,total,rows){
        画面.進捗=n/total
        if(!rows||rows<=drawn)return
        const canvas=sentCanvas(),ctx=canvas.getContext('2d')
        if(!drawn){
          data=new ImageData(protocol.pixels(frame),frame.width,frame.height)
          if(shownFrame?.width!==frame.width){
            canvas.width=frame.width;canvas.height=frame.height
            ctx.fillStyle='#000';ctx.fillRect(0,0,frame.width,frame.height)
          }
          画面.表示済み=true
        }
        ctx.putImageData(data,0,0,0,drawn,frame.width,rows-drawn)
        drawn=rows
        画面.表示寸法='転送中 · '+Math.floor(100*rows/frame.height)+'%'
      },
      restore(){if(drawn)showSent(shownFrame)}
    }
  }
  function finishPairing(link){
    if(!link?.pairing)return
    link.pairing=false
    api.接続確認終了?.()
  }
  function disconnect(message='Bluetooth 接続を切りました。',waiting=false){
    const old=connection
    connection=null
    if(!waiting)recovery.cancel()
    connecting=waiting
    old?.request?.cancel?.()
    finishPairing(old)
    if(old?.lost)old.selected.removeEventListener('gattserverdisconnected',old.lost)
    old?.abort.abort()
    sending?.abort();sending=null;画面.進捗=null
    logPanel.切断();deviceLogs?.cancelLogs();deviceLogs=null;readingLog=false
    writer=status=null
    showSent(null)
    if(old?.selected?.gatt.connected)old.selected.gatt.disconnect()
    record('end')
    labels();report(message)
  }
  function failed(link,message,reason,retry=false){
    if(link!==connection)return
    record(reason==='gatt_disconnected'?'disconnect':'error',reason)
    // 暗号化した状態特性を照合中の切断は、登録・認証の失敗と区別できない。
    if(retry && !link.verifying){
      const plan=recovery.schedule(link.selected,
        selected=>connectDisplay(selected,link.initialDisplay),cancelConnect)
      if(plan){
        record('retry',String(plan.seconds))
        return disconnect(message+' '+plan.seconds+'秒後に再接続（'+plan.attempt+'/'+plan.limit+'）',true)
      }
      message+=' 自動復旧を終了しました。'
    }
    disconnect(message)
  }
  function handleGattError(link,operation,error,message){
    const reason=roboBluetoothError(error)
    if(roboTransientBluetooth(error))failed(link,message,operation+' '+reason,true)
    else if(['authentication','not_permitted'].includes(reason))
      failed(link,'Bluetooth の登録とアクセス許可を確認してください。',operation+' '+reason)
    else return false
    return true
  }
  function cancelConnect(){
    if(connecting)disconnect('接続処理を中止しました。')
  }
  function stage(link,value){
    link.stage=value
    record('connect',value)
  }
  // Windows では暗号化が必要な状態を読んでも、ペアリング要求が届かないことがある。
  // 手動で選んだ本体だけ OS の登録を先に完了し、復旧時に再登録や再承認は求めない。
  async function registerDisplay(link){
    report('Bluetooth 登録を確認しています。Windows の確認画面が出たら「AiDiy ESP32 Display」を確認してください。')
    record('pairing','checking')
    let result
    try{
      result=await withDeadline(()=>api.本体登録(),85000,'登録が時間切れになりました。',link.abort.signal)
    }catch(error){
      result=error.name==='TimeoutError'?'timeout':'failed'
    }
    if(link!==connection)return false
    finishPairing(link)
    if(result==='paired' || result==='registered'){
      record('pairing',result)
      return true
    }
    const {reason,message}=roboBluetoothPairingFailure(result)
    record('pairing',reason)
    disconnect(message)
    return false
  }
  async function discoverDisplay(link,check){
    const {selected}=link
    const server=await selected.gatt.connect()
    if(link!==connection){
      // 時間切れで古くなった要求の完了が、同じ機器の新しい接続を切らないようにする。
      const next=connection?.selected
      if(next!==selected && (!selected.id || next?.id!==selected.id))server.disconnect()
      return
    }
    check()
    link.lost=()=>failed(link,'Bluetooth 接続が切れました。','gatt_disconnected',true)
    selected.addEventListener('gattserverdisconnected',link.lost,{once:true})
    stage(link,'gatt_connected')
    const service=await server.getPrimaryService(protocol.SERVICE)
    check()
    stage(link,'service_found')
    const w=await service.getCharacteristic(protocol.WRITE)
    check()
    const s=await service.getCharacteristic(protocol.STATUS)
    check()
    if(!server.connected)return link.lost()
    if(typeof w.writeValueWithResponse!=='function'||typeof s.readValue!=='function')
      throw new DOMException('表示の読み書きに対応していません。','NotFoundError')
    stage(link,'characteristics_found')
    link.verifying=true
    stage(link,'display_check')
    const version=await s.readValue()
    check()
    if(!server.connected)return link.lost()
    if(version.byteLength!==4||version.getUint8(0)!==protocol.VERSION)
      return failed(link,updateHint,'protocol_mismatch')
    link.verifying=false
    finishPairing(link)
    stage(link,'display_version')
    const logs=await protocol.logSession(service,()=>{
      if(link!==connection||!server.connected||sending)return false
      if(connecting)check()
      return true
    })
    check()
    if(!server.connected)return link.lost()
    return {w,s,logs}
  }

  async function connectDisplay(retryDevice,initialDisplay=true){
    const link=connection={abort:new AbortController(),initialDisplay,pairing:!retryDevice}
    connecting=true;labels()
    try{
      if(retryDevice)link.selected=retryDevice
      else{
        stage(link,'select')
        link.request=chooseDevice(navigator.bluetooth,{filters:[{services:[protocol.SERVICE]}]})
        link.selected=await link.request
        link.request=null
        if(link!==connection)return
        recovery.select(link.selected)
      }
      if(document.hidden)return cancelConnect()
      stage(link,'device_selected')
      if(!retryDevice && api.本体登録){
        if(!await registerDisplay(link) || link!==connection)return
        if(document.hidden)return cancelConnect()
      }
      report(retryDevice?'同じ本体に再接続しています。':'Bluetooth で接続しています。')
      const found=await withDeadline(check=>discoverDisplay(link,check),45000,'接続の確認が時間切れになりました。',link.abort.signal)
      if(link!==connection)return
      if(initialDisplay)while(入力.画像読込中 && link===connection)await 入力.読込結果
      if(link!==connection)return
      if(document.hidden)return cancelConnect()
      if(!link.selected.gatt.connected)return link.lost()
      writer=found.w;status=found.s;deviceLogs=found.logs
      connecting=false
      link.initialDisplay=false
      recovery.connected()
      stage(link,'ready')
      labels()
      // 手動の接続で行う最初の表示は一度限り。切れた転送や未送信の編集内容を復帰時に送らない。
      if(initialDisplay){
        画面.表示寸法='表示確認中'
        await sendDisplay(false)
      }else{
        画面.表示寸法='表示未確認'
        report('同じ本体に再接続しました。画面の送信は「本体に表示」で行えます。')
        logPanel.再接続()
      }
    }catch(error){
      if(link!==connection)return
      const missing=error.name==='NotFoundError',timeout=error.name==='TimeoutError'
      const reason=timeout?'prepare_timeout':link.stage+' '+roboBluetoothError(error)
      const message=missing?(link.selected?'本体の表示機能が見つかりません。Bluetoothを接続し直してください。':'機器選択をキャンセルしました。'):
        timeout?error.message:roboBluetoothError(error)==='authentication'?'本体との認証に失敗しました。Windows と本体の登録状態を確認してください。':
        roboBluetoothError(error)==='not_permitted'?'Bluetooth のアクセスが許可されていません。':
        roboBluetoothError(error)==='busy'?'本体が別の Bluetooth 処理を実行中です。':
        roboTransientBluetooth(error)?'Bluetooth 接続が切れました。':'本体に接続できません。電源と Bluetooth の状態を確認してください。'
      failed(link,message,reason,!!link.selected && roboTransientBluetooth(error))
    }
  }
  function 接続切替() {
    if(connecting)return cancelConnect()
    if(writer)return disconnect()
    if(usb.転送中||入力.準備中||sending)return
    if(!navigator.bluetooth)return report('このPCで Bluetooth LE が利用できません。')
    return connectDisplay()
  }
  async function sendDisplay(remember){
    if(!writer||sending||入力.画像読込中||!入力.原稿||readingLog)return
    const link=connection,sent=入力.原稿,transaction=new AbortController()
    const preview=transferPreview(sent)
    sending=transaction;labels();画面.進捗=0
    report('転送を開始しました。')
    const deadline='送信が時間切れになりました。'
    try{
      const {signal}=transaction
      const progress=(...data)=>{if(!signal.aborted)preview.update(...data)}
      await withDeadline(()=>protocol.send({writer,status,mode:sent.transfer.mode,bytes:sent.transfer.bytes,signal,progress}),180000,deadline,signal)
      if(link!==connection)return
      showSent(sent)
      if(remember){
        try{
          await api.表示保存({version:1,scene:sent.scene,frame:{mode:sent.mode,bytes:encode(sent.bytes)}})
        }catch{if(link===connection)report('ESP32に表示しましたが、次回用の設定を保存できませんでした。');return}
      }
      if(link===connection)report('ESP32に表示しました。')
    }catch(error){
      if(link!==connection)return
      if(error.message===deadline)failed(link,deadline,'display_timeout',true)
      else if(!handleGattError(link,'display',error,'送信中に通信が途切れました。')){
        preview.restore()
        report('送信できませんでした。'+error.message)
      }
    }finally{
      if(sending===transaction){sending=null;画面.進捗=null;labels()}
    }
  }
  function encode(bytes){return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))}

  function 表示切替() {
    if (document.hidden) cancelConnect()
  }
  function キー入力(event) {
    if (connecting && event.code === 'Escape' && !event.isComposing && !選択中()) {
      event.preventDefault()
      cancelConnect()
    }
  }
  let 更新解除, 終了解除
  function 開始() {
    document.addEventListener('visibilitychange', 表示切替)
    window.addEventListener('keydown', キー入力)
    更新解除 = api.本体更新案内?.(() => {
      if (connection?.pairing) failed(connection, updateHint, 'protocol_mismatch')
    })
    終了解除 = api.終了前(() => disconnect())
    labels()
    USB.開始()
    return 入力.復元()
  }
  function 終了() {
    document.removeEventListener('visibilitychange', 表示切替)
    window.removeEventListener('keydown', キー入力)
    更新解除?.()
    終了解除?.()
    USB.終了()
    入力.終了()
    disconnect()
  }
  return { 開始, 終了, 接続切替, 送信: () => sendDisplay(true), 案内: report, 入力, USB, ログ: logPanel }
}
