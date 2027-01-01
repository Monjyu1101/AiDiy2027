"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {isIPv4} = require("node:net");

const project = path.resolve(__dirname, "../../../..");
const credentials = path.join(os.homedir(), ".aidiy", "frontend_robo");
const filename = "piecar_wifi.json";
const defaults = {
  name: "AiDiy PieCar Wi-Fi", address: "172.31.250.1", port: 18473,
  certificate: "piecar-wifi-cert.pem", tokenFile: "piecar-wifi-token.txt",
};

async function readSettings(file) {
  let settings;
  try {
    settings = JSON.parse((await fs.readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw Error(filename + " を読み込めません。形式と読み取り権限を確認してください。");
  }
  const {name, address, port = 18473, certificate, tokenFile} = settings ?? {};
  const oct = String(address).split(".").map(Number);
  if (typeof name !== "string" || !name.trim() || /[\x00-\x1f\x7f]/.test(name) || name.length > 64 ||
      !isIPv4(address) || !(oct[0] === 10 || (oct[0] === 172 && oct[1] >= 16 && oct[1] <= 31) ||
      (oct[0] === 192 && oct[1] === 168)) || !Number.isInteger(port) || port < 1024 || port > 65535 ||
      ![certificate, tokenFile].every(value => typeof value === "string" && value.trim() && !value.includes("\0"))) {
    throw Error(filename + " の内容を確認してください。");
  }
  return {name, address, port, certificate, tokenFile};
}

async function ensureProfile(base = project) {
  const dir = path.join(base, "_AIDIY", "aidiy_piecar");
  const file = path.join(dir, filename);
  const existing = await readSettings(file);
  if (existing) return existing;

  try {
    await fs.mkdir(dir, {recursive:true, mode:0o700});
    await fs.writeFile(file, JSON.stringify(defaults, null, 2) + "\n", {encoding:"utf8", flag:"wx", mode:0o600});
  } catch (error) {
    if (error.code === "EEXIST") {
      const other = await readSettings(file);
      if (other) return other;
    }
    throw Error("_AIDIY/aidiy_piecar に接続設定を作成できません。書き込み権限を確認してください。");
  }
  return {...defaults};
}

// 接続先はプロジェクト単位。証明書とトークンの相対パスは操作 PC の認証情報フォルダを基準にする。
async function config(base = project, dir = credentials) {
  const {name, address, port, certificate, tokenFile} = await ensureProfile(base);
  const read = async file => {
    try { return await fs.readFile(path.resolve(dir, file)); }
    catch (error) {
      if (error.code === "ENOENT") return null;
      throw Error("Pi の認証ファイルを読み込めません。ファイルと読み取り権限を確認してください。");
    }
  };
  const [ca, data] = await Promise.all([read(certificate), read(tokenFile)]);
  if (!ca || !data) {
    if (!ca && !data && certificate === defaults.certificate && tokenFile === defaults.tokenFile) {
      const pending = await fs.lstat(path.join(dir, "piecar-wifi-token.pending")).catch(() => null);
      if (pending?.isFile()) {
        throw Error("PC の認証キーは準備済みです。新しい SD は「SD書き込み」、設定済みの SD は「使い方」の「2 台目の PC」で車体に登録してください。");
      }
    }
    const missing = !ca && !data ? "公開証明書とトークン" : !ca ? "公開証明書" : "トークン";
    throw Error("Pi の" + missing + "が未配置です。「使い方」を確認してください。");
  }
  const token = data.toString("utf8").trim();
  if (!ca.length) throw Error("Pi の公開証明書が空です。");
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(token)) throw Error("Pi と同じ専用トークンを確認してください。");
  return {name, address, port, ca, token};
}

// 登録済み PC であることを BT 接続ごとに証明する。認証情報はメインプロセスに留める。
function bluetoothProof(token, challenge) {
  const {createHash,createHmac}=require("node:crypto");
  if (!(challenge instanceof Uint8Array) || challenge.length!==16) throw Error("BT 認証の形式が不正です");
  const key=createHash("sha256").update(token).digest();
  return createHmac("sha256",key).update("AiDiy PieCar BT/1\0").update(challenge).digest().subarray(0,16);
}
module.exports = {ensureProfile, config, bluetoothProof};
