"use strict";
// getLogs は制御セッションに属する。ログからの任意ファイル名、制御命令は受け取らない。
const RoboLogs=(()=>{
  const levels=new Set(["DEBUG","INFO","WARNING","ERROR","CRITICAL"]);
  const text=new TextEncoder();
  function validStamp(stamp) {
    if(typeof stamp!=="string") return Number.isFinite(stamp) && stamp>=0;
    const parts=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(Z|[+-]\d\d:[0-5]\d)$/.exec(stamp);
    if(!parts || !Number.isFinite(Date.parse(stamp))) return false;
    const [,day,zone]=parts;
    // Date.parse は 2/30 を 3 月に繰り上げる。保存後も接続日時で検索できる行だけ採用。
    if(new Date(day+"T00:00:00Z").toISOString().slice(0,10)!==day) return false;
    return zone==="Z" || Number(zone.slice(1,3))*60+Number(zone.slice(4)) <= (zone[0]==="-" ? 720 : 840);
  }
  function check(row) {
    if(!validStamp(row?.時刻) || !levels.has(row.レベル) || ![row.機器名,row.イベント].every(v=>
      typeof v==="string" && v.length && v.length<=64 && !/[\p{Cc}\p{Cf}]/u.test(v))) throw Error("ログ項目が不正です。");
    const {時刻,レベル,機器名,イベント,...extra}=row;
    // 数字だけの追加キーも共通 4 項目の後ろに置く。JS のオブジェクトは整数キーを先に列挙する。
    const head=JSON.stringify({時刻,レベル,機器名,イベント}),tail=JSON.stringify(extra);
    const line=tail==="{}" ? head : head.slice(0,-1)+","+tail.slice(1);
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
  // 小型機用の時計合わせ。PieCar の識別要求と同じ 13 桁の時刻、符号、時差 3 桁。
  function clock(date=new Date()) {
    const ms=date.getTime(),offset=-date.getTimezoneOffset();
    if(!Number.isSafeInteger(ms) || ms<1e12 || ms>=4102444800000 || !Number.isInteger(offset) ||
        offset < -720 || offset > 840) throw Error("PC の日時を確認してください。");
    return "LT"+ms+(offset<0?"-":"+")+String(Math.abs(offset)).padStart(3,"0")+"#";
  }
  function local(ms,offset) {
    if(!Number.isSafeInteger(ms) || ms<0 || ms>=4294967296000 || !Number.isInteger(offset) ||
       offset < -720 || offset > 840) throw Error("ログの日時が不正です。");
    const digits=v=>String(v).padStart(2,"0"), n=Math.abs(offset);
    return new Date(ms+offset*60000).toISOString().slice(0,-1)+(offset<0?"-":"+")+
      digits(Math.floor(n/60))+":"+digits(n%60);
  }
  function unsupported() {
    return Object.assign(Error("本体がログ取得に未対応です。"),{code:"LOG_UNSUPPORTED"});
  }
  // 車両用 BT。要求番号とページ番号は各 2 桁の十進数。1 回の要求内で通番を固定する。
  function request(ticket,page) {
    if(!Number.isInteger(ticket)||ticket<1||ticket>99||!Number.isInteger(page)||page<1||page>64)
      throw Error("ログの要求番号・ページ番号が不正です。");
    return "LOG,"+String(ticket).padStart(2,"0")+","+String(page).padStart(2,"0")+"#";
  }
  // 読み出しは GATT 共通。ESP32DSP は 1 バイト、車両は LOG でページを選ぶ。
  async function gatt(characteristic,step,selectPage=page=>Uint8Array.of(page)) {
    if(!characteristic) throw unsupported();
    return collect(async page=>{
      await step(()=>characteristic.writeValueWithResponse(selectPage(page)));
      const data=await step(()=>characteristic.readValue());
      if(!data?.byteLength || data.byteLength>480) throw Error("ログの受信に失敗しました。");
      return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(data));
    });
  }
  return {collect,jsonl,gatt,request,clock,local,unsupported};
})();
if(typeof module!=="undefined") module.exports=RoboLogs;
