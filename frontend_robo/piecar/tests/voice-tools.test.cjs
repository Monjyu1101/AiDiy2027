"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {voiceTools}=require("../aidiy_piecar/remote/voice-tools.cjs");

const stt="/aidiy_speech_to_text",tts="/aidiy_text_to_speech",chat="/aidiy_chat_completions/v1";
const ping="/ping?include_availability=true";
function fixture() {
  let now=0;
  const requests=[],progress=[],decoded=[];
  const result={
    [stt+ping]:{status:"ok",name:stt.slice(1),active:true},
    [tts+ping]:{status:"ok",name:tts.slice(1),active:true},
    [chat+"/models"]:{data:[{id:"auto"}]},
    [stt+"/recognize"]:{recognition_text:"  こんにちは  "},
    [chat+"/chat/completions"]:{choices:[{finish_reason:"stop",message:{content:"  こんにちは。  "}}]},
    [tts+"/synthesize"]:{base64_audio:Buffer.from("MP3").toString("base64")},
  };
  const controller=new AbortController();
  const api=voiceTools({clock:()=>now,
    fetchImpl:async(url,options)=>{
      assert.equal(options.redirect,"error");
      assert.equal(new URL(url).origin,"http://127.0.0.1:8095");
      const path=url.slice(new URL(url).origin.length);
      requests.push([path,options.body && JSON.parse(options.body)]);
      const response=result[path];
      if(typeof response==="function") return response(options);
      return Response.json(response);
    },
    decode:async(bytes,signal)=>{
      assert.equal(signal.aborted,false);
      decoded.push(bytes.toString());
      return Buffer.alloc(1280,4);
    }});
  return {api,result,requests,progress,decoded,controller,tick:ms=>{now+=ms;},
    reply:()=>api.reply(Buffer.from("RIFF"),controller.signal,p=>progress.push(p))};
}

test("8095の音声認識、音声合成、チャットモデルの利用可否をまとめて確認し、期限後は再確認が必要",async()=>{
  const f=fixture();
  assert.equal(f.api.available(),false);
  assert.deepEqual(await Promise.all([f.api.probe(),f.api.probe()]),[true,true]);
  assert.equal(f.requests.length,3);
  assert.ok(f.requests.every(([,body])=>!body));
  assert.equal(f.api.available(),true);
  f.tick(20000);
  assert.equal(f.api.available(),false);
  for(const [path,bad] of [
    [stt+ping,{status:"ok",name:stt.slice(1)}],
    [tts+ping,{status:"ok",name:tts.slice(1),active:false}],
    [chat+"/models",{data:[]}],
    [chat+"/models",()=>new Response("",{status:503})],
    [stt+ping,()=>{throw Error("offline");}],
  ]) {
    const x=fixture();
    assert.equal(await x.api.probe(),true);
    x.result[path]=bad;
    assert.equal(await x.api.probe(),false);
    assert.equal(x.api.available(),false);
    await assert.rejects(x.reply(),/利用できません/);
    assert.ok(x.requests.every(([,body])=>!body));
  }
});

test("認識結果を短い音声回答の指示と一緒に渡し、保存せず、PCでは鳴らさず合成する",async()=>{
  const f=fixture();
  assert.deepEqual(await f.reply(),Buffer.alloc(1280,4));
  assert.deepEqual(f.progress,["音声認識中","回答を作成中","音声合成中"]);
  const posts=f.requests.filter(([,body])=>body);
  assert.deepEqual(posts.map(([p])=>p),[stt+"/recognize",chat+"/chat/completions",tts+"/synthesize"]);
  const [[,speech],[,dialog],[,synth]]=posts;
  assert.equal(Buffer.from(speech.base64_wav16k,"base64").toString(),"RIFF");
  assert.equal(dialog.messages[0].role,"system");
  assert.match(dialog.messages[0].content,/音声.*端的/);
  assert.deepEqual(dialog.messages.slice(1),[{role:"user",content:"こんにちは"}]);
  assert.equal(dialog.stream,false);
  assert.equal(synth.speech_text,"こんにちは。");
  assert.equal(synth.provider,"auto");
  assert.equal(synth.ratio,undefined); // 話速は Tools の既定値に従う。
  assert.equal(synth.save_file,false);
  assert.equal(synth.local_play,false);
  assert.equal(synth.play,false);
  assert.deepEqual(f.decoded,["MP3"]);
});

test("チャットの案内はToolsの女性音声だけを呼び、話速は自動、PC再生はオフ",async()=>{
  const f=fixture();
  const text="チャットへの応答が可能です。";
  assert.deepEqual(await f.api.say(text,f.controller.signal,"female"),Buffer.alloc(1280,4));
  assert.deepEqual(f.requests,[[tts+"/synthesize",{
    speech_text:text,language:"ja",provider:"auto",voice:"female",save_file:false,local_play:false,play:false,
  }]]);
  f.controller.abort();
  await assert.rejects(f.api.say(text,f.controller.signal,"female"),{name:"AbortError"});
  assert.equal(f.requests.length,1);
});

test("無言は回答を作らず、認識失敗や不完全な応答も合成・再生しない",async()=>{
  const f=fixture();
  f.result[stt+"/recognize"]={recognition_text:"  "};
  assert.equal(await f.reply(),null);
  assert.deepEqual(f.progress,["音声認識中"]);
  for(const [path,bad] of [
    [stt+"/recognize",{error:"failed"}],
    [chat+"/chat/completions",{choices:[{finish_reason:"length",message:{content:"途中"}}]}],
    [chat+"/chat/completions",{choices:[{finish_reason:"stop",message:{content:"",tool_calls:[{}]}}]}],
    [tts+"/synthesize",{base64_audio:"QQ==",is_silence:true}],
    [tts+"/synthesize",()=>new Response("x".repeat(2*1024*1024+1))],
  ]) {
    const x=fixture();
    x.result[path]=bad;
    await assert.rejects(x.reply());
    assert.equal(x.requests.at(-1)[0],path);
    assert.deepEqual(x.decoded,[]);
  }
});

test("確認中や各APIの応答を待つ間に中断されたら後続のAPIを呼ばない",async()=>{
  for(const path of [chat+"/models",stt+"/recognize",chat+"/chat/completions",tts+"/synthesize"]) {
    const f=fixture();
    const original=f.result[path];
    f.result[path]=()=>{
      f.controller.abort();
      return Response.json(original);
    };
    await assert.rejects(f.reply(),{name:"AbortError"});
    assert.equal(f.requests.at(-1)[0],path);
    assert.deepEqual(f.decoded,[]);
  }
});
