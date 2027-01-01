const {test} = require("node:test");
const assert = require("node:assert/strict");
const {hello, sample, capabilities, keys, btCommand, btForward, btMotion, driveGate} = require("./robo_vehicle_bt.js");

test("Tiny:bit の標準速度は 5/10/40/80。微速は全方向で 05",()=>{
  const powers=[10,40,80];
  for (const direction of Object.values(keys)) {
    const cmd=direction==="F" ? "F,05,05#" : direction+",05#";
    assert.equal(btCommand(direction,powers,0),cmd);
    assert.equal(btCommand(direction,powers,0,true,true),"STEP,"+cmd);
  }
  for(const [index,power] of powers.entries()){
    assert.equal(btCommand("F",powers,index+1),"F,"+power+","+power+"#");
    assert.equal(btCommand("F",powers,index+1,true),"F,05,05#");
    for(const dir of ["B","L","R","SL","SR"]){
      assert.equal(btCommand(dir,powers,index+1),dir+",10#");
      assert.equal(btCommand(dir,powers,index+1,true),dir+",05#");
    }
  }
  assert.equal(btCommand("F",[2,40,80],1,true),"F,02,02#");
  assert.equal(btForward(5,3),"F,05,03#");
  assert.equal(btCommand("F",[30,60,90],1,true),"F,05,05#");
});

test("PieCar は全方向の微速15、低速25、中速40、高速80。Tiny:bit の減速値とは独立",()=>{
  const tinybit=require("./robo_vehicle_bt.js"), {piecar}=tinybit;
  const powers=Object.values(piecar.defaultSpeeds);
  assert.deepEqual(powers,[25,40,80]);
  for (const [stage,power] of [15,25,40,80].entries()) {
    assert.equal(piecar.btCommand("F",powers,stage),`F,${power},${power}#`);
    for(const dir of ["B","L","R","SL","SR"]) {
      assert.equal(piecar.btCommand(dir,powers,stage),dir+(stage===0?",15#":",25#"));
      assert.equal(piecar.btCommand(dir,powers,stage,true),dir+",15#");
    }
  }
  for(const [age,limit,keep] of [[649,100,"KEEP#"],[650,25,"KEEP,25#"],[999,25,"KEEP,25#"],[1000,15,"KEEP,15#"]]) {
    assert.equal(piecar.videoLimit(age),limit);
    assert.equal(piecar.btKeep(limit),keep);
    assert.equal(piecar.btMotion(keep),true);
    if(limit<100) assert.equal(tinybit.btMotion(keep),false);
  }
  assert.equal(piecar.btCommand("F",[8,40,80],1,true),"F,08,08#");
  assert.throws(()=>piecar.btKeep(40));
});

test("停止後の押し直しだけを160ms待ち、接続時の停止・重複停止で待ちを延長しない",()=>{
  for (const stop of ["STOP#","END#"]) {
    let now=1;
    const gate=driveGate(()=>now);
    for (const cmd of ["?#","V4#","PING#","KEEP#",stop,new Uint8Array([0xf0])]) gate.written(cmd);
    assert.equal(gate.resting(),false);
    gate.written("F,30,60#");
    gate.written("KEEP#");
    assert.equal(gate.resting(),false);
    gate.written(stop);
    assert.equal(gate.resting(),true);
    now+=159;
    gate.written("PING#");
    gate.written(stop);
    assert.equal(gate.resting(),true);
    now++;
    assert.equal(gate.resting(),false);
    gate.written("SL,25#");
    gate.written(stop);
    assert.equal(gate.resting(),true);
  }
});

test("前進だけが選択速度を使い、後退・左右折・左右回転は低速で動く", () => {
  const powers = [25, 55, 85];
  for (const [key, direction] of Object.entries(keys)) {
    for (const [i, speed] of powers.entries()) {
      const expected = direction === "F" ? `F,${speed},${speed}#` : `${direction},25#`;
      assert.equal(btCommand(direction,powers,i+1), expected, key);
      assert.equal(btCommand(direction,powers,i+1,false,true), "STEP," + expected, key);
      assert.equal(btCommand(direction,powers,i+1,true), direction === "F" ? "F,05,05#" : `${direction},05#`, key);
    }
  }
  assert.equal(btCommand("F",[5,10,17],3,true), "F,05,05#");
  assert.equal(btCommand("B",[5,10,17],3,true), "B,05#");
});

