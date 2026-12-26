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

test("PC共通設定を初回作成し、数値を01～100で渡す。利用者の変更は接続ごとに読む",async t=>{
  const dir=await configDir(t);
  assert.deepEqual(await readMotorPower(dir),["30","60","90"]);
  const file=path.join(dir,"piecar_speed.json");
  assert.deepEqual(JSON.parse(await fs.readFile(file,"utf8")),{"低速":30,"中速":60,"高速":90});
  const custom='\uFEFF{"低速":8,"中速":23,"高速":100}\r\n';
  await fs.writeFile(file,custom);
  assert.deepEqual(await readMotorPower(dir),["08","23","100"]);
  assert.equal(await fs.readFile(file,"utf8"),custom);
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
