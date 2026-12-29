"use strict";
// 接続方式を問わず、符号化・サイズ・ハッシュの計算範囲を robo_assets.py と合わせる。
const {createHash}=require("node:crypto");
const FORMAT="aidiy-robo-assets-v1",MAX_BYTES=96*1024;
const types=new Set(["audio/wav","image/jpeg","image/png"]);
function item(id,mediaType,body) {
  if(typeof id!=="string" || id!==id.normalize("NFC") || !/^[\p{L}\p{N}_-]{1,64}$/u.test(id) ||
     !types.has(mediaType) || !Buffer.isBuffer(body) || !body.length || body.length>MAX_BYTES)
    throw Error("アセットの識別子、形式、長さを確認してください。");
  return {id,mediaType,size:body.length,sha256:createHash("sha256").update(body).digest("hex"),data:body.toString("base64")};
}
function packAssets(entries) {
  if(!(entries instanceof Map) || !entries.size || entries.size>32) throw Error("アセット件数が不正です。");
  const items=Array.from(entries,([id,{mediaType,body}])=>item(id,mediaType,body));
  items.sort((a,b)=>Buffer.compare(Buffer.from(a.id),Buffer.from(b.id)));
  const data=Buffer.from(JSON.stringify({format:FORMAT,items}));
  if(data.length>MAX_BYTES) throw Error("アセットの合計サイズが上限を超えています。");
  return data;
}
function readAssets(data) {
  if(!Buffer.isBuffer(data) || !data.length || data.length>MAX_BYTES) throw Error("アセット長が不正です。");
  const doc=JSON.parse(data.toString("utf8"));
  if(!Array.isArray(doc?.items) || doc.items.length>32) throw Error("アセット一覧が不正です。");
  const entries=new Map();
  for(const entry of doc.items) {
    if(typeof entry?.data!=="string" || entries.has(entry.id)) throw Error("アセット項目が不正です。");
    entries.set(entry.id,{mediaType:entry.mediaType,body:Buffer.from(entry.data,"base64")});
  }
  if(!packAssets(entries).equals(data)) throw Error("アセットの照合に失敗しました。");
  return entries;
}
module.exports={FORMAT,MAX_BYTES,packAssets,readAssets};