test("前進の右輪と左輪は独立し、旧形式と範囲外を操縦指令として扱わない", () => {
  assert.equal(btForward(30,60), "F,30,60#");
  assert.equal(btForward(60,30,true), "STEP,F,60,30#");
  assert.equal(btForward(1,100), "F,01,100#");
  for (const bad of [0,-1,101,1.5,null,undefined,"30",NaN]) {
    assert.throws(() => btForward(bad,30));
    assert.throws(() => btForward(30,bad));
  }
  for (const command of ["F,30,60#", "STEP,F,100,100#", "B,01#", "R,30#", "STEP,SL,20#", "KEEP#", "KEEP,05#", "KEEP,10#"])
    assert.equal(btMotion(command), true, command);
  for (const command of ["R30#", "GA90#", "F,30#", "F,0,90#", "F,00,90#", "F,90,101#", "R,30,30#",
    "PING#", "STOP#", "END#", "KEEP,00#", "KEEP,40#", "KEEP,5#", "INIT#", "LOG,01,01#", null, ["F,30,60#"]])
    assert.equal(btMotion(command), false, String(command));
});

test("両機種の接続要求に同じ UTC 時刻と符号付き時差を付ける", () => {
  for (const [minutes, encoded] of [[540, "+540"], [-210, "-210"], [0, "+000"], [45, "+045"]]) {
    const clock = {getTime: () => 1798190100000, getTimezoneOffset: () => -minutes};
    assert.equal(hello(clock), "?1798190100000" + encoded + "#");
  }
  assert.deepEqual(capabilities, ["C3", "C4", "C5", "C6"]);
});

test("BT のセンサーは同じ並びで復元し、存在しないセンサーの値を作らない", () => {
  assert.deepEqual(sample("S,37.00,10,---,24#", 2),
    {type:"sample", distance:"37.00", lines:"10", temperature:24});
  assert.deepEqual(sample("S,37.00,10000,+00#", 5),
    {type:"sample", distance:"37.00", lines:"10000", sonar:{角度:0, 角度変更中:false, 近接:false}});
  assert.deepEqual(sample("S,--,--,---,-5#", 2),
    {type:"sample", distance:"--", lines:"--", temperature:-5});
  assert.deepEqual(sample("S,--,-----,***#", 5).sonar, {角度:null, 角度変更中:true, 近接:false});
  assert.deepEqual(sample("S,35.40,00000,~~~#", 5),{type:"sample",distance:"35.40",lines:"00000",
    sonar:{角度:null,角度変更中:true,操縦連動:true,近接:false}});
  assert.equal(sample("S,1.70,00000,~~~!#", 5).sonar.近接,true);
  assert.equal(sample("S,35.40,00000,???#", 5),null);
  assert.equal(sample("S,35.40,00,~~~#", 2),null);
  assert.deepEqual(sample("S,--,-----,???#", 5).sonar, {角度:null, 角度変更中:false, 近接:false});
  assert.deepEqual(sample("S,12.00,00-00,-30!#", 5).sonar, {角度:-30, 角度変更中:false, 近接:true});
  assert.equal(sample("S,500.00,01,---,-40#", 2).temperature, -40);
  assert.equal(sample("S,515.00,00000,+30#", 5).sonar.角度, 30);
});

test("旧センサー形式、点数違い、範囲外、壊れたフレームを破棄する", () => {
  for (const frame of ["S,37,1,0,24#", "S37.00,10000#", "S,37.00,10,---,24",
    "S,0.00,01,---,24#", "S,500.01,01,---,24#", "S,12.34,02,---,24#",
    "S,12.34,01,---,-41#", "S,12.34,01,---,126#", "S,37.00,01,---!,24#",
    "S,37.00,10000,+00#", "S,37.00,10,---,24#OK#", null]) {
    assert.equal(sample(frame, 2), null, String(frame));
  }
  for (const frame of ["S,37.00,10,---,24#", "S,515.01,00000,+00#", "S,12.00,00000,-31#", "S,12.00,00000,+31#", "S,12.00,00000,L31#", "S,12.00,00000,R31#",
    "S,12.00,00000,***#", "S,--,00000,+00!#", "S,100.00,00000,+00!!#"]) {
    assert.equal(sample(frame, 5), null, frame);
  }
});
