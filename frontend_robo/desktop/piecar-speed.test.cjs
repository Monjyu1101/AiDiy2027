const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {readMotorPower} = require("./piecar-speed.cjs");

async function configDir(t) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(),"PieCar 速度 "));
  t.after(()=>fs.rm(folder,{recursive:true,force:true}));
  return path.join(folder,"frontend_robo");
}

test("起動時の速度表示だけでは設定ファイルを作らない",async t=>{
  const dir=await configDir(t);
  for(const kind of ["tinybit","piecar"]) {
    assert.deepEqual(await readMotorPower(dir,kind,false),[kind==="tinybit" ? "10" : "25","40","80"]);
  }
  await assert.rejects(fs.stat(dir),{code:"ENOENT"});
});

test("PieCarの速度設定を初回作成し、数値を01～100で渡す。利用者の変更は接続ごとに読む",async t=>{
  const dir=await configDir(t);
  assert.deepEqual(await readMotorPower(dir),["25","40","80"]);
  const file=path.join(dir,"piecar_speed.json");
  assert.deepEqual(JSON.parse(await fs.readFile(file,"utf8")),{"低速":25,"中速":40,"高速":80});
  const custom='\uFEFF{"低速":8,"中速":23,"高速":100}\r\n';
  await fs.writeFile(file,custom);
  assert.deepEqual(await readMotorPower(dir),["08","23","100"]);
  assert.equal(await fs.readFile(file,"utf8"),custom);
});

test("Tiny:bit と PieCar で速度設定を分け、片方の調整や異常がもう一方に影響しない",async t=>{
  const dir=await configDir(t);
  assert.deepEqual(await readMotorPower(dir,"tinybit"),["10","40","80"]);
  const file=path.join(dir,"tinybit_speed.json");
  assert.deepEqual(await fs.readdir(dir),["tinybit_speed.json"]);
  await fs.writeFile(file,JSON.stringify({低速:9,中速:36,高速:100}));
  assert.deepEqual(await readMotorPower(dir,"tinybit"),["09","36","100"]);
  assert.deepEqual(await readMotorPower(dir),["25","40","80"]);
  await fs.writeFile(file,'{"低速":0}');
  await assert.rejects(readMotorPower(dir,"tinybit"),/tinybit_speed\.json/);
  assert.deepEqual(await readMotorPower(dir),["25","40","80"]);
  assert.equal(await fs.readFile(file,"utf8"),'{"低速":0}');
});

test("不正な速度設定は書き換えずに接続を止める",async t=>{
  const dir=await configDir(t);
  await fs.mkdir(dir);
  const file=path.join(dir,"piecar_speed.json");
  for(const [低速,中速,高速] of [[0,2,3],[1,2,101],[1,1,3],[1,3,2],["2",3,4],[1,2.5,3],[1,2]]) {
    const raw=JSON.stringify({低速,中速,高速});
    await fs.writeFile(file,raw);
    await assert.rejects(readMotorPower(dir),/1～100/);
    assert.equal(await fs.readFile(file,"utf8"),raw);
  }
  await fs.writeFile(file,"{");
  await assert.rejects(readMotorPower(dir),/読み込めません/);
});
