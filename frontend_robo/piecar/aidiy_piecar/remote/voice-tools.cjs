"use strict";

// 車体や画面から URL・ファイル名・認証情報は受け取らない。Tools の通常の HTTP API だけを使う。
const BASE="http://127.0.0.1:8095";
const STT="/aidiy_speech_to_text", CHAT="/aidiy_chat_completions/v1", TTS="/aidiy_text_to_speech";
const INSTRUCTION="音声で回答するので、端的に、日本語で一、二文、40文字程度で答えてください。読み上げる本文だけを返し、記号による装飾やURLは使わないでください。";

function voiceTools({decode,fetchImpl=globalThis.fetch,clock=()=>performance.now()}) {
  let validUntil=0,checking;
  const available=()=>clock()<validUntil;
  async function json(path,signal,body) {
    signal.throwIfAborted();
    const res=await fetchImpl(BASE+path,{signal,redirect:"error",cache:"no-store",
      ...(body ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)} : {})});
    if(!res.ok) throw Error("Tools API の応答を確認できません");
    const chunks=[];
    let total=0;
    for await(const chunk of res.body) {
      total+=chunk.length;
      if(total>2*1024*1024) throw Error("Tools API の応答が大きすぎます");
      chunks.push(chunk);
    }
    const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if(!data || data.error || data.status==="NG" || data.available===false) throw Error("Tools API を利用できません");
    return data;
  }
  async function check() {
    const signal=AbortSignal.timeout(2500);
    const active=async path=>{
      const state=await json(path+"/ping?include_availability=true",signal);
      return state.name===path.slice(1) && state.status==="ok" && state.active===true;
    };
    const [stt,tts,models]=await Promise.all([active(STT),active(TTS),json(CHAT+"/models",signal)]);
    return stt && tts && Array.isArray(models.data) && models.data.some(m=>typeof m.id==="string" && m.id);
  }
  function probe() {
    if(!checking) checking=check().catch(()=>false).then(ready=>{
      validUntil=ready ? clock()+20000 : 0;
      return ready;
    }).finally(()=>{checking=null;});
    return checking;
  }
  async function reply(wav,cancel,progress) {
    const signal=AbortSignal.any([cancel,AbortSignal.timeout(45000)]);
    if(!await probe()) throw Error("Tools API を利用できません");
    signal.throwIfAborted();
    progress("音声認識中");
    const stt=await json(STT+"/recognize",signal,{base64_wav16k:wav.toString("base64"),provider:"auto"});
    if(typeof stt.recognition_text!=="string") throw Error("音声認識失敗");
    const question=stt.recognition_text.trim();
    if(!question) return null;
    signal.throwIfAborted();
    progress("回答を作成中");
    const chat=await json(CHAT+"/chat/completions",signal,{
      messages:[{role:"system",content:INSTRUCTION},{role:"user",content:question}],
      stream:false,timeout_sec:25,max_tokens:160,
    });
    const choice=chat.choices?.[0],text=choice?.message?.content;
    if(choice?.finish_reason!=="stop" || choice.message?.tool_calls || typeof text!=="string" || !text.trim())
      throw Error("回答取得失敗");
    signal.throwIfAborted();
    progress("音声合成中");
    return say(text.trim(),signal);
  }
  async function say(text,signal,voice) {
    // 案内の合成には音声認識もチャットも使わない。話速は Tools 側で決まる。
    const tts=await json(TTS+"/synthesize",signal,{speech_text:text,language:"ja",provider:"auto",voice,
      save_file:false,local_play:false,play:false});
    signal.throwIfAborted();
    if(typeof tts.base64_audio!=="string" || !tts.base64_audio.length || tts.is_silence) throw Error("音声合成失敗");
    const bytes=Buffer.from(tts.base64_audio,"base64");
    if(!bytes.length) throw Error("音声合成失敗");
    return decode(bytes,signal);
  }
  return {probe,available,reply,say};
}

module.exports={voiceTools};
