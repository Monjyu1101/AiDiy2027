"use strict";

const path=require("node:path");
const {spawn}=require("node:child_process");

// ワーカーへ渡すのは認証済みの車載 JPEG だけ。古い画像をキューに積まず、制御の応答を待たせない。
function handWorker(start=spawn) {
  const python=path.resolve(__dirname,"../../.piecar/venv",process.platform==="win32"?"Scripts/python.exe":"bin/python");
  const child=start(python,["-I","-B","-u",path.join(__dirname,"hands.py")],
    {windowsHide:true,stdio:["pipe","pipe","ignore"]});
  let ready=false, closed=false, pending, buffer="";
  const startup=setTimeout(close,20000);
  function close() {
    if(closed) return;
    closed=true;
    clearTimeout(startup);
    const job=pending;
    pending=null;
    if(job) { clearTimeout(job.timer); job.done(null); }
    child.stdin.destroy();
    child.kill();
  }
  child.once("error",close);
  child.once("close",close);
  child.stdin.on("error",close);
  child.stdout.on("error",close);
  child.stdout.setEncoding("ascii");
  child.stdout.on("data",data=>{
    buffer+=data;
    if(buffer.length>256) return close();
    const rows=buffer.split("\n");
    buffer=rows.pop();
    for(const row of rows) {
      if(!ready && row.trim()==="READY") { ready=true;clearTimeout(startup);continue; }
      const match=/^(\d+) (-?[12]|0)$/.exec(row.trim());
      if(!match || !pending || pending.id!==Number(match[1])) return close();
      const job=pending;
      clearTimeout(job.timer);
      pending=null;
      job.done(Number(match[2]));
    }
  });
  return {
    get state(){return closed?"unavailable":ready?"ready":"loading";},
    detect(id,jpeg,done) {
      if(!ready || pending || closed) return done(null);
      const header=Buffer.alloc(8);
      header.writeUInt32BE(id);
      header.writeUInt32BE(jpeg.length,4);
      const job=pending={id,done};
      job.timer=setTimeout(()=>{
        done(null);
        job.done=()=>{};
        job.timer=setTimeout(close,1400);
      },120);
      child.stdin.write(Buffer.concat([header,jpeg]));
    },
    close,
  };
}

module.exports={handWorker};
