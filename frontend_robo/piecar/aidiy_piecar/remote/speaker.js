"use strict";

// 車体の液晶と同じく、低音から高音へ64本。赤の上にシアンを積み、合計が枠を超す時だけ縮める。
function drawPieCarAudio(canvas,audio) {
  const ctx=canvas.getContext("2d");
  if(!ctx) return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const height=(bars,i)=>bars ? 1+Math.floor(bars[i]*53/255) : 0;
  function bar(x,bottom,h,fill,tip) {
    if(!h) return;
    ctx.fillStyle=fill;
    ctx.fillRect(x,bottom-h,3,h);
    ctx.fillStyle=tip;
    ctx.fillRect(x,bottom-h,3,1);
  }
  for(let i=0;i<64;i++) {
    const mic=height(audio?.inputBars,i),speaker=height(audio?.outputBars,i);
    if(!mic && !speaker) {
      ctx.fillStyle="#52667e";
      ctx.fillRect(i*4,52,3,2);
      continue;
    }
    const scale=Math.min(1,54/(mic+speaker));
    const red=mic ? Math.min(speaker?53:54,Math.max(1,Math.round(mic*scale))) : 0;
    const cyan=speaker ? Math.min(54-red,Math.max(1,Math.round(speaker*scale))) : 0;
    bar(i*4,54,red,"#941c31","#f74142");
    bar(i*4,54-red,cyan,"#00798c","#00dbde");
  }
}

// PC でのモニター再生だけを制御。車載マイクの受信・自動操縦の返送はメインプロセスで続く。
function createPieCarSpeaker() {
  let context, next=0, enabled=true, failed=false;
  const sources=new Set();
  function clear() {
    for(const source of sources) {
      try {source.stop();} catch {}
    }
    sources.clear();
    next=0;
  }
  function close() {
    clear();
    failed=false;
    const previous=context;
    context=null;
    if(previous) void previous.close().catch(()=>{});
  }
  function prepare() {
    try {
      context=new window.AudioContext({latencyHint:"interactive"});
      const current=context;
      if(current.state==="suspended") void current.resume().catch(()=>{
        if(current===context) failed=true;
      });
    } catch {failed=true;}
  }
  return {
    clear,close,
    get enabled(){return enabled;},
    get failed(){return failed;},
    toggle() {
      enabled=!enabled;
      if(!enabled) close();
    },
    play(data, at) {
      if(!enabled || failed || !Number.isFinite(at) || Date.now()-at>250 || data?.byteLength!==1280) return;
      // マイク未搭載時や USB 未接続時には PC の再生デバイスも開かない。
      if(!context) prepare();
      if(!context || failed) return;
      try {
        const pcm=new Int16Array(data);
        const buffer=context.createBuffer(1,pcm.length,16000);
        const samples=buffer.getChannelData(0);
        for(let i=0;i<pcm.length;i++) samples[i]=pcm[i]/32768;
        const now=context.currentTime;
        if(next-now>.20) clear();
        const source=context.createBufferSource();
        source.buffer=buffer;
        source.connect(context.destination);
        source.onended=()=>sources.delete(source);
        sources.add(source);
        // 短い受信間隔の揺れを吸収し、先行予約した PCM を途切れず再生する。
        const start=next>now ? next : now+.06;
        source.start(start);
        next=start+buffer.duration;
      } catch {close();failed=true;}
    },
  };
}
