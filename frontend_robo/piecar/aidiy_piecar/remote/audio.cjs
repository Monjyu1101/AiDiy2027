"use strict";

const tls=require("node:tls");
const fs=require("node:fs/promises");
const path=require("node:path");
const robo=require("../../../protocol/robo_protocol.cjs");

const FORMAT="pcm16-wav-v1", RATE=16000, FRAME_MS=40, PCM_BYTES=RATE*2*FRAME_MS/1000;
const MAX_FRAMES=12*RATE*2/PCM_BYTES;
// 「右見て」など短い発話も扱う。短音では離れた二つの物音を一発話と数えない。
// 末尾の送信継続と認識用に後から足す無音はどちらにも含めない。
const SHORT_SPEECH_MS=480, MIN_LOUD_FRAMES=5;
const NO_ECHO=0x80000000, LOUD=0x40000000;
const validMode=mode=>["オフ","AI自律"].includes(mode);

// piecar_stream.spectrum と同じ Blackman 窓・帯域・dB 範囲で、表示用の先頭64本だけを求める。
function spectrumReader(size) {
  const phase=2*Math.PI/size;
  const cos=Float64Array.from({length:size},(_,i)=>Math.cos(phase*i));
  const sin=Float64Array.from({length:size},(_,i)=>Math.sin(phase*i));
  const window=cos.map((c,i)=>.42-.5*c+.08*Math.cos(2*phase*i));
  return pcm=>{
    const start=pcm.length-2*size;
    const samples=window.map((w,i)=>w*pcm.readInt16LE(start+2*i));
    const bars=new Uint8Array(64);
    for(let k=0;k<bars.length;k++) {
      let real=0,imag=0;
      for(let i=0;i<size;i++) {
        const index=k*i%size;
        real+=samples[i]*cos[index];
        imag-=samples[i]*sin[index];
      }
      const db=20*Math.log10(Math.max(1,Math.hypot(real,imag))/(size*32768));
      bars[k]=Math.max(0,Math.min(255,(db+100)*255/70));
    }
    return bars;
  };
}
const micSpectrum=spectrumReader(128), playbackSpectrum=spectrumReader(256);

function wavPacket(number, frames) {
  const size=frames.reduce((total,frame)=>total+frame.length,0);
  const header=Buffer.alloc(8+44);
  header.writeUInt32BE(number,0);
  header.writeUInt32BE(44+size,4);
  header.write("RIFF",8);
  header.writeUInt32LE(36+size,12);
  header.write("WAVEfmt ",16);
  header.writeUInt32LE(16,24);
  header.writeUInt16LE(1,28);
  header.writeUInt16LE(1,30);
  header.writeUInt32LE(RATE,32);
  header.writeUInt32LE(2*RATE,36);
  header.writeUInt16LE(2,40);
  header.writeUInt16LE(16,42);
  header.write("data",44);
  header.writeUInt32LE(size,48);
  return Buffer.concat([header,...frames]);
}

