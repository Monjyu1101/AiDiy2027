"use strict";
// check_idle_link.py 専用。接続先は同じ PC の模擬車体に固定し、操縦・更新命令は送らない。
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {setTimeout:wait}=require("node:timers/promises");
const {openTransport}=require("../aidiy_piecar/remote/transport.cjs");

async function check(port,cert,seconds,withLogs) {
  let reason, batches=0, slowest=0;
  const car=await openTransport({local:"127.0.0.1",remote:"127.0.0.1"},
    {port,ca:fs.readFileSync(cert),token:"a".repeat(43),camera:false,mic:false},
    message=>{reason=message;});
  const start=performance.now(), ranges=new Set();
  let last=start,longest=0,next=0;
  // 制御とは独立した 40 ms の観測用タイマー。遅れを測るだけで、接続期限の更新には使わない。
  const sampler=setInterval(()=>{
    const now=performance.now();
    longest=Math.max(longest,now-last);
    last=now;
  },40);
  function report(result="計測中") {
    const {delayed,...times}=car.syncTiming();
    console.log(JSON.stringify({結果:result,経過ms:Math.round(performance.now()-start),ログ取得:batches,
      最長ログ取得ms:slowest,PC監視最大間隔ms:Math.floor(Math.max(longest,performance.now()-last)),
      ...times,...(reason ? {切断理由:reason} : {})}));
  }
  let result="試験中断";
  try {
    while(performance.now()-start<seconds*1000) {
      assert.ok(!reason,reason);
      const state=car.status();
      assert.equal(state.mode,"mock");
      assert.equal(state.cameraOn,false);
      assert.equal(state.micOn,false);
      assert.ok(state.telemetry,"最新の車体状態を取得できません");
      assert.equal(state.motion,"停止");
      ranges.add(state.telemetry.距離);
      if(performance.now()-start>=next) {
        next+=20000;
        if(withLogs) {
          const before=performance.now();
          const rows=await car.getLogs();
          slowest=Math.max(slowest,Math.round(performance.now()-before));
          batches++;
          assert.equal(rows.length,512);
          assert.ok(rows.every(row=>row.取得番号===batches));
          assert.equal(car.syncTiming().ログ取得中,false);
        }
        report();
      }
      await wait(90);
    }
    assert.ok(!reason,reason);
    assert.ok(ranges.size>1,"測定値が更新されていません");
    result="完了";
  } finally {
    clearInterval(sampler);
    report(reason?"通信切断":result);
    car.close();
  }
}

check(Number(process.argv[2]),process.argv[3],Number(process.argv[4]),process.argv[5]==="logs").catch(error=>{
  console.error(error.message);
  process.exitCode=1;
});
