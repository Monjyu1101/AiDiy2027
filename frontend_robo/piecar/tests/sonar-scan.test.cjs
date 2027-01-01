"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {scanAngles,scanSonar}=require("../aidiy_piecar/remote/sonar-scan.cjs");
const sonar=require("../assets/piecar-sonar.js");

test("リモコンの左右ボタンは車体が返した角度から10度ずつ、端は±30度で止まる",()=>{
  const buttons=new Map(),sent=[];
  const doc={getElementById(id) {
    if(!buttons.has(id)) buttons.set(id,{addEventListener(name,listener){this[name]=listener;}});
    return buttons.get(id);
  }};
  let state;
  sonar.bind(doc,()=>state,command=>sent.push(command));
  function click(angle,button,moving=false) {
    state={角度:angle,角度変更中:moving};
    sonar.render(doc,angle,moving,true);
    buttons.get("sonar-"+button).click({isTrusted:true});
  }
  click(0,"left"); click(-10,"left"); click(-25,"left"); click(-30,"left");
  assert.equal(buttons.get("sonar-left").disabled,true);
  click(-30,"home"); click(0,"right"); click(10,"right"); click(25,"right"); click(30,"right");
  assert.equal(buttons.get("sonar-right").disabled,true);
  click(20,"right",true); click(null,"left");
  assert.deepEqual(sent,[-10,-20,-30,0,10,20,30].map(角度=>({命令:"角度を指定",角度})));
});

const full={開始角度:-30,終了角度:30,刻み幅:5};
function fixture(change=()=>{}) {
  let time=0,position=0,started=0,enabled=true;
  const commands=[];
  const state={motion:"停止",telemetry:{方向:"停止",左輪出力率:0,右輪出力率:0,角度:0,
    角度変更中:false,距離:123,経過時間:0,映像確認:true}};
  const control={
    status:()=>state,
    measuredAfter:at=>time-state.telemetry.経過時間>at,
    observe({指示}) {
      assert.ok(指示);return {実行:async cmd=>{
        assert.equal(cmd.命令,"角度を指定");
        assert.ok(enabled);
        commands.push(cmd.角度);
        position=cmd.角度;started=time;
        return true;
      }};
    },
  };
  const options={control,active:()=>enabled,plan:full,clock:()=>time,wait:async ms=>{
    time+=ms;
    const moving=time-started<450;
    // サーボ移動中と変更直後の古い応答を使用してはいけない。
    state.telemetry={...state.telemetry,角度:moving ? null : position,角度変更中:moving,
      距離:time-started<525 ? 501 : 60+position,経過時間:time-started<525 ? 600 : 10};
    change(state,position,time,()=>{enabled=false;});
  }};
  return {commands,state,run:(plan=full)=>scanSonar({...options,plan})};
}

test("ソナーは左右30度まで1度単位、5度刻みは13方向。割り切れない角度、点数超過や無効値を拒否",()=>{
  assert.deepEqual(scanAngles(full),[-30,-25,-20,-15,-10,-5,0,5,10,15,20,25,30]);
  assert.deepEqual(scanAngles({...full,刻み幅:60}),[-30,30]);
  assert.equal(scanAngles({開始角度:-27,終了角度:27,刻み幅:3}).length,19);
  assert.equal(scanAngles({開始角度:0,終了角度:0,刻み幅:61}),null);
  assert.deepEqual(scanAngles({開始角度:5,終了角度:-1,刻み幅:2}),[5,3,1,-1]);
  assert.deepEqual(scanAngles({開始角度:17,終了角度:17,刻み幅:1}),[17]);
  for(const edit of [{開始角度:-31},{終了角度:31},{刻み幅:0},{刻み幅:1},{刻み幅:7},{刻み幅:2.5},{終了角度:"30"},{刻み幅:true}])
    assert.equal(scanAngles({...full,...edit}),null);
});
test("測距完了の角度と新しい距離だけを返す。13方向の後は正面の測距まで待つ",async()=>{
  const f=fixture();
  const result=await f.run();
  assert.deepEqual(f.commands,[...scanAngles(full),0]);
  assert.deepEqual(result,{角度:0,距離:60,測定:scanAngles(full).map(角度=>({角度,距離:60+角度}))});
});
test("測距中の映像遅延は同じ点で待ち、復帰後の距離だけを使う。映像が戻らなければ進めない",async()=>{
  const target={開始角度:10,終了角度:10,刻み幅:1};
  const delayed=fixture((s,angle,time)=>{
    if(angle!==10) return;
    s.telemetry.映像確認=time>=840;
    if(!s.telemetry.映像確認) s.telemetry.距離=13;
  });
  assert.deepEqual(await delayed.run(target),{角度:0,距離:60,測定:[{角度:10,距離:70}]});
  assert.deepEqual(delayed.commands,[10,0]);
  const stale=fixture(s=>{s.telemetry.映像確認=false;});
  assert.equal(await stale.run(),null);
  assert.deepEqual(stale.commands,[-30]);
  const unsafe=fixture((s,_angle,time)=>{
    s.telemetry.映像確認=time>=700;
    s.telemetry.左輪出力率=time===140 ? 5 : 0;
  });
  assert.equal(await unsafe.run(),null);
  assert.deepEqual(unsafe.commands,[-30]);
  const blind=fixture();
  blind.state.telemetry.映像確認=false;
  assert.equal(await blind.run(),null);
  assert.deepEqual(blind.commands,[]);
});
test("測れない点を前回の距離で埋めない。移動中と停止操作後は次を指令しない",async()=>{
  const gap=fixture((s,angle)=>{if(angle===5)s.telemetry.距離=null;});
  assert.deepEqual(await gap.run({開始角度:5,終了角度:5,刻み幅:1}),
    {角度:0,距離:60,測定:[{角度:5,距離:null}]});
  const cancelled=fixture((_s,angle,_t,stop)=>{if(angle===-25)stop();});
  assert.equal(await cancelled.run(),null);
  assert.deepEqual(cancelled.commands,[-30,-25]);
  const moving=fixture();
  moving.state.telemetry.左輪出力率=5;
  assert.equal(await moving.run(),null);
  assert.deepEqual(moving.commands,[]);
});
