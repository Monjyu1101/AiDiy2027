"use strict";
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

// 両リモコンで共有。通信中は値を変えず、次の接続時に読み直す。
async function readMotorPower(dir = path.join(os.homedir(), ".aidiy", "frontend_robo")) {
  const file = path.join(dir, "piecar_speed.json");
  const defaults = {"低速":30,"中速":60,"高速":90};
  let data;
  try {
    await fs.mkdir(dir, {recursive:true, mode:0o700});
    try {
      await fs.writeFile(file, JSON.stringify(defaults,null,2)+"\n", {encoding:"utf8",flag:"wx",mode:0o600});
    } catch(e) { if(e.code!=="EEXIST") throw e; }
    data = JSON.parse((await fs.readFile(file,"utf8")).replace(/^\uFEFF/,""));
  } catch {
    throw Error("piecar_speed.json を読み込めません。形式と権限を確認してください。");
  }
  const values = Object.keys(defaults).map(key=>data?.[key]);
  if (!values.every((value,i)=>Number.isInteger(value) && value >= 1 && value <= 100 && (!i || value > values[i-1]))) {
    throw Error("piecar_speed.json の低速・中速・高速を1～100の整数で昇順に設定してください。");
  }
  return values.map(value=>String(value).padStart(2,"0"));
}
module.exports={readMotorPower};