// PCで聞く音と自律操縦の返送は独立。制御側の受理後、同じ音声番号のWAVだけを送る。
function audioReceiver({monitor, speaker, request, write, autonomy, operate, capture, trace, clock=()=>performance.now()}) {
  let bytes=Buffer.alloc(0), segment=0, last=0, receivedAt=0;
  let ready=false, automatic=false, textOnly=false, epoch=0, closed=false, failed=false;
  let mode="オフ", phase="", processing, analyzing=0, operationResult="";
  let playing=false, inputBars=null, outputAt=0, output=[], outputIndex=-1, outputBars=null;
  let frames=[], voiced=0, loudFrames=0, incomplete=false, speechTurn, pendingSound;
  const hasSpeech=()=>voiced*FRAME_MS>=1000 || voiced*FRAME_MS>=SHORT_SPEECH_MS && loudFrames>=MIN_LOUD_FRAMES;
  let motorUntil=0, motorSegment=0;
  let bargeSegment=0, shortUntil=0;
  let playbackId=0, pilotGeneration=0;
  const notices=[];
  let guide=Promise.resolve();
  function clearOutput() {
    playing=false;
    output=[];
    outputIndex=-1;
    outputBars=null;
  }
  function levels(now) {
    const at=Math.floor((now-outputAt)/FRAME_MS);
    if(output.length && at!==outputIndex) {
      outputIndex=at;
      outputBars=output[at] ? playbackSpectrum(output[at]) : null;
    }
    return {inputBars:ready && now-receivedAt<200 ? inputBars : null,outputBars};
  }
  function discard() {
    frames=[];
    voiced=loudFrames=0;
    pendingSound?.release();
    pendingSound=undefined;
  }
  function interrupt() {
    epoch++;
    analyzing=0;
    processing?.abort();
    processing=null;
    phase="";
    operationResult="";
    clearOutput();
    failed=false;
  }
  function samples(pcm) {
    if(!Buffer.isBuffer(pcm) || !pcm.length || pcm.length%2 || pcm.length>MAX_FRAMES*PCM_BYTES)
      throw Error("合成した音声の長さが不正です");
    const aligned=Buffer.alloc(Math.ceil(pcm.length/PCM_BYTES)*PCM_BYTES);
    pcm.copy(aligned);
    const clip=[];
    for(let i=0;i<aligned.length;i+=PCM_BYTES) clip.push(aligned.subarray(i,i+PCM_BYTES));
    return clip;
  }
  async function play(clip,number,active,kind,scope) {
    // 通知・途中案内・最終回答の区別なく、交代時には車体に渡し済みの声だけを残す。
    // 明示停止、モード解除、マイク割込では active 自体が失効する。
    const current=()=>active() && (!scope?.aborted ||
      output.length>0 && ["指令変更","音声指令"].includes(scope.reason));
    if(!current()) return false;
    // テキストや完了通知にも一意な番号を採番する。同じ制御接続では番号を戻さない。
    const id=playbackId=Math.max(playbackId+1,number);
    playing=true;
    const ok=await request(id,()=>{
      if(!current()) return false;
      write(wavPacket(id,clip));
      outputAt=clock();
      output=clip;
      outputIndex=-1;
      return true;
    },current);
    if(current()) {
      failed=!ok;
      trace?.("音声再生結果",{番号:id,種別:kind,音声ms:clip.length*FRAME_MS,完了:!!ok});
      if(mode==="AI自律") autonomy.log?.("車体再生",{番号:id,完了:ok});
      return !!ok;
    }
    return false;
  }
  async function modeAudio(value,signal) {
    if(value==="AI自律") return autonomy.say("音声で車体の制御が可能です。",signal);
    const wav=await fs.readFile(path.resolve(__dirname,"../../assets/voice/off.wav"),{signal});
    const pcm=wav.subarray(44);
    if(!wav.subarray(0,44).equals(wavPacket(1,[pcm]).subarray(8,52))) throw Error("案内音声の形式が不正です");
    return pcm;
  }
  function announceMode(value) {
    // 成功した画面操作だけを読み上げる。設定保存・自動再接続・操縦開始では繰り返さない。
    if(!speaker || closed || !validMode(value) || value!==mode) return;
    const generation=epoch,current=()=>!closed && generation===epoch && value===mode;
    guide=guide.then(async()=>{
      if(!current() || playing || processing) return;
      const controller=processing=new AbortController();
      try {
        const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]);
        const pcm=await modeAudio(value,signal);
        if(!current() || signal.aborted) return;
        processing=null;
        await play(samples(pcm),0,current,"切替案内");
      } catch {
        // 案内の失敗で機能の切替・操縦・映像を止めない。
        if(current()) failed=true;
      } finally {
        if(current()) {
          processing=null;
          clearOutput();
          void announceNext();
        }
      }
    });
    return guide;
  }
  // 受付と非同期完了は通常の発話を追い越さず、元の自律操縦の間だけ車体に届ける。
  async function announceNext() {
    if(processing || playing) return;
    // 途中の発話で取り消された指令の案内を、マイクの処理後に読み上げない。
    while(notices[0]?.scope?.aborted) notices.shift();
    if(!notices.length || (!ready && !textOnly) || closed || !automatic ||
       segment || mode!=="AI自律" || !autonomy?.say) return;
    const {text,kind,scope}=notices[0];
    const generation=epoch,current=()=>generation===epoch && !closed && automatic;
    const controller=processing=new AbortController();
    phase="音声合成中";
    try {
      const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000),...(scope ? [scope] : [])]);
      const pcm=await autonomy.say(text,signal);
      if(!current() || segment || scope?.aborted) return;
      notices.shift();
      processing=null;
      phase="";
      await play(samples(pcm),0,current,kind,scope);
    } catch {
      if(current() && !scope?.aborted) {
        if(processing===controller) notices.shift();
        failed=true;
        autonomy.log?.("失敗",{段階:"通知再生"});
      }
    } finally {
      if(current()) {
        processing=null;
        phase="";
        clearOutput();
        void announceNext();
      }
    }
  }
  function prompt() {
    const turn=pilotGeneration;
    const current=()=>turn===pilotGeneration && automatic && mode==="AI自律" && !closed;
    if(!current()) return {};
    function announce(text,kind="通知",scope) {
      if(!current() || scope?.aborted || !speaker || !text || notices.length>=6) return false;
      notices.push({text,kind,scope});
      void announceNext();
      return true;
    }
    let used=false;
    return {
      announce,
      async execute(operation,confirmed,valid,options) {
        if(used || !current() || !autonomy.available() || valid && !valid()) return null;
        used=true;
        return operate(operation,seconds=>{if(current()) motorUntil=clock()+seconds*1000+400;},confirmed,
          {...options,valid:()=>current() && (!valid || valid())});
      },
    };
  }
  async function respond(number, clip, generation, turn) {
    const current=()=>generation===epoch && automatic && mode==="AI自律" && !closed;
    failed=false;
    operationResult="";
    try {
      if(!current()) return;
      processing=new AbortController();
      analyzing=number;
      phase="音声認識中";
      const signal=processing.signal;
      // 反復中も、途中で届いた依頼のWAVを直接OpenAIに渡す。
      trace?.("音声解析開始",{番号:number,送信先:"OpenAI",音声ms:clip.length*FRAME_MS,
        ...(turn?.context?.指令 ? {途中依頼:true} : {})});
      // 発話開始直後の音が WAV の先頭に密着するため、音声入力用だけに無音を足す。
      // 12秒の上限では余白を減らし、送られてきた発話を切らない。
      autonomy.log?.("発話",{番号:number,長さms:clip.length*FRAME_MS});
      const room=MAX_FRAMES-clip.length, lead=Math.min(5,room), tail=Math.min(9,room-lead);
      const silence=Buffer.alloc(PCM_BYTES);
      clip=[...Array(lead).fill(silence),...clip,...Array(tail).fill(silence)];
      const wav=wavPacket(number,clip).subarray(8);
      const progress=text=>{if(current()) phase=text;};
      let used=false;
      const execute=async (operation,confirmed,valid,options,notSent)=>{
        // 次の物音を判定する間は、前の指令から新しく車輪を動かさない。
        if(operation!=="停止" && operation!=="状態確認") {
          while(pendingSound && current()) await pendingSound.done;
          if(valid && !valid()) {
            // まだ operate に渡していないことが分かるのは、この時点だけ。
            notSent?.();
            return null;
          }
        }
        if(used || !current() || signal.aborted || !ready || !autonomy.available()) return null;
        used=true;
        // 単発操縦の送信時点から、駆動時間とUSB入力の余韻を含めて扱う。
        const result=await operate(operation,seconds=>{
          if(current()) motorUntil=clock()+seconds*1000+400;
        },confirmed,{...options,valid:()=>current() && !signal.aborted && (!valid || valid())});
        if(!current() || signal.aborted) return null;
        operationResult=result || "";
        return result;
      };
      const notify=prompt().announce;
      let announced=false;
      // 応答処理中の音声合成は専用プロセスに任せる。再生は通常の音声番号とWAVを使う。
      const announce=(text,kind,scope)=>{
        if(kind!=="音声合成") return notify?.(text);
        const active=()=>current() && !scope.aborted && !signal.aborted;
        if(!active() || playing || segment && segment!==number) return false;
        return (async()=>{
          try {
            const spoken=await autonomy.say(text,scope);
            if(!active() || playing || segment) return false;
            announced=await play(samples(spoken),number,()=>current() && !signal.aborted,kind,scope);
            return announced;
          } finally {if(current()) clearOutput();}
        })();
      };
      const pcm=await autonomy.reply(wav,signal,progress,execute,capture?.(),announce,turn);
      while(pendingSound && current()) await pendingSound.done;
      if(!current()) return;
      if(pcm===null) {
        if(!announced && !turn?.signal.aborted) trace?.("音声解析終了",{番号:number,段階:phase,理由:"応答なし"});
        return;
      }
      clip=samples(pcm);
      analyzing=0;
      processing=null;
      phase="";
      // 音声が準備できてから通常の再生命令を送り、車体の受信期限を守る。
      await play(clip,number,current,"AI自律",turn?.signal);
    } catch {
      if(generation===epoch) {
        processing?.abort();
        if(turn?.signal.aborted) return;
        failed=true;
        trace?.("音声解析終了",{番号:number,段階:phase || "車体再生",理由:"処理失敗"});
        if(mode==="AI自律") autonomy.log?.("失敗",{番号:number,段階:phase || "車体再生"});
      }
    } finally {
      turn?.finish();
      if(generation===epoch) {
        analyzing=0;
        processing=null;
        phase="";
        clearOutput();
        void announceNext();
      }
    }
  }
  function packet(number, word, pcm) {
    if(!number) {
      ready=word===1;
      inputBars=null;
      // サーボや駆動中の一時的なマイク中断は再生停止の指示ではない。
      resetReply(playing && output.length>0);
      segment=motorSegment=0;
      return;
    }
    // マイクを明示的に休止して始めた自律操縦には、切り替え前の遅延フレームも渡さない。
    if(textOnly) return;
    const now=clock();
    if(!ready || (segment ? segment!==number : number<=last || !(word&LOUD))) throw Error("音声番号が不正です");
    // 欠落した区間や通信の遅れを発話終了にしない。終了を知らせるのは車体だけ。
    if(segment && now-receivedAt>500) {
      incomplete=true;
      discard();
    }
    receivedAt=now;
    if(!pcm.length) {
      const turn=speechTurn;
      speechTurn=undefined;
      if(automatic && mode==="AI自律" && incomplete) autonomy.log?.("発話除外",{番号:number});
      if(automatic && voiced && !hasSpeech() && !incomplete) {
        trace?.("短音除外",{番号:number,送信先:"OpenAI",音声ms:voiced*FRAME_MS});
        // 再生を止めた入力だけ、指令にはならなかったことを画面に短く示す。
        if(number===bargeSegment) shortUntil=now+5000;
        turn?.cancel();
      } else if(automatic && hasSpeech() && !playing && !turn?.signal.aborted && !incomplete) {
        // 言葉の間は残し、最後の検出後は 120 ms だけ残す。
        void respond(number,frames.slice(0,voiced+3),epoch,turn);
      } else turn?.cancel();
      segment=0;
      incomplete=false;
      discard();
      return;
    }
    if(!segment) {
      incomplete=false;
      // AIライブと同様、ゲイン補正後にしきい値以上となった最初の入力で割り込む。
      // 認識に必要な長さの判定は発話終了時。短い音でも再生だけは直ちに止める。
      const bargeIn=playing && ready && (word&LOUD) && !(word&NO_ECHO);
      bargeSegment=bargeIn ? number : 0;
      shortUntil=0;
      if(bargeIn) {
        trace?.("音声割込",{番号:number,音声番号:playbackId,
          ...(output.length ? {音声ms:output.length*FRAME_MS,送信後ms:Math.round(now-outputAt)} : {})});
        notices.length=0;
        interrupt();
      }
      // モーター音を次の指示と誤認して合成中の返答を取り消さない。
      // 途中から声が重なっても、指示の一部を切り出さず同じ番号の末尾まで除外する。
      motorSegment=!bargeIn && automatic && mode==="AI自律" && now<motorUntil ? number : 0;
      if(automatic && mode==="AI自律") autonomy.log?.("マイク受信",{番号:number,再生音除外:!!(word&NO_ECHO)});
      if(motorSegment) autonomy.log?.("駆動音除外",{番号:number});
    }
    segment=last=number;
    inputBars=micSpectrum(pcm);
    monitor?.(pcm);
    if(!automatic || mode==="オフ" || !speaker || (word&NO_ECHO) || number===motorSegment) {
      incomplete=true;
      discard();
      return;
    }
    // 指示の前半や否定の語尾が欠けた音声、再生音が混ざった区間は車体操作に使わない。
    if(!autonomy.available() || incomplete || frames.length>=MAX_FRAMES) {
      incomplete=true;
      discard();
      return;
    }
    if(frames.length || (word&LOUD)) {
      frames.push(Buffer.from(pcm));
      if(word&LOUD) {voiced=frames.length;loudFrames++;}
      // 物音が一度しただけでは処理中の返事を取り消さない。
      if(processing && !playing && !incomplete) {
        if(hasSpeech()) {
          if(analyzing) trace?.("音声解析終了",{番号:analyzing,段階:phase,理由:"次の発話"});
          interrupt();
          pendingSound?.release();
          pendingSound=undefined;
        } else if(!pendingSound) {
          let release;
          const done=new Promise(resolve=>{release=resolve;});
          pendingSound={done,release};
        }
      }
      if(!speechTurn && !processing) speechTurn=autonomy.beginSpeech?.();
    }
  }
  function resetReply(keepPlayback=false) {
    if(!keepPlayback) interrupt();
    speechTurn?.cancel();
    speechTurn=undefined;
    if(segment) incomplete=true;
    discard();
  }
  return {
    receive(chunk) {
      if(closed) return;
      bytes=bytes.length ? Buffer.concat([bytes,chunk]) : chunk;
      while(bytes.length>=8) {
        const number=bytes.readUInt32BE(0), word=bytes.readUInt32BE(4);
        const size=number ? word&0x3fffffff : 0;
        if(number ? word!==0 && size!==PCM_BYTES : word>1) throw Error("音声ヘッダーが不正です");
        if(bytes.length<8+size) return;
        packet(number,word,bytes.subarray(8,8+size));
        bytes=bytes.subarray(8+size);
      }
      void announceNext();
    },
    prompt,announceMode,
    pilot(on) {
      if(automatic===on || closed) return;
      pilotGeneration++;
      notices.length=0;
      automatic=on;
      shortUntil=bargeSegment=0;
      resetReply();
    },
    setMode(value,withoutMic=false) {
      if(!validMode(value)) return false;
      const nextTextOnly=value==="AI自律" && withoutMic===true;
      if(value==="AI自律" && (!autonomy?.available() || !operate || (!nextTextOnly && !ready) || !speaker || closed)) return false;
      if(mode!==value || textOnly!==nextTextOnly) {
        pilotGeneration++;
        notices.length=0;
        mode=value;
        textOnly=nextTextOnly;
        shortUntil=bargeSegment=0;
        resetReply();
        if(textOnly) segment=motorSegment=0;
      }
      return true;
    },
    status:()=>({mic:ready && !textOnly,textOnly,speaker,mode,phase,operationResult,receiving:!!segment && clock()-receivedAt<500,failed,closed,
      shortInterruption:automatic && clock()<shortUntil,buffering:automatic && !!voiced,playing,...levels(clock())}),
    close() {
      closed=true;
      notices.length=0;
      resetReply();
      automatic=ready=false;
      inputBars=null;
      segment=0;
      bytes=Buffer.alloc(0);
    },
  };
}

