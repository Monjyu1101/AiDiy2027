"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const fs=require("node:fs/promises");
const os=require("node:os");
const vm=require("node:vm");
const logs=require("../protocol/robo_logs.js");
const save=require("./save-logs.cjs");
const entry=(event,level="INFO")=>({機器名:"車体",イベント:event,レベル:level,時刻:1.5,起動秒:1.5});

test("3 機種のリモコン実ファイルにログの操作が一つずつあり、共通処理を先に読み込む",async()=>{
  for(const name of ["tinybit","esp32dsp","piecar"]){
    const dir=path.resolve(__dirname,"..",name,"aidiy_"+name,"remote");
    const html=await fs.readFile(path.join(dir,"index.html"),"utf8");
    assert.match(html,/<button [^>]*id="log-open"[^>]*\bdisabled\b[^>]*>[^<]*ログを取得<\/button>/);
    assert.match(html,/<dialog id="log-panel" aria-labelledby="log-title">/);
    for(const id of ["open","panel","title","close","info","rows","debug","reload","save"])
      assert.equal(html.split('id="log-'+id+'"').length,2,name+" "+id);
    assert.ok(html.includes('href="../../../desktop/log-panel.css"'));
    const scripts=[...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
    const panel=scripts.indexOf("../../../desktop/log-panel.js"),logs=scripts.indexOf("../../../protocol/robo_logs.js");
    assert.ok(logs>=0 && panel>logs && scripts.indexOf(name==="piecar"?"page.js":"remote.js")>panel);
    const contents=await Promise.all(scripts.map(file=>fs.readFile(path.resolve(dir,file),"utf8")));
    // ブラウザーの通常スクリプトは同じグローバル字句環境を共有する。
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

test("取得中の切断、再接続、詳細の表示切替、遅れた前回の受信と保存対象を分離",async()=>{
  const nodes=new Map(),pending=[],saved=[],busy=[];
  function make(){
    return Object.assign(new EventTarget(),{children:[],append(...items){this.children.push(...items)},
      replaceChildren(...items){this.children=items},close(){this.open=false;this.dispatchEvent(new Event("close"))},
      showModal(){this.open=true}});
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,make());return nodes.get(id)};
  const context={RoboLogs:logs,document:{createElement:make}};
  vm.runInNewContext(await fs.readFile(path.join(__dirname,"log-panel.js"),"utf8"),context);
  const panel=context.setupRoboLogPanel({get,canRead:()=>true,request:()=>new Promise(ok=>pending.push(ok)),
    save:async rows=>{saved.push(rows);return "saved"},busy:value=>busy.push(value),description:()=>"BT"});
  const click=id=>get(id).onclick({isTrusted:true});
  await get("log-open").onclick({isTrusted:false});
  assert.equal(pending.length,0);
  const first=click("log-open");
  panel.disconnect();
  await click("log-close");
  const second=click("log-open");
  pending[0]([entry("以前")]);await first;
  assert.equal(get("log-rows").children.length,0);
  const rows=[{...entry("警告","WARNING"),測定:{左:1.5},ライン:[0,1,null],距離:[12,35]},entry("詳細","DEBUG")];
  pending[1](rows);await second;
  assert.match(get("log-info").textContent,/2 件.*警告以上 1 件/);
  assert.equal(get("log-rows").children.length,1);
  assert.match(get("log-rows").children[0].children[3].children[0].textContent,/測定 {"左":1.5}　ライン 01-　距離 \[12,35\]/);
  get("log-debug").checked=true;get("log-debug").onchange();
  assert.equal(get("log-rows").children.length,2);
  get("log-debug").checked=false;get("log-debug").onchange();
  panel.disconnect();
  assert.equal(get("log-reload").disabled,true);
  await click("log-save");
  assert.deepEqual(saved,[rows]);
  assert.deepEqual(busy,[true,false,true,false]);
});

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
