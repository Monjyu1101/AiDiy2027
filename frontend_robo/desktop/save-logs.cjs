"use strict";
const path=require("node:path");

// 保存先は OS のダイアログで指定する。機体が送信した文字列をパスに使わない。
function install({kind,win,ipcMain,dialog,trusted,sdBusy}) {
  const product={piecar:"PieCar",tinybit:"Tinybit",esp32dsp:"ESP32DSP"}[kind];
  if(!product) return;
  let saving=false;
  ipcMain.handle("robo:saveLogs",async (event,rows)=>{
    if(!trusted(event)) throw Error("許可されていない画面です。");
    if(!win.isFocused() || saving || sdBusy()) return "busy";
    saving=true;
    try {
      const data=require("../protocol/robo_logs.js").jsonl(rows);
      if(!data) return "empty";
      const now=new Date(), pad=n=>String(n).padStart(2,"0");
      const when=now.getFullYear()+[now.getMonth()+1,now.getDate(),now.getHours(),now.getMinutes(),now.getSeconds()].map(pad).join("");
      const result=await dialog.showSaveDialog(win,{
        title:"機器ログを保存",defaultPath:product+"_"+when+".jsonl",
        filters:[{name:"JSON Lines",extensions:["jsonl"]}],
      });
      if(result.canceled || !result.filePath) return "cancel";
      if(path.extname(result.filePath).toLowerCase()!==".jsonl") return "extension";
      await require("node:fs/promises").writeFile(result.filePath,data,{encoding:"utf8",flag:"wx",mode:0o600});
      return "saved";
    } catch(e) {return e.code==="EEXIST" ? "exists" : "error";}
    finally {saving=false;}
  });
}
module.exports={install};
