"use strict";

// 取得中の切断と遅れて届く前の機体の応答を分離する。受信データは textContent だけで表示。
function setupRoboLogPanel({get,canRead,request,save,busy,description,beforeOpen=()=>{},cancel=()=>{},loaded=()=>{},
  unsupported="本体がログ取得に未対応です。プログラム転送で本体を更新してください。"}) {
  let reading=false, generation=0, logRows=[];
  const panel=get("log-panel"), open=get("log-open"), info=get("log-info");
  const reload=get("log-reload"), detail=get("log-debug"), download=get("log-save");
  function reset(disconnected=false) {
    generation++;
    if(reading) { cancel(); reading=false; busy(false); }
    reload.disabled=true;
    if(disconnected && panel.open) {
      info.textContent=logRows.length ? "切断しました。表示中のログは保存できます。" : "ログの取得中に切断しました。";
    }
    if(!disconnected) {
      logRows=[];
      get("log-rows").replaceChildren();
      download.disabled=true;
    }
  }
  function field(value) {
    if(value==null) return "未取得";
    if(Array.isArray(value) && value.every(bit=>bit===0 || bit===1 || bit===null))
      return value.map(bit=>bit??"-").join("");
    return typeof value==="object" ? JSON.stringify(value) : String(value);
  }
  function showLogRows() {
    const table=get("log-rows");
    const detail=get("log-debug").checked;
    const lines=[];
    function element(tag,value) {
      const item=document.createElement(tag);
      item.textContent=value;
      return item;
    }
    for(const row of logRows) {
      if(row.レベル==="DEBUG" && !detail) continue;
      const line=document.createElement("div");
      const time=typeof row.時刻==="string" ? row.時刻.slice(5,23).replace("-","/").replace("T"," ") :
        "起動後 "+row.時刻.toFixed(3)+" 秒";
      const when=element("time",time);
      when.title=String(row.時刻)+(row.時刻補正 ? "（接続時に補正）" : "");
      line.className=row.レベル;
      const body=element("span",row.イベント);
      const extra=Object.entries(row).filter(([k])=>!["時刻","レベル","機器名","イベント","起動秒","時刻補正"].includes(k))
        .map(([k,v])=>k+" "+field(v)).join("　");
      if(extra) body.append(element("small",extra));
      line.append(when,element("b",row.レベル),element("span",row.機器名),body);
      lines.push(line);
    }
    table.replaceChildren(...lines);
    table.scrollTop=table.scrollHeight;
  }
  async function load() {
    if(reading || !canRead() || !panel.open) return;
    const seq=++generation;
    reading=true;
    busy(true);
    logRows=[];
    get("log-rows").replaceChildren();
    download.disabled=reload.disabled=detail.disabled=true;
    detail.checked=false;
    info.textContent=description()+"　取得中…";
    try {
      const rows=await request();
      if(seq!==generation || !panel.open) return;
      RoboLogs.jsonl(rows);
      logRows=rows;
      loaded(rows);
      const warnings=rows.filter(r=>["WARNING","ERROR","CRITICAL"].includes(r.レベル)).length;
      info.textContent=description()+"　"+rows.length+" 件　警告以上 "+warnings+" 件";
      download.disabled=!rows.length;
      detail.disabled=!rows.some(r=>r.レベル==="DEBUG");
      showLogRows();
    } catch(error) {
      if(seq===generation) info.textContent=error?.code==="LOG_UNSUPPORTED" ?
        unsupported :
        "ログを取得できませんでした。動作と接続を確認して再取得してください。";
    } finally {
      if(seq===generation) {
        reading=false;
        busy(false);
        reload.disabled=!canRead();
      }
    }
  }
  open.onclick=async event=>{
    if(!event.isTrusted || open.disabled || reading || panel.open || !canRead()) return;
    beforeOpen();
    panel.showModal();
    await load();
  };
  get("log-close").onclick=()=>panel.close();
  panel.addEventListener("close",()=>{ if(!panel.open) reset(); });
  reload.onclick=load;
  detail.onchange=showLogRows;
  download.onclick=async event=>{
    if(!event.isTrusted || !logRows.length || reading || download.disabled) return;
    const seq=generation;
    download.disabled=true;
    const labels={saved:"ログを保存しました。",cancel:"保存を中止しました。",exists:"同じ名前のファイルがあります。別の名前を指定してください。",
      extension:"拡張子は .jsonl を指定してください。"};
    try {
      const result=await save(logRows);
      if(seq===generation) info.textContent=labels[result]||"ログを保存できませんでした。";
    } catch { if(seq===generation) info.textContent="ログを保存できませんでした。"; }
    finally { if(seq===generation) download.disabled=reading || !logRows.length; }
  };
  // 同じ機体への復旧が確認された場合も、前の記録は利用者が再取得するまで保持する。
  function reconnected() {
    if(!panel.open || reading || !canRead()) return;
    info.textContent=logRows.length ? "再接続しました。表示中は前の接続のログです。再取得で更新できます。" :
      "再接続しました。再取得で現在のログを確認できます。";
    reload.disabled=false;
  }
  return {disconnect:()=>reset(true),reconnected};
}
if(typeof module!=="undefined") module.exports={setupRoboLogPanel};
