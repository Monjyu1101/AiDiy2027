"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {isIPv4} = require("node:net");

const root = path.join(os.homedir(), ".aidiy");
const filename = "piecar_direct.json";
const defaults = {
  name: "AiDiy PieCar Wi-Fi", address: "172.31.250.1", port: 18473,
  certificate: "piecar-direct-cert.pem", tokenFile: "piecar-direct-token.txt",
};

async function readSettings(file) {
  let settings;
  try {
    settings = JSON.parse((await fs.readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw Error("piecar_direct.json を読み込めません。形式と読み取り権限を確認してください。");
  }
  const {name, address, port = 18473, certificate, tokenFile} = settings ?? {};
  const oct = String(address).split(".").map(Number);
  if (typeof name !== "string" || !name.trim() || /[\x00-\x1f\x7f]/.test(name) || name.length > 64 ||
      !isIPv4(address) || !(oct[0] === 10 || (oct[0] === 172 && oct[1] >= 16 && oct[1] <= 31) ||
      (oct[0] === 192 && oct[1] === 168)) || !Number.isInteger(port) || port < 1024 || port > 65535 ||
      ![certificate, tokenFile].every(value => typeof value === "string" && value.trim() && !value.includes("\0"))) {
    throw Error("piecar_direct.json の内容を確認してください。");
  }
  return {name, address, port, certificate, tokenFile};
}

async function ensureProfile(base = root) {
  const dir = path.join(base, "frontend_robo");
  const file = path.join(dir, filename);
  const existing = await readSettings(file);
  if (existing) return existing;

  // 旧配置の設定があるときは参照先だけを引き継ぐ。認証ファイルは移動・複製しない。
  const previous = await readSettings(path.join(base, filename));
  const settings = previous ? {
    ...previous,
    certificate: path.resolve(base, previous.certificate),
    tokenFile: path.resolve(base, previous.tokenFile),
  } : defaults;
  try {
    await fs.mkdir(dir, {recursive:true, mode:0o700});
    await fs.writeFile(file, JSON.stringify(settings, null, 2) + "\n", {encoding:"utf8", flag:"wx", mode:0o600});
  } catch (error) {
    if (error.code === "EEXIST") {
      const other = await readSettings(file);
      if (other) return other;
    }
    throw Error(".aidiy\\frontend_robo に接続設定を作成できません。書き込み権限を確認してください。");
  }
  return settings;
}

async function config(base = root) {
  const {name, address, port, certificate, tokenFile} = await ensureProfile(base);
  const dir = path.join(base, "frontend_robo");
  const read = async file => {
    try { return await fs.readFile(path.resolve(dir, file)); }
    catch (error) {
      if (error.code === "ENOENT") return null;
      throw Error("Pi の認証ファイルを読み込めません。ファイルと読み取り権限を確認してください。");
    }
  };
  const [ca, data] = await Promise.all([read(certificate), read(tokenFile)]);
  if (!ca || !data) {
    const missing = !ca && !data ? "公開証明書とトークン" : !ca ? "公開証明書" : "トークン";
    throw Error("Pi の" + missing + "が未配置です。「使い方」を確認してください。");
  }
  const token = data.toString("utf8").trim();
  if (!ca.length) throw Error("Pi の公開証明書が空です。");
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(token)) throw Error("Pi と同じ専用トークンを確認してください。");
  return {name, address, port, ca, token};
}

module.exports = {ensureProfile, config};
