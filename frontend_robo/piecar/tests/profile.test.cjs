const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {randomBytes} = require("node:crypto");
const {ensureProfile, config} = require("../aidiy_piecar/remote/profile.cjs");

async function workspace(t) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "PieCar 設定 "));
  t.after(() => fs.rm(temp, {recursive:true, force:true}));
  const base = path.join(temp, "project");
  const dir = path.join(base, "_AIDIY", "aidiy_piecar");
  const auth = path.join(temp, ".aidiy", "frontend_robo");
  return {base, dir, auth, file:path.join(dir, "piecar_wifi.json")};
}

test("初回に _AIDIY/aidiy_piecar へ接続設定だけを生成し、接続時にも再作成できる", async t => {
  const {base, dir, auth, file} = await workspace(t);
  const settings = await ensureProfile(base);
  assert.deepEqual(settings, {
    name:"AiDiy PieCar Wi-Fi", address:"172.31.250.1", port:18473,
    certificate:"piecar-wifi-cert.pem", tokenFile:"piecar-wifi-token.txt",
  });
  assert.deepEqual(await fs.readdir(base), ["_AIDIY"]);
  assert.deepEqual(await fs.readdir(dir), ["piecar_wifi.json"]);
  const initial = await fs.readFile(file, "utf8");
  assert.deepEqual(JSON.parse(initial), settings);
  await fs.unlink(file);
  await assert.rejects(config(base,auth), /公開証明書とトークンが未配置/);
  assert.equal(await fs.readFile(file,"utf8"), initial);
});

test("セットアップ済みで車体未登録なら SD の登録方法を案内する", async t => {
  const {base, auth} = await workspace(t);
  await fs.mkdir(auth, {recursive:true});
  const token = randomBytes(32).toString("base64url");
  await fs.writeFile(path.join(auth, "piecar-wifi-token.pending"), token, {mode:0o600});
  await assert.rejects(config(base, auth), e =>
    /認証キーは準備済み.*SD書き込み.*2 台目/.test(e.message) && !e.message.includes(token));
});

test("接続設定はプロジェクト単位で保存し、認証ファイルは PC 側から再読込する", async t => {
  const {base, dir, auth, file} = await workspace(t);
  const initial = await ensureProfile(base);
  const custom = {...initial, name:"テスト用 PieCar", port:20000, certificate:"車体.pem", tokenFile:"専用.txt"};
  const saved = "\uFEFF" + JSON.stringify(custom) + "\r\n";
  await fs.writeFile(file, saved, "utf8");
  assert.deepEqual(await ensureProfile(base), custom);
  await fs.mkdir(auth,{recursive:true});
  await fs.writeFile(path.join(auth, custom.certificate), "test cert");
  await assert.rejects(config(base,auth), /Pi のトークンが未配置/);
  const token = randomBytes(32).toString("base64url");
  await fs.writeFile(path.join(auth, custom.tokenFile), token + "\n", {mode:0o600});
  const result = await config(base,auth);
  assert.ok(result.token === token);
  assert.equal(result.ca.toString(), "test cert");
  assert.equal(result.name, custom.name);
  assert.equal(result.port, 20000);
  assert.equal(await fs.readFile(file, "utf8"), saved);
  assert.deepEqual(await fs.readdir(dir), ["piecar_wifi.json"]);
  await fs.unlink(path.join(auth, custom.certificate));
  await assert.rejects(config(base,auth), /Pi の公開証明書が未配置/);
});

test("不正な既存設定は書き換えず、内容をエラーに出さない", async t => {
  const {base, auth, file} = await workspace(t);
  const initial = await ensureProfile(base);
  for (const input of ["{invalid-data", "null", JSON.stringify({...initial,address:"0.0.0.0"}),
      JSON.stringify({...initial,port:70000}), JSON.stringify({...initial,tokenFile:""})]) {
    await fs.writeFile(file, input, "utf8");
    await assert.rejects(config(base,auth), e => e.message.startsWith("piecar_wifi.json ") && !e.message.includes(input));
    assert.equal(await fs.readFile(file, "utf8"), input);
  }
});

test("親フォルダの同名ファイルを参照せず、機種別フォルダに初期設定を作る", async t => {
  const {base, dir, file} = await workspace(t);
  await fs.mkdir(base);
  const other = path.join(base, "piecar_wifi.json");
  await fs.writeFile(other, "not JSON");
  const current = await ensureProfile(base);
  assert.equal(current.name, "AiDiy PieCar Wi-Fi");
  assert.equal(current.certificate, "piecar-wifi-cert.pem");
  assert.equal(current.tokenFile, "piecar-wifi-token.txt");
  assert.deepEqual(JSON.parse(await fs.readFile(file, "utf8")), current);
  assert.deepEqual(await fs.readdir(dir), ["piecar_wifi.json"]);
  assert.equal(await fs.readFile(other, "utf8"), "not JSON");
});
