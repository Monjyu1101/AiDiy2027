"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const fs=require("node:fs/promises");
const os=require("node:os");
const vm=require("node:vm");
const logs=require("../protocol/robo_logs.js");
const save=require("./save-logs.cjs");
const entry=(event,level="INFO")=>({機器名:"車体",イベント:event,レベル:level,時刻:1.5,起動秒:1.5});

const remote = name => path.resolve(__dirname,"..",name,"aidiy_"+name,"remote");
const products = ["tinybit", "esp32dsp", "piecar"];

test("各機種が自分のログパネルと配布物だけを使い、通信処理を先に読み込む",async()=>{
  for(const name of products) {
    const dir = remote(name);
    const {配布物確認} = await import(pathToFileURL(path.join(dir,"scripts/verify-panel.mjs")));
    assert.equal(await 配布物確認(),true,name);
    const manifest = JSON.parse(await fs.readFile(path.join(dir,"build-manifest.json"),"utf8"));
    const vue = Object.keys(manifest).filter(file=>file.endsWith(".vue"));
    assert.ok(vue.includes("components/ログ/ログパネル.vue"));
    const templates = (await Promise.all(vue.map(file=>fs.readFile(path.join(dir,file),"utf8")))).join("\n");
    assert.match(templates,/<button [^>]*id="log-open"[^>]*:disabled=[^>]*>[^<]*ログを取得<\/button>/);
    assert.match(templates,/<dialog id="log-panel"[^>]*aria-labelledby="log-title"/);
    for(const id of ["open","panel","title","close","info","rows","debug","reload","save"])
      assert.equal(templates.split('id="log-'+id+'"').length,2,name+" "+id);
    const html=await fs.readFile(path.join(dir,"index.html"),"utf8");
    assert.ok(html.includes('href="view.css"'));
    const scripts=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
    const logs=scripts.indexOf("../../../protocol/robo_logs.js");
    assert.ok(logs>=0 && scripts.indexOf("view.js")>logs);
    const contents=await Promise.all(scripts.map(file=>fs.readFile(path.resolve(dir,file),"utf8")));
    new vm.Script(contents.join("\n;\n"),{filename:name});
  }
});

test("3 機種の保存ダイアログと JSONL 項目順、未許可ウィンドウと上書きの拒否",async t=>{
  const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"aidiy-device-logs-"));
  t.after(()=>fs.rm(tmp,{recursive:true,force:true}));
  for(const [kind,prefix] of [["tinybit","Tinybit"],["esp32dsp","ESP32DSP"],["piecar","PieCar"]]){
    let handle,focused=true,called=0;
    const filePath=path.join(tmp,prefix+".jsonl");
    save.install({kind,win:{isFocused:()=>focused},trusted:event=>event==="own",sdBusy:()=>false,
      ipcMain:{handle(key,fn){assert.equal(key,"robo:saveLogs");handle=fn;}},
      dialog:{async showSaveDialog(_,options){
        called++;
        assert.match(options.defaultPath,new RegExp("^"+prefix+"_\\d{14}\\.jsonl$"));
        return {filePath};
      }}});
    const rows=[entry("受信"),entry("測定","DEBUG")];
    await assert.rejects(handle("other",rows));
    focused=false;
    assert.equal(await handle("own",rows),"busy");
    focused=true;
    assert.equal(await handle("own",[entry("改行\n不可")]),"error");
    assert.equal(called,0);
    assert.equal(await handle("own",rows),"saved");
    assert.equal(await handle("own",[entry("別の記録")]),"exists");
    const content=await fs.readFile(filePath,"utf8");
    assert.ok(content.endsWith("\n"));
    assert.equal(content.trim().split("\n").length,2);
    assert.deepEqual(Object.keys(JSON.parse(content.split("\n")[0])).slice(0,4),["時刻","レベル","機器名","イベント"]);
    assert.deepEqual(content.trim().split("\n").map(JSON.parse),rows);
  }
});

for (const name of products) {
  test(name + " のログは切断後の応答を捨て、非表示の詳細も保存する", async () => {
    const {ログを作成, 表示対象} = require(path.join(remote(name), "components/ログ/ログ状態.mjs"));
    const pending = [], saved = [], busy = [], 表示 = {};
    const dialog = {open:false, showModal() {this.open=true;}, close() {this.open=false;}};
    const panel = ログを作成(表示, {
      validate:logs.jsonl, canRead:()=>true, request:()=>new Promise(ok=>pending.push(ok)),
      save:async rows=>{saved.push(rows);return "saved";}, busy:value=>busy.push(value), description:()=>"BT",
    });
    const event = {isTrusted:true};
    await panel.開く({isTrusted:false}, dialog);
    assert.equal(pending.length,0);
    const first=panel.開く(event,dialog);
    panel.切断();
    dialog.close();
    panel.閉じる();
    const second=panel.開く(event,dialog);
    pending[0]([entry("以前")]);await first;
    assert.equal(表示.行.length,0);
    const rows=[{...entry("警告","WARNING"),測定:{左:1.5},ライン:[0,1,null],距離:[12,35]},entry("詳細","DEBUG")];
    pending[1](rows);await second;
    assert.match(表示.案内,/2 件.*警告以上 1 件/);
    assert.equal(表示対象(表示).length,1);
    assert.match(表示対象(表示)[0].詳細,/測定 {"左":1.5}　ライン 01-　距離 \[12,35\]/);
    表示.詳細=true;
    assert.equal(表示対象(表示).length,2);
    表示.詳細=false;
    panel.切断();
    assert.equal(表示.再取得不可,true);
    await panel.保存(event);
    assert.deepEqual(saved,[rows]);
    assert.deepEqual(busy,[true,false,true,false]);
  });
}

test("小型機の日付・時差、破損・余分なページと上限の検査",async()=>{
  assert.equal(logs.local(1798190100123,540),"2026-12-25T18:15:00.123+09:00");
  assert.equal(logs.local(1798190100123,-210),"2026-12-25T05:45:00.123-03:30");
  assert.match(logs.local(2000,-720),/-12:00$/);
  assert.match(logs.local(2000,840),/\+14:00$/);
  assert.throws(()=>logs.local(2000,-721));
  assert.throws(()=>logs.local(2000,841));
  assert.throws(()=>logs.clock(new Date(NaN)));
  const record={...entry("追加項目"),0:"値",時刻:"2024-02-29T12:00:00.000+09:00"};
  const saved=logs.jsonl([record]);
  assert.match(saved,/^{"時刻":.*?,"レベル":"INFO","機器名":"車体","イベント":"追加項目","0":/);
  assert.deepEqual(JSON.parse(saved),record);
  for(const 時刻 of ["2026-02-29T13:00:00Z","2024-02-29T24:00:00Z","2024-02-29T03:00:00-12:01"])
    assert.throws(()=>logs.jsonl([{...record,時刻}]));
  for(const invalid of [{page:2,entries:[],next:null},{page:1,entries:[],next:2},
      {page:1,entries:[entry("a")],next:3},{page:1,entries:[entry("b","WARN")],next:null}]){
    await assert.rejects(logs.collect(async()=>invalid));
  }
  await assert.rejects(logs.collect(async page=>({page,entries:[entry("a")],next:page+1})),/ページ数/);
});