function openAudio(options, {session, token, speaker, monitor, request, autonomy, operate, capture, trace}) {
  let socket;
  const input=audioReceiver({monitor,speaker,request,autonomy,operate,capture,trace,write:packet=>{
    if(!socket.writable || socket.writableLength) throw Error("音声送信中");
    socket.write(packet);
  }});
  function close() {
    input.close();
    socket?.destroy();
  }
  // 音声の失敗だけで制御や映像の接続を終了・再試行しない。無音の間は受信がなくてよい。
  try {
    socket=tls.connect(options);
    socket.on("error",close);
    socket.once("close",close);
    socket.setTimeout(3000,close);
    socket.once("secureConnect",()=>{
      socket.setTimeout(0);
      socket.write(robo.encode({role:"audio",audio:FORMAT,token,session,protocol:robo.protocol,version:robo.version}));
    });
    socket.on("data",chunk=>{try {input.receive(chunk);} catch {close();}});
  } catch { close(); }
  return {close,pilot:input.pilot,setMode:input.setMode,announceMode:input.announceMode,status:input.status,prompt:input.prompt};
}

// MP3 / WAV を専用ポートで隔離された preload に渡し、Web Audio で16 kHzに変換する。
// ポートは1発話ごとに閉じ、通常の画面から任意の音声や命令を差し込ませない。
function decodeSpeech(web,bytes,signal) {
  signal.throwIfAborted();
  const {MessageChannelMain}=require("electron");
  const {port1,port2}=new MessageChannelMain();
  return new Promise((resolve,reject)=>{
    const failed=()=>finish(null);
    function finish(pcm) {
      signal.removeEventListener("abort",failed);
      port1.removeAllListeners();
      port1.close();
      if(pcm instanceof ArrayBuffer && pcm.byteLength && pcm.byteLength<=384000 && !(pcm.byteLength%2)) resolve(Buffer.from(pcm));
      else reject(Error("合成音声の変換に失敗しました"));
    }
    signal.addEventListener("abort",failed,{once:true});
    port1.once("message",({data})=>finish(data));
    port1.once("close",failed);
    port1.start();
    try {web.postMessage("wifi:decodeSpeech",bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),[port2]);}
    catch {port2.close();failed();}
  });
}

module.exports={FORMAT,openAudio,audioReceiver,validMode,decodeSpeech};
