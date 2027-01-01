"use strict";
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const vehicleBT=require("../protocol/robo_vehicle_bt.js");
const speedNames=Object.keys(vehicleBT.piecar.defaultSpeeds);

function motorValues(data,fileName="piecar_speed.json") {
  const values=speedNames.map(key=>data?.[key]);
  if (!values.every((value,i)=>Number.isInteger(value) && value >= 1 && value <= 100 && (!i || value > values[i-1]))) {
    throw Error(fileName+" の低速・中速・高速を1～100の整数で昇順に設定してください。");
  }
  return values;
}

// 調査は設定を作成しない。接続時だけ初回の標準値を保存する。
async function motorSettings(dir = path.join(os.homedir(), ".aidiy", "frontend_robo"), create=false,kind="piecar") {
  const fileName=kind==="tinybit" ? "tinybit_speed.json" : "piecar_speed.json";
  const defaults=(kind==="tinybit" ? vehicleBT : vehicleBT.piecar).defaultSpeeds;
  const file = path.join(dir, fileName);
  let raw, data;
  try {
    if(create) {
      await fs.mkdir(dir, {recursive:true, mode:0o700});
      try {
        await fs.writeFile(file, JSON.stringify(defaults,null,2)+"\n", {encoding:"utf8",flag:"wx",mode:0o600});
      } catch(e) { if(e.code!=="EEXIST") throw e; }
    }
    raw=await fs.readFile(file,"utf8");
    data=JSON.parse(raw.replace(/^\uFEFF/,""));
  } catch(e) {
    if(!create && e.code==="ENOENT") data={...defaults};
    else throw Error(fileName+" を読み込めません。形式と権限を確認してください。");
  }
  return {file,raw,data,values:motorValues(data,fileName)};
}

// 指令値の範囲は共通、調整値は車種別。通信中は値を変えず、次の接続時に読み直す。
async function readMotorPower(dir,kind="piecar",create=true) {
  const {values}=await motorSettings(dir,create,kind);
  return values.map(value=>String(value).padStart(2,"0"));
}
module.exports={readMotorPower,motorSettings,motorValues,speedNames};
