const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {randomBytes} = require("node:crypto");
const {ensureProfile, config} = require("../aidiy_piecar_direct/remote/profile.cjs");

async function workspace(t) {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), "PieCar 設定 "));
  t.after(() => fs.rm(temp, {recursive:true, force:true}));
  const base = path.join(temp, ".aidiy");
  const dir = path.join(base, "frontend_robo");
  return {base, dir, file:path.join(dir, "piecar_direct.json")};
}

test("初回に frontend_robo 配下へ接続設定だけを生成し、接続時にも再作成できる", async t => {
  const {base, dir, file} = await workspace(t);
  const settings = await ensureProfile(base);
  assert.deepEqual(settings, {
    name:"AiDiy PieCar Wi-Fi", address:"172.31.250.1", port:18473,
    certificate:"piecar-direct-cert.pem", tokenFile:"piecar-direct-token.txt",
  });
  assert.deepEqual(await fs.readdir(base), ["frontend_robo"]);
  assert.deepEqual(await fs.readdir(dir), ["piecar_direct.json"]);
  const initial = await fs.readFile(file, "utf8");
  assert.deepEqual(JSON.parse(initial), settings);
  await fs.unlink(file);
  await assert.rejects(config(base), /公開証明書とトークンが未配置/);
  assert.equal(await fs.readFile(file,"utf8"), initial);
});

test("既存の機器名やファイル指定を維持し、設定フォルダ基準で認証ファイルを再読込する", async t => {
  const {base, dir, file} = await workspace(t);
  const initial = await ensureProfile(base);
  const custom = {...initial, name:"テスト用 PieCar", port:20000, certificate:"車体.pem", tokenFile:"専用.txt"};
  const saved = "\uFEFF" + JSON.stringify(custom) + "\r\n";
  await fs.writeFile(file, saved, "utf8");
  assert.deepEqual(await ensureProfile(base), custom);
  await fs.writeFile(path.join(dir, custom.certificate), "test cert");
  await assert.rejects(config(base), /Pi のトークンが未配置/);
  const token = randomBytes(32).toString("base64url");
  await fs.writeFile(path.join(dir, custom.tokenFile), token + "\n", {mode:0o600});
  const result = await config(base);
  assert.ok(result.token === token);
  assert.equal(result.ca.toString(), "test cert");
  assert.equal(result.name, custom.name);
  assert.equal(result.port, 20000);
  assert.equal(await fs.readFile(file, "utf8"), saved);
  await fs.unlink(path.join(dir, custom.certificate));
  await assert.rejects(config(base), /Pi の公開証明書が未配置/);
});

test("不正な既存設定は書き換えず、内容をエラーに出さない", async t => {
  const {base, file} = await workspace(t);
  const initial = await ensureProfile(base);
  for (const input of ["{invalid-data", "null", JSON.stringify({...initial,address:"0.0.0.0"}),
      JSON.stringify({...initial,port:70000}), JSON.stringify({...initial,tokenFile:""})]) {
    await fs.writeFile(file, input, "utf8");
    await assert.rejects(config(base), e => e.message.startsWith("piecar_direct.json ") && !e.message.includes(input));
    assert.equal(await fs.readFile(file, "utf8"), input);
  }
});

test("旧配置は認証ファイルの参照先を維持し、既存のファイルや余分な項目を複製しない", async t => {
  const {base, dir, file} = await workspace(t);
  await fs.mkdir(base);
  const legacy = path.join(base,"piecar_direct.json");
  const saved = JSON.stringify({name:"登録済み", address:"172.31.250.1",
    certificate:"cert.pem", tokenFile:"sub/token.txt", unrelated:"ignored"});
  await fs.writeFile(legacy, saved);
  await ensureProfile(base);
  const current = JSON.parse(await fs.readFile(file, "utf8"));
  assert.equal(current.name, "登録済み");
  assert.equal(current.certificate, path.join(base, "cert.pem"));
  assert.equal(current.tokenFile, path.join(base, "sub", "token.txt"));
  assert.equal(current.unrelated, undefined);
  assert.deepEqual(await fs.readdir(dir), ["piecar_direct.json"]);
  assert.equal(await fs.readFile(legacy, "utf8"), saved);
  await fs.writeFile(legacy, "{}");
  assert.deepEqual(await ensureProfile(base), current);
});
