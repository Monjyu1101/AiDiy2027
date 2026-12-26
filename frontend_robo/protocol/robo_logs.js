"use strict";
// getLogs は制御セッションに属する。ログからの任意ファイル名、制御命令は受け取らない。
const RoboLogs=(()=>{
  const levels=new Set(["DEBUG","INFO","WARNING","ERROR","CRITICAL"]);
  const text=new TextEncoder();
  function check(row) {
    const stamp=row?.時刻;
    const validTime=Number.isFinite(stamp) && stamp>=0 ||
      typeof stamp==="string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(stamp) &&
      Number.isFinite(Date.parse(stamp));
    if(!validTime || !levels.has(row.レベル) || ![row.機器名,row.イベント].every(v=>
      typeof v==="string" && v.length && v.length<=64 && !/[\p{Cc}\p{Cf}]/u.test(v))) throw Error("ログ項目が不正です。");
    const line=JSON.stringify(row);
    if(text.encode(line).length>2048) throw Error("ログが長すぎます。");
    return line;
  }
  function jsonl(entries) {
    if(!Array.isArray(entries) || entries.length>512) throw Error("ログ件数が不正です。");
    const data=entries.map(check).join("\n")+(entries.length ? "\n" : "");
    if(text.encode(data).length>131072) throw Error("ログ容量が上限を超えました。");
    return data;
  }
  async function collect(request) {
    const entries=[];
    for(let page=1;page<=64;page++) {
      const value=await request(page);
      if(value?.page!==page || !Array.isArray(value.entries) || entries.length+value.entries.length>512 ||
         !(value.next===null || value.next===page+1 && value.entries.length)) throw Error("ログのページが不正です。");
      entries.push(...value.entries);
      if(value.next===null) {jsonl(entries);return entries;}
    }
    throw Error("ログのページ数が上限を超えました。");
  }
  return {collect,jsonl};
})();
if(typeof module!=="undefined") module.exports=RoboLogs;
