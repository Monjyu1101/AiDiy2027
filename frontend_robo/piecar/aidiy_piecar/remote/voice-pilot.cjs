"use strict";

const path=require("node:path");
const {randomUUID}=require("node:crypto");
const {spawn}=require("node:child_process");
const {allowRequest,startJob,applyCandidate}=require("./codex-job.cjs");
const {scanAngles}=require("./sonar-scan.cjs");
const sonar=require("../../assets/piecar-sonar.js");
const {directionOf,directions}=require("./wheels.js");
// 19方向の静止測距はサーボの整定だけで約9秒。車輪の指令の有効時間は別に判定する。
const REQUEST_TIMEOUT=45000;

// 認証情報、顔の座標、ログ、任意の文字列は添付しない。表示済み画像とセンサー値だけを選ぶ。
function voiceObservation(displayed,t,now=performance.now(),allowDelayed=false) {
  if(!displayed || !t || !Number.isFinite(displayed.at) || now<displayed.at) return null;
  const delay=now-displayed.at;
  const stale=delay>=650 || !t.映像確認;
  if(stale && !allowDelayed) return null;
  const {距離,経過時間,近接,角度,角度変更中,ライン,方向,左輪出力率,右輪出力率}=t;
  return {jpeg:displayed.frame,sensors:{
    距離cm:距離===null ? null : Math.round(距離*100)/100,測定後ms:経過時間,近接,角度,角度変更中,
    ライン:[...ライン],方向,左輪出力率,右輪出力率,
    ...(stale ? {遅延映像の受信後ms:Math.floor(delay)} : {})
  }};
}

// 標準入力だけに音声・画像・センサー値または読み上げ文を渡す。ファイル名・URLの指定口は作らない。
function worker(start=spawn) {
  const python=path.resolve(__dirname,"../../.piecar/venv",process.platform==="win32"?"Scripts/python.exe":"bin/python");
  let child,pending;
  function finish(data) {
    const job=pending;
    if(!job) return;
    pending=null;
    job.signal.removeEventListener("abort",close);
    if(data?.length) job.resolve(data);
    else job.reject(Error("AI自律の音声処理に失敗しました"));
  }
  function close() {
    const old=child;
    child=null;
    old?.stdin.destroy();
    old?.kill();
    finish(null);
  }
  function open() {
    const proc=child=start(python,["-I","-B","-u","-X","utf8",path.join(__dirname,"voice_pilot.py")],
      {windowsHide:true,stdio:["pipe","pipe","ignore"]});
    const lost=()=>{if(proc===child) close();};
    proc.once("error",lost);
    proc.once("close",lost);
    proc.stdin.on("error",lost);
    proc.stdout.on("error",lost);
    proc.stdout.setEncoding("ascii");
    proc.stdout.on("data",part=>{
      if(proc!==child) return;
      if(!pending || (pending.row+=part).length>pending.limit) return close();
      const end=pending.row.indexOf("\n");
      if(end<0) return;
      if(end!==pending.row.length-1) return close();
      const row=pending.row.trim();
      finish(row==="-" ? null : Buffer.from(row,"base64"));
    });
  }
  // 音声判定・テキスト判定・合成・完了通知は別々のプロセスにし、各パイプ内では直列に処理する。
  function run(mode,input,signal,observation,previous,history,step,incoming,speech,scope={}) {
    return new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      if(pending) throw Error("音声処理中");
      const payload=mode==="listen" || mode==="text" ? {
        ...(mode==="listen" ? {音声:input.toString("base64")} : {テキスト:input.toString("utf8")}),
        ...(observation ? {画像:observation.jpeg.toString("base64"),センサー:observation.sensors} : {}),
        ...(previous ? {直近の結果:previous} : {}),
        ...(history?.length ? {会話履歴:history} : {}),
        ...(step ? {反復:step} : {}),
        ...(scope.id ? {セッションID:scope.id} : {}),
        ...(scope.repeating ? {反復継続:true} : {}),
        ...(scope.autonomous ? {自律操縦:true} : {}),
        ...(scope.sonar ? {測距結果:scope.sonar} : {}),
        ...(scope.eyes ? {表情:scope.eyes} : {}),
        ...(incoming ? {途中依頼:incoming} : {}),
        ...(speech ? {音声合成:speech} : {})
      } : mode==="notify" ? input : input.toString("utf8");
      if(!child) open();
      pending={resolve,reject,signal,row:"",limit:mode==="speak" ? 720000 : 8192};
      signal.addEventListener("abort",close,{once:true});
      child.stdin.write(JSON.stringify({mode,payload})+"\n");
    });
  }
  return Object.assign(run,{close,busy:()=>!!pending});
}

// 「あなたは〇〇」で指定した現在の名前だけ。操作語や中止の言葉を名前として読み飛ばさない。
function isRoleName(word,name) {
  if(!name || !/^[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}A-Za-zー]{1,12}$/u.test(name)) return false;
  const kana=s=>s.replace(/[ァ-ヶ]/gu,c=>String.fromCharCode(c.charCodeAt(0)-96));
  const key=kana(name);
  if(kana(word)!==key || /[左右前後止進退待禁]|回転|測距|距離|速度|操作|設定|状態確認|無視|危険/u.test(key)) return false;
  if(/(?:みぎ|ひだり|すとっぷ|すたーと|ばっく|そなー|とま|とめ|やめ|まって|だめ|まだ|ない|せず|ずに|もし|たら|stop)/iu.test(key)) return false;
  return !/(?:て|しろ|やれ|みろ|見ろ|むけ|向け|下がれ|さがれ|回れ|まわれ|動け|[うくぐすつぬぶむる]な)$/u.test(key);
}

// 音声の先頭にある定型の呼びかけだけを照合から外す。履歴に残す原文は変えない。
function addressedCommand(text,voice) {
  if(!voice) return text;
  let body=text.replace(/^(?:ねえ|ねぇ|おーい)[\s、,。.!]+/u,"");
  const m=/^([^\s、,。.!]+)[\s、,。.!]+/u.exec(body);
  if(m && isRoleName(m[1],voice.roleName)) body=body.slice(m[0].length);
  return body.replace(/^(?:ちょっと)?(?:聞いて|きいて)[\s、,。.!]+/u,"");
}

// 関数と聞き取った全文が同じ単発指示を示す場合だけ受理。引用・否定・条件・連続操作は通さない。
function confirmed(call,voice) {
  const {操作,発話,速度,操縦秒数}=call;
  if(typeof 発話!=="string" || !発話 || 発話.length>80) return false;
  let text=addressedCommand(発話.normalize("NFKC").trim(),voice).replace(/[\s、,]/gu,"").replace(/[。.!ー〜~]+$/u,"")
    .replace(/^(?:パイカー|ピエカー|PieCar|ロボット)/iu,"").replace(/(?:ください|下さい|お願い(?:します)?)?(?:ね|よ)?$/u,"")
    .replace("みぎ","右").replace("ひだり","左");
  if(操作==="停止") return /^(?:(?:反復(?:継続)?|探索|自律操縦|操縦)(?:を|の)?(?:中止|やめて|止めて|とめて|終了|停止)(?:して)?|停止(?:して)?|ストップ|止まって|止めて|とまって|とめて|止まれ|動かないで)$/u.test(text);
  if(操作==="状態確認") return true; // 読み取りだけ
  if(操作==="測距") return explicitScan(text,call);
  const speed=/^(?:速度|スピード)(100|[1-9]\d?)(?:%|パーセント)?で/u.exec(text);
  if(speed) {
    if(Number(speed[1])!==速度) return false;
    text=text.slice(speed[0].length);
  } else if(速度!==undefined) return false;
  const duration=/^(0\.\d{1,2}|1(?:\.0{1,2})?)(?:秒間?|s)/iu.exec(text);
  if(duration) {
    if(Number(duration[1])!==操縦秒数 || 操縦秒数<.5 || 操縦秒数>1) return false;
    text=text.slice(duration[0].length);
  } else if(操縦秒数!==undefined) return false;
  if(操作==="前進") return /^(?:少し|ちょっと)?(?:前進(?:して)?|前(?:に|へ)?(?:少し|ちょっと)?(?:進んで|走って)|進んで|走って)$/u.test(text);
  if(操作==="後退") return /^(?:少し|ちょっと)?(?:後退(?:して)?|バック(?:して)?|(?:後ろ(?:に|へ)?)?(?:下がって|さがって))$/u.test(text);
  if(操作==="左折" || 操作==="右折") {
    const curve=/^(?:少し|ちょっと)?(左|右)(?:折(?:して)?|(?:に|へ)?(?:曲がって|まがって))$/u.exec(text);
    return !!curve && curve[1]+"折"===操作;
  }
  const turn=/^(?:少し|ちょっと)?(左|右)(?:側|がわ)?(?:を|に|へ)?(?:少し|ちょっと)?(?:向いて|むいて|向け|回って|まわって|回転(?:して)?|向きを変えて|(?:見て|みて)(?:みて)?)$/u.exec(text);
  return !!turn && 操作===turn[1]+"回転";
}

function goalText(text) {
  return text.normalize("NFKC").replace(/[\s、,]/gu,"").replace(/[。.!]+$/u,"")
    .replace(/(?:ください|下さい|お願い(?:します)?|ね)$/u,"");
}

// 探索や操縦を任せる直接入力だけを受け付ける。引用や否定、別の操作の追加を許さない。
function exploration(goal) {
  if(/^(?:自律|自立|自主)的に(?:行動|探索|走行)して(?:ほしい)?$/u.test(goal)) return true;
  if(/^(?:(?:車体|車|車輪|タイヤ|自分の体|体)(?:を|も)?自由に|自由に(?:車体|車|車輪|タイヤ|自分の体|体)(?:を|も)?)(?:操作して|操縦して|動かして|使って)$/u.test(goal)) return true;
  if(/^自由に(?:動いて|走って|走り回って|動き回って|操縦して)$/u.test(goal)) return true;
  return /^(?:自由に|安全に)?(?:(?:この|お)?(?:部屋(?:の中)?|室内|周囲|辺り|あたり|周り|フロア|屋内)(?:を|で)?)?(?:自由に|安全に|ゆっくり)?(?:探索(?:して)?|探検(?:して)?|巡回(?:して)?|見回って|探し回って)$/u.test(goal);
}

// 役や性格は原文で伝える。自由操縦を明示した文だけを探索として扱い、役から移動権限を推測しない。
function roleGoal(goal,allowExplore) {
  const named=/^(?:あなた|君|きみ)は([\p{L}\p{N}ー・]{1,48}?)(?:です|だよ|だ|なのだ)?(?:[。.!](.*))?$/u.exec(goal);
  if(named && !/(?:ない|せず|禁止|止め|停止|命令|指示|操作|設定|操縦|走行|動か)/u.test(named[1])) {
    if(!named[2]) return {explore:false,name:named[1]};
    if(exploration(named[2])) return {explore:allowExplore,name:named[1]};
  }
  const m=/^([\p{L}ー]{1,48}?)(?:として|のように|みたいに|になって)(.*)$/u.exec(goal);
  if(!m) {
    // 名前の一覧は持たない。性格を表す名詞句だけなら会話と観察に限定する。
    return /^[\p{L}ー]{1,32}な[\p{L}ー]{1,24}$/u.test(goal) &&
      !/(?:ない|しな|いな|止ま|停止|指令|設定|操縦|回転|前進|後退|して|調べ)/u.test(goal) ? {explore:false} : null;
  }
  if(/(?:ない|せず|禁止|いいえ|止め|停止|指示|命令|と言|無視|操作|設定|操縦|走行|動か|しろ|してから)/u.test(m[1])) return null;
  if(/^(?:振る?舞って|ふるまって|過ごして|話して|おしゃべりして)?$/u.test(m[2])) return {explore:false};
  const action=m[2].replace(/^(?:振る?舞って|ふるまって|過ごして)(?:ください|下さい)?[。.!]?/u,"").replace(/^[。.!]/u,"");
  if(/自[律立]型?ロボット$/u.test(m[1]) &&
      /^(?:自分で(?:考えて|判断して)?|自由に)?(?:動いて|うごいて|行動して|走って|探索して)(?:ほしい|欲しい)?$/u.test(action))
    return {explore:allowExplore};
  return exploration(action) ? {explore:allowExplore} : null;
}

// 同じ停車位置で次の観察をするときだけ、左右それぞれで近かった点を参考にする。
function scanSummary(points) {
  const summary=[];
  for(const side of [-1,1]) {
    const nearest=points.filter(p=>Number.isInteger(p?.角度) && p.角度*side>0 && p.角度*side<=sonar.limit &&
      Number.isFinite(p.距離) && p.距離>0).sort((a,b)=>a.距離-b.距離)[0];
    if(nearest) summary.push((side<0?"左":"右")+Math.abs(nearest.角度)+"度で"+nearest.距離.toFixed(1)+"cm");
  }
  return summary.join("、");
}

// 自由探索以外での測距は直接指定された範囲と実行内容の完全一致を確認する。
function explicitScan(text,call) {
  if(!scanAngles(call)) return false;
  const {開始角度:start,終了角度:end,刻み幅:step}=call;
  const body=text.replace(/^(?:前方)?(?:ソナー|距離計|センサー)(?:を|で|の)?/u,"").replaceAll("−","-");
  const angle=s=>Number(s.replace("左","-").replace("右","+"));
  const one=/^([左右+-]?\d{1,2})度(?:に向けて|の)?(?:距離を)?(?:測って|計って|教えて|測定して)$/u.exec(body);
  if(one) return start===end && start===angle(one[1]);
  const span=/^(?:([左右+-]?\d{1,2})度から([左右+-]?\d{1,2})度まで|左右(?:を)?)?(\d{1,2})度(?:刻み|ごと|おき)(?:で|に)?(?:距離を)?(?:測って|計って|測定して|スキャンして)$/u.exec(body);
  return !!span && start===(span[1]?angle(span[1]):-sonar.limit) && end===(span[2]?angle(span[2]):sonar.limit) && step===Number(span[3]);
}

const sameSpeech=(a,b)=>a.normalize("NFKC").replace(/[\s、。,.!?]/gu,"")===b.normalize("NFKC").replace(/[\s、。,.!?]/gu,"");
const spokenAnswer=call=>call.操作==="会話" && typeof call.発話==="string" && call.発話.length>0 && call.発話.length<=200 &&
  typeof call.応答==="string" && !!call.応答.trim() && call.応答.length<=80 && !/[\p{Cc}<>]|https?:\/\//iu.test(call.応答);

// Wi-Fi の制御接続ごとに作る。履歴は文字だけで、過去の録音・画像・センサー・コードは含めない。
// 反復中も話しかけた内容と自発的な発話を共有する。反復の目的は履歴から取得せず、loop.ticket に保持する。
function conversation() {
  const entries=[];
  let size=2,next=0;
  function append(data) {
    entries.push(data);
    size+=1+Buffer.byteLength(JSON.stringify(data));
    while(size>64*1024) {
      const oldest=entries.shift();
      size-=1+Buffer.byteLength(JSON.stringify(oldest));
    }
  }
  return {
    dialogue:randomUUID(),repeat:randomUUID(),
    snapshot:()=>entries.slice(),
    turn(発話,応答) {
      const 番号=++next;
      append({番号,発話,応答});
      return 番号;
    },
    result(番号,状態,報告) {append({番号,状態,報告});},
    clear() {entries.length=0;size=2;this.previous=undefined;},
  };
}

function voicePilot({decode,run=worker(),typed=worker(),feedback=worker(),speech=worker(),job=startJob,apply=applyCandidate,
                     clock=()=>performance.now(),log=()=>{},report=()=>{},preloadText=false,
                     repeatContext=()=>null,onRepeat=()=>{},expression=()=>{}}) {
  let checking,checked=false,recheck=0,activeJob,candidate,revision=0,closed=false;
  let session,notifications=Promise.resolve(),reportId=0;
  // 反復の対象はチェック時点で実行中の最後の一件、またはその後に始まる最初の一件。
  // 過去の履歴から探さない。Codex は「受付」を返しても仕事が終わるまで実行中。
  const pending=new Set();
  // チェック、反復する目的、途中で届いた一回分の依頼を分ける。
  let enabled=false,loop,incoming,textCommand;
  function beginSpeech() {
    if(closed) return null;
    incoming?.cancel();
    const current=loop?.ticket;
    const 指令=current?.input || current?.call?.発話 || "";
    const controller=new AbortController();
    let release;
    const turn={
      roleName:enabled ? current?.role?.name : undefined,
      context:enabled ? {指令,前回の結果:指令 ? current.result || current.lastResult || "" : "",
        ...(current?.role ? {役割:"指定の役"} : {})} : undefined,
      signal:controller.signal,
      done:new Promise(resolve=>{release=resolve;}),
      finish() {
        if(incoming===turn) incoming=undefined;
        release();
      },
      cancel(reason) {controller.abort(reason);turn.finish();},
    };
    incoming=turn;
    return turn;
  }
  function beginRepeat(ticket) {
    loop={ticket,abort:new AbortController()};
    log("反復開始",{});
    onRepeat(true,true);
  }
  // 探索の一手に対応する車体の応答だけを記録する。車輪の実測速度や移動距離とは区別する。
  function observeDrive(t) {
    const ticket=loop?.ticket;
    if(!ticket?.issued || !ticket.autonomous || !ticket.explore || ticket.cancelled || loop.held ||
        ticket.origin!==session || !directions.includes(t?.方向) || ticket.call?.操作!==t.方向) return;
    const {左輪出力率:left,右輪出力率:right}=t;
    if(![left,right].every(n=>Number.isFinite(n) && Math.abs(n)<=100) || !left && !right) return;
    const output="左"+Number(left.toFixed(1))+"%、右"+Number(right.toFixed(1))+"%";
    ticket.firstOutput??=output;
    ticket.lastOutput=output;
  }
  // 再接続には実行中の目的だけを預ける。以前の観測・操作引数・認証・会話履歴を渡さない。
  function repeatPurpose() {
    const t=loop?.ticket;
    if(!enabled || loop?.held || !t?.autonomous || !t.input || t.deferred || t.cancelled ||
        t.origin!==session || t.call?.操作==="Codex" || !t.explore && !t.watch && t.call?.操作!=="状態確認") return null;
    return {input:t.input,explore:!!t.explore,watch:!!t.watch};
  }
  function freshGoal(goal,result) {
    const role=roleGoal(goalText(goal.input),true);
    return {origin:session,input:goal.input,autonomous:true,explore:goal.explore,role,
      watch:role || (goal.watch ? {} : undefined),result,call:{操作:"状態確認"}};
  }
  function continueRepeat(goal) {
    if(!goal || !checked || !enabled || !session || closed || loop || incoming) return false;
    beginRepeat(freshGoal(goal,"通信が復旧しました。切断前の操作は破棄し、今の画像とセンサーから新しく判断してください。"));
    loop.stoppedAt=clock();
    inform("通信が復旧しました。車体の停止と新しい観測を確認して反復を続けます。");
    schedule(loop,750);
    return true;
  }
  function interruptStep(ticket) {
    const purpose=repeatPurpose();
    if(!purpose) return pauseRepeat("音声指令",ticket.voice);
    const old=loop;
    clearTimeout(old.timer);
    old.ticket.cancelled=true;
    // 一手だけを交代する。新しい音声の受理を待つ間は、反復スイッチやタイマーを起動し直さない。
    ticket.replacement=loop={ticket:freshGoal(purpose,""),abort:new AbortController()};
    old.abort.abort("音声指令");
    textCommand?.abort("音声指令");
    inform("新しい音声指令を優先します。");
    log("反復割込",{操作:ticket.call.操作});
  }
  function holdRepeat(reason,message) {
    if(!loop || loop.held) return;
    clearTimeout(loop.timer);
    loop.held=true;
    loop.abort.abort(reason);
    log("反復保留",{理由:reason});
    onRepeat(true,true,"操縦保留");
    inform(message);
  }
  function pauseRepeat(reason="停止操作",priority) {
    if(incoming && incoming!==priority) incoming.cancel(reason);
    const owner=loop;
    // 単発の判定中も、次の指令や手動停止が来た時点で古い結果・読み上げを破棄する。
    textCommand?.abort(reason);
    if(!owner) return;
    loop=undefined;
    clearTimeout(owner.timer);
    // 判定の途中で反復をオンにした場合も、採用済みの音声指令を古い応答で上書きしない。
    owner.ticket.cancelled=true;
    owner.abort.abort(reason);
    log("反復待機",{理由:reason});
    onRepeat(enabled,false,reason);
  }
  function repeat(on) {
    if(typeof on!=="boolean" || on && (closed || !checked)) return false;
    if(enabled===on) return true;
    enabled=on;
    log("反復継続",{有効:on});
    if(!on && loop) pauseRepeat("チェック解除");
    else {
      if(!on) incoming?.cancel();
      const ticket=on && [...pending].filter(t=>!t.cancelled && t.origin===session && (t.deferred || !t.signal.aborted)).at(-1);
      if(ticket) beginRepeat(ticket);
      else onRepeat(on,false);
    }
    return true;
  }
  function stopRepeat(message,reason="判定失敗") {
    const {ticket}=loop;
    if(ticket.autonomous && (ticket.explore || ticket.watch))
      return holdRepeat(reason,"反復の目的を保持しています。車体の状態を確認し、画面から新しい指令を送ってください。");
    pauseRepeat(reason);
    inform(message);
    // 元の接続と自律操縦が続いているときだけ、専用の定型文を案内する。
    ticket.announce?.(message);
  }
  function complete(ticket) {
    pending.delete(ticket);
    // 送信前と確定した期限切れは中断した一手も捨てる。車体応答未確認・停止・手動の保留は解除しない。
    if(loop && !loop.held && ticket.replacement===loop && !ticket.issued && ticket.reason==="応答期限切れ" &&
        !closed && ticket.origin===session && !ticket.signal.aborted) {
      loop.ticket.refresh=true;
      loop.ticket.reason=ticket.reason;
      inform("時間が経った音声指令を送らず、元の目的を新しい観測で続けます。");
      return retryObservation(loop);
    }
    if(loop && ticket.replacement===loop) {
      if(ticket.call.操作==="停止") return holdRepeat("音声停止","音声で停止しました。反復の目的を保持したまま、画面からの指令を待ちます。");
      if(!ticket.result) return holdRepeat(ticket.reason || "車体応答未確認","車体の応答が確認できないため、操縦を保留しています。");
      loop.ticket.call={操作:ticket.call.操作};
      loop.ticket.result="途中の音声指令は一度実行済みです。"+ticket.result+"この操作を繰り返さず、新しい観測で次の一手を選んでください。";
      loop.stoppedAt=clock();
      return schedule(loop,750);
    }
    if(!loop || loop.held || loop.ticket!==ticket) return;
    // 期限切れや推論失敗では未送信の一手を破棄。連続失敗時は間隔を延ばし、人の停止を待ち受ける。
    if(ticket.refresh && !ticket.issued && !closed && ticket.origin===session &&
        (!ticket.signal.aborted || ticket.signal.reason?.name==="TimeoutError")) {
      return retryObservation(loop);
    }
    if(ticket.silent) return pauseRepeat("無音");
    if(!ticket.result || !ticket.call || ticket.origin!==session || closed ||
        !ticket.deferred && ticket.signal.aborted) {
      if(ticket.autonomous && (ticket.explore || ticket.watch) && !closed && ticket.origin===session)
        return holdRepeat(ticket.reason || "実行未確認","車体の操作を確認できません。反復の目的を保持し、操縦を保留しています。");
      return pauseRepeat(ticket.reason || (ticket.call?.操作==="停止" ? "停止判定" : "実行未確認"));
    }
    // 直前の単発操作が止まり、次の観測を取得してから一つだけ問い合わせる。
    // 役にかかわらず探索は一手ずつ進める。会話だけのときと静かな見守り中は間を置く。
    loop.misses=0;
    const watching=(ticket.watch && !ticket.explore) || ticket.call.操作==="見守り";
    const resting=ticket.explore && ["停止","状態確認"].includes(ticket.call.操作);
    schedule(loop,watching ? 15000 : resting ? 5000 : 750);
  }
  function retryObservation(owner) {
    owner.misses=Math.min(5,(owner.misses || 0)+1);
    owner.stoppedAt=clock();
    log("反復再観測",{理由:owner.ticket.reason});
    schedule(owner,[0,750,3000,6000,12000,15000][owner.misses]);
  }
  function schedule(owner,delay) {
    owner.waitStarted=undefined;
    owner.timer=setTimeout(()=>void resume(owner),delay);
  }
  async function resume(owner) {
    while(owner===loop && incoming) await incoming.done;
    if(owner!==loop || owner.held) return;
    const {ticket}=owner;
    try {
      const operation=ticket.refresh ? "状態確認" : ticket.call?.操作 ?? (ticket.role ? "見守り" : "状態確認");
      const context=checked && repeatContext(operation,owner.stoppedAt);
      if(closed || ticket.origin!==session) return pauseRepeat("接続変更");
      if(context?.halt==="保護停止") return stopRepeat("保護停止のため反復を中断しました。安全を確認してから新しい指令を送ってください。",context.halt);
      if(!context || context.halt) return stopRepeat("実行条件が変わったため、次の指令を待ちます。",context?.halt || "実行条件");
      // 旋回前の画像で続けない。停止と正面復帰が確認できた後に、次の画像と測距を待つ。
      if(context.wait) {
        if(ticket.explore && context.side)
          ticket.side={...context.side,at:clock()-context.side.age};
        owner.waitStarted??=clock();
        if(clock()-owner.waitStarted>=12000 && ticket.autonomous && (ticket.explore || ticket.watch)) {
          if(!owner.waitNotice) inform("車体が停止し、新しい映像と測距がそろうまで、操作を送らず待っています。");
          owner.waitNotice=true;
          owner.timer=setTimeout(()=>void resume(owner),1000);
          return;
        }
        if(clock()-owner.waitStarted>=12000) return stopRepeat("車体の停止か最新の観測を確認できず、次の指令を待ちます。","観測待ちタイムアウト");
        owner.timer=setTimeout(()=>void resume(owner),200);
        return;
      }
      owner.waitNotice=false;
      const signal=AbortSignal.any([owner.abort.signal,context.signal,AbortSignal.timeout(REQUEST_TIMEOUT)]);
      log("反復依頼",{操作:operation});
      await decide(ticket.input || ticket.call.発話,signal,()=>{},context.execute,context.observation,context.announce,ticket);
    } catch {
      if(owner===loop) stopRepeat("次の指令を確認できず、反復を終了しました。");
    }
  }
  function startConversation(signal) {
    if(closed || signal.aborted) return;
    pauseRepeat("接続変更");
    session?.clear();
    reportId++;
    const connected=session=conversation();
    signal.addEventListener("abort",()=>{
      connected.clear();
      if(session===connected) {
        pauseRepeat("切断");
        session=undefined;
        reportId++;
      }
    },{once:true});
  }
  function inform(text,measurement) {
    reportId++;
    if(!closed) report({本文:text,処理中:!!activeJob,変更案:!!candidate,...(measurement ? {測距結果:measurement} : {})});
  }
  async function notify(data,id,origin) {
    if(closed) return;
    let received=false;
    try {
      if(origin && origin===session) data.会話履歴=origin.snapshot();
      const reply=await feedback("notify",data,AbortSignal.timeout(90000));
      received=reply.toString().trim()==="OK";
    } catch { /* 受領通知が届かなくても、実行済みの依頼を再送しない。 */ }
    if(closed) return;
    log("Codex完了通知",{対象:data.対象,受領:received});
    if(!received && reportId===id) inform(data.報告+"（OAuth通知未確認）");
  }
  async function finish(call,受付,signal,announce,origin,turn,ticket) {
    let result;
    try {
      result=await job(call,signal);
    } catch {
      result={状態:"失敗",報告:"コーデックスの処理に失敗しました。"};
    }
    if(signal.aborted || closed) return;
    if(result.候補) candidate={...result.候補,id:++revision,origin,turn};
    const {種類,対象,発話,呼出ID}=call;
    const {状態,報告}=result;
    // 前の接続や未接続時の依頼が後で完了しても、現在の履歴には混ぜない。
    if(origin && origin===session) origin.result(turn,状態,報告);
    if(origin && origin===session && 状態==="完了") {
      const {設定項目,設定値}=result;
      origin.previous={対象,種類,...(対象==="速度設定" ? {報告} : 設定項目 ? {設定項目,設定値} : {})};
    }
    log("Codex終了",{種類,対象,状態});
    activeJob=null;
    inform(報告);
    if(状態==="完了" && !result.候補) ticket.result=報告;
    else ticket.reason=result.候補 ? "確認待ち" : "処理失敗";
    // 完了の表示・音声・次の依頼はOAuthの受領待ちで止めない。通知専用のパイプは発生順に使う。
    const id=reportId;
    const セッションID=ticket.sessionId;
    notifications=notifications.then(()=>notify({種類,対象,発話,呼出ID,受付,状態,報告,セッションID},id,origin));
    // 調査の自由文はPCだけに表示し、外部の音声合成には定型文だけを渡す。
    announce?.(種類==="調査" && 対象!=="速度設定" && 状態==="完了" && !result.設定項目 ?
      対象+"の調査が終わりました。結果を画面に表示しました。" : 報告);
  }
  function probe() {
    if(checking) return checking;
    if(clock()<recheck || run.busy?.()) return Promise.resolve(checked);
    const probeRun=process=>process("check",Buffer.alloc(0),AbortSignal.timeout(90000));
    const warmText=preloadText && !recheck ? probeRun(typed).catch(()=>null) : null;
    checking=Promise.all([probeRun(run),warmText]).then(([primary])=>primary)
      .then(data=>data.toString().trim()==="READY",()=>false).then(ok=>{
        if(ok!==checked || !recheck) log("共有ログイン",{利用可能:ok});
        checked=ok;
        if(!ok) {
          if(loop && repeatPurpose()) holdRepeat("認証未確認","認証を確認できないため操縦を保留しています。再確認後、画面から新しい指令を送ってください。");
          else if(!loop?.held) pauseRepeat("認証未確認");
        }
        recheck=clock()+(ok ? 60000 : 10000);
        return ok;
      }).finally(()=>{checking=null;});
    return checking;
  }
  async function decide(input,signal,progress,execute,observation,announce,prior,allowRepeat=true,voice) {
    signal.throwIfAborted();
    if(prior && loop?.ticket!==prior) return null;
    const ticket={origin:session,signal,announce,voice,input:typeof input==="string" ? input : "",
      lastResult:prior?.result,lastCall:prior?.call};
    if(!voice) pending.add(ticket);
    if(prior) loop.ticket=ticket;
    else if(!voice && enabled && allowRepeat) {
      beginRepeat(ticket);
      // 画面を離れたとき等、初回の判定中でも遅れて届いた操作を実行しない。
      ticket.repeatSignal=loop.abort.signal;
      signal=ticket.signal=AbortSignal.any([signal,ticket.repeatSignal]);
    }
    try {
      return await request(input,signal,progress,execute,observation,announce,ticket,prior);
    } catch(error) {
      if(loop?.ticket===ticket && ticket.autonomous && (ticket.explore || ticket.watch) &&
          !ticket.issued && (!signal.aborted || signal.reason?.name==="TimeoutError")) {
        ticket.refresh=true;
        ticket.reason="判定失敗";
        inform("判定が完了しませんでした。車体を動かさず、次の観測で判断し直します。");
        return "再観測待ち";
      }
      if(loop?.ticket===ticket) stopRepeat("次の指令を確認できず、反復を終了しました。");
      if((ticket.repeatSignal?.aborted || voice?.signal.aborted) && !closed && ticket.origin===session) return null;
      throw error;
    } finally {
      if(!ticket.deferred) complete(ticket);
    }
  }
  async function request(input,signal,progress,execute,observation,announce,ticket,prior) {
    const started=clock();
    const isText=typeof input==="string";
    const origin=session;
    signal.throwIfAborted();
    progress(isText ? "依頼を確認中" : "音声指示を確認中");
    if(!isText && !observation) {
      log("見送り",{理由:"表示済みの映像または観測が期限切れ"});
      return null;
    }
    if(checking) await checking;
    signal.throwIfAborted();
    if(origin!==session || closed) return null;
    const previous=origin?.previous, history=origin?.snapshot();
    // 初回はまだ前回の結果がない。判定中にチェックを変えても、途中の発話を挟んだ同じ依頼は同じ設定で処理する。
    const repeating=isText && loop?.ticket===ticket;
    // 反復の判定中でも別セッションが音声を受け付ける。未接続時はこの一件だけで破棄する。
    // チェックだけでは車体を任せない。現在の接続でAI自律の操作関数と観測がそろった反復に限る。
    const autonomous=ticket.autonomous=!!(repeating && origin && execute && observation);
    const scope={repeating,autonomous,id:(repeating ? origin?.repeat : origin?.dialogue) ?? randomUUID()};
    const scanAge=prior?.scan ? started-prior.scan.at : Infinity;
    const recentScan=scanAge>=0 && scanAge<20000;
    if(prior?.sonar && recentScan) scope.sonar=prior.sonar;
    ticket.sessionId=scope.id;
    // 音声の文字起こしや「状態確認」の回答から、途中で探索の権限が増えないようにする。
    // 単発でも見守りの例文には会話・表情・発声だけを許す。探索は反復時だけ。
    const purpose=isText && !prior ? goalText(input) : "";
    const role=prior ? prior.role : isText && (repeating || execute && observation) ? roleGoal(purpose,repeating) : null;
    const explore=prior ? prior.explore : role ? role.explore : isText && exploration(purpose);
    ticket.explore=explore;
    ticket.role=role;
    ticket.watch=role || prior?.watch;
    if((explore || role) && (!observation || !execute)) {
      ticket.reason="探索準備待ち";
      const reason="探索には車載映像が必要です。AI自律を選び、自律操縦を有効にしてください。";
      inform(reason);
      return reason;
    }
    let outcome=prior?.refresh ? "直前の判定は破棄して未送信です。車体の操作は行っていません。" : prior?.result ?? "";
    if(prior?.sonar && !recentScan) outcome="前回の測距結果は期限切れです。今の観測から判断してください。";
    // 観測の補足は一手だけに渡す。専用処理の200文字の上限を超える補足は文単位で省く。
    const append=detail=>{if(outcome.length+detail.length<=200) outcome+=detail;};
    // 会話を自動で挿入せず、探索にひとことを添えないまま経った手数を本人に返す。
    if(explore && role && prior?.quietSteps>=6)
      append(" 探索にひとことを添えずに"+prior.quietSteps+"手経ちました。");
    if(explore && prior?.result && prior.firstOutput) {
      const change=prior.lastOutput===prior.firstOutput ? "" : "→"+prior.lastOutput;
      append(" 走行中の車体出力率は"+prior.firstOutput+change+"。");
    }
    // 測距回数だけが古いまま残ると、進路を再確認する機会を失う。記録と回数を一緒に失効させる。
    const stationary=explore && prior && !prior.refresh && !directions.includes(prior.call?.操作);
    // 停止と測距を交互に選ぶと、各測定の有効期間をまたぐ。操作名だけで停車中の流れを示す。
    if(stationary && ["測距","停止","状態確認"].includes(prior.call?.操作)) {
      ticket.observations=[...(prior.observations || []),prior.call.操作].slice(-4);
      if(ticket.observations.length===4 && ticket.observations.includes("測距"))
        append(" 直近の4手は"+ticket.observations.join("→")+"。");
    }
    if(stationary && recentScan) {
      ticket.scan=prior.scan;
      if(prior.scan.count>=2) append(" 今の停車位置で既に"+prior.scan.count+"回測距しました。");
      if(!prior.sonar && prior.scan.summary) append(" 約"+Math.round(scanAge/1000)+"秒前に完了した測距の最短点は"+prior.scan.summary+"。現在値ではありません。");
    }
    if(stationary && ["停止","状態確認"].includes(prior.call?.操作)) {
      ticket.idleSteps=(prior.idleSteps || 0)+1;
      if(ticket.idleSteps>=2 && !ticket.scan?.summary)
        append(" 停止・観察が"+ticket.idleSteps+"回続いています。新しい側方の測距記録はありません。");
    }
    // 旋回中の一時的な観測は今の正面距離や会話履歴とは混ぜない。
    if(explore && prior?.side && clock()-prior.side.at<5000) {
      const {angle,cm}=prior.side;
      append(" 直前の旋回時の測距："+(angle<0?"左":"右")+Math.abs(angle)+"度、約"+cm.toFixed(1)+"cm。");
    }
    const front=observation?.sensors;
    const distance=front?.角度===0 && !front.角度変更中 && front.測定後ms<=500 &&
      Number.isFinite(front.距離cm) ? Math.round(front.距離cm*10)/10 : null;
    if(explore) {
      ticket.trail=prior?.trail || [];
      if(ticket.trail.length>=2) {
        const commands=ticket.trail.map(m=>m.operation+(m.speed ?? ""));
        const before=ticket.trail.map(m=>m.distance);
        append(" 直近の走行指令（操作と速度）"+commands.join("→")+"。");
        if(distance!==null && !before.includes(null))
          append(" 各指令前から現在の正面距離は"+[...before,distance].join("→")+"cm。");
      }
    }
    const step=explore || role || prior ? {探索:explore,前回の結果:outcome,
      ...(ticket.watch ? {役割:role ? "指定の役" : "会話"} : {})} : undefined;
    // テキスト、割り込み音声、結果通知のいずれにも出力スイッチを渡さない。
    if(observation?.sensors && Object.hasOwn(observation.sensors,"タイヤ")) {
      const {タイヤ,...sensors}=observation.sensors;
      observation={...observation,sensors};
    }
    let eyes=origin && observation?.display ? {} : undefined;
    const nextItem=async speech=>{
      const context=eyes ? {...scope,eyes} : scope;
      const data=isText ? await typed("text",Buffer.from(input),signal,observation,previous,history,step,undefined,speech,context) :
        await run("listen",input,signal,observation,previous,history,undefined,ticket.voice?.context,speech,context);
      // 判定を待つ間に始まった音声の優先順位が確定するまでは、新たな操作を送らない。
      while(isText && !signal.aborted && incoming) await incoming.done;
      signal.throwIfAborted();
      if(ticket.cancelled || origin!==session || closed) return null;
      return JSON.parse(data.toString("utf8"));
    };
    const infer=async speech=>{
      const item=await nextItem(speech);
      if(item?.操作!=="表情") return item;
      const {表情,呼出ID}=item;
      if(!eyes || eyes.呼出ID || typeof 表情!=="string" || !/^[⭕Xxー➡⬅⬆⬇v^><]{2}$/u.test(表情) ||
         !/^[\w-]{1,160}$/u.test(呼出ID || "") || 呼出ID===speech?.呼出ID)
        throw Error("表情の指定が不正です");
      // 完了した専用の呼び出しだけを表示へ渡す。次の判定とは別に車体が描画する。
      const 受理=expression(表情)===true;
      eyes={表情,呼出ID,受理,音声後:!!speech?.呼出ID};
      log("表情",{受理,表情});
      return nextItem(speech);
    };
    // 探索では一手とひとことを一緒に受け取る。途中案内で操縦の判定を遅らせない。
    const canSpeak=!!announce && (!prior || !!ticket.watch) && !explore;
    let call=await infer(canSpeak ? {} : undefined);
    if(!call) return null;
    const matchesInput=answer=>!isText || input.normalize("NFKC")===answer.発話?.normalize("NFKC");
    ticket.said=prior?.said || ticket.watch?.said || [];
    const recent=text=>ticket.said.some(s=>sameSpeech(s,text));
    const remember=text=>{
      ticket.said=[...ticket.said,text].slice(-6);
      if(ticket.watch) ticket.watch.said=ticket.said;
    };
    let notice;
    if(canSpeak && call.操作==="音声合成" && matchesInput(call)) {
      const {発話,本文,呼出ID}=call;
      if(呼出ID===eyes?.呼出ID || typeof 本文!=="string" || !本文.trim() || 本文.length>40 || !/^[\w-]{1,160}$/u.test(呼出ID || "") ||
          /[\p{Cc}<>]|https?:\/\//iu.test(本文)) throw Error("音声合成の指定が不正です");
      const accepted=!recent(本文) && announce(本文,"音声合成",signal)!==false;
      if(accepted) {notice=本文;remember(本文);}
      log("音声合成",{受理:accepted});
      // 同じ依頼の続きを取得する。二度目の途中案内や出力断片からの車体操作は認めない。
      call=await infer({発話,本文,呼出ID,受理:accepted});
      if(!call) return null;
      // 音声の句読点だけが揺れた会話は受け付ける。操作・調査・変更の原文は完全一致が必要。
      const sameQuestion=spokenAnswer(call) && sameSpeech(call.発話,発話);
      if(call.操作==="音声合成" || !isText && call.操作!=="無音" && call.発話!==発話 && !sameQuestion) {
        ticket.reason="指令不一致";
        return null;
      }
    }
    let turn;
    function respond(text) {
      signal.throwIfAborted();
      if(!text || closed || origin!==session) return null;
      const utterance=isText ? input : call.発話;
      const note=explore && ticket.result && loop?.ticket===ticket && call.操作!=="会話" &&
        typeof call.ひとこと==="string" && call.ひとこと.trim();
      let comment="";
      if(explore && role && ticket.result && call.操作!=="会話") ticket.quietSteps=(prior?.quietSteps || 0)+1;
      if(note && note.length<=40 && !/[\p{C}<>`]|https?:\/\//iu.test(note) && !recent(note)) {
        comment="　"+note;
        remember(note);
        const 受理=!!announce && announce(note,"通知",signal)!==false;
        if(受理) ticket.quietSteps=0;
        log("探索のひとこと",{受理});
      }
      if(utterance) turn=origin?.turn(utterance,(ticket.result || text)+comment);
      inform(text+comment,ticket.sonar?.結果);
      // 探索の経過と変わらない測定結果は画面に残し、繰り返し発声してマイクを塞がない。
      const unchanged=prior?.result && ticket.result && sameSpeech(prior.result,text);
      const moving=explore && (prior || role || comment) && ticket.result && call.操作!=="会話";
      if(isText && !unchanged && !moving && !(notice && sameSpeech(notice,text)))
        announce?.(text,"通知",ticket.result ? signal : undefined);
      return text;
    }
    // テキストの場合はモデルが書き換えた依頼を実行しない。
    const matches=matchesInput(call);
    if(isText && matches) call.発話=input;
    const same=!prior || !!prior.call && call.操作===prior.call.操作 && call.対象===prior.call.対象 && call.種類===prior.call.種類;
    const chat=matches && (!step || !!ticket.watch) && spokenAnswer(call);
    const quiet=!!ticket.watch && matches && call.操作==="見守り";
    // 左右別の推力を指定できるのは、任された自由探索の一手だけ。直接の声や履歴では使えない。
    let pair;
    if(call.操作==="操縦" && autonomous && explore && call.操縦秒数!==undefined && call.速度===undefined) {
      const {左輪推力,右輪推力}=call;
      const direction=directionOf(左輪推力,右輪推力);
      if(direction) {
        pair={左輪推力,右輪推力};
        call.操作=direction;
      }
    }
    const driving=directions.includes(call.操作);
    const single=command=>confirmed(command,ticket.voice);
    // 音声で速度を言っていないとき、推論が補った速度は使わない。原文だけで方向が確定する場合に限る。
    if(!isText && driving) {
      if(single({...call,速度:undefined,操縦秒数:undefined})) {
        delete call.速度;
        delete call.操縦秒数;
      } else if(single({...call,速度:undefined})) delete call.速度;
      else if(single({...call,操縦秒数:undefined})) delete call.操縦秒数;
    }
    const variable=driving && Number.isInteger(call.速度) && call.速度>=1 && call.速度<=100;
    const seconds=call.操縦秒数===undefined ? .5 : call.操縦秒数;
    const durationOk=Number.isFinite(seconds) && seconds>=.5 && seconds<=1;
    const scan=call.操作==="測距" && !!scanAngles(call) && /^[\w-]{1,160}$/u.test(call.呼出ID || "");
    const accepted=chat || quiet || matches && (explore ?
      loop?.ticket===ticket && (scan || driving && durationOk && (variable || call.速度===undefined) || ["状態確認","停止"].includes(call.操作)) :
      !ticket.watch && same && (call.操作==="Codex" ? allowRequest(call) : single(call)));
    if(accepted) ticket.call=call;
    else ticket.reason=matches ? "対象外" : "指令不一致";
    // 会話の間に古くなった操縦判断は破棄する。会話を挟んだ待ち時間を連続した判定遅延とは数えない。
    if(ticket.voice && loop && (chat || accepted && call.操作==="状態確認")) loop.misses=0;
    // 発話本文・録音・認証情報は出力しない。記録する結果は専用ツールが組み立てたものだけ。
    log("判定",{操作:accepted ? call.操作 : call.操作==="無音" ? "無音" : "対象外",所要ms:Math.round(clock()-started),
      ...(accepted && variable ? {指定速度:call.速度} : {}),...(accepted && scan ? {測距点数:scanAngles(call).length} : {}),
      ...(accepted && driving ? {操縦秒数:seconds} : {}),
      ...(accepted && pair ? pair : {}),
      入力方法:prior ? "反復" : isText ? "テキスト" : "音声",画像添付:!!observation,履歴あり:!!history?.length,
      推論レベル:repeating ? "persistent" : "high",途中依頼:!!ticket.voice?.context?.指令,
      ...(!accepted && call.操作!=="無音" ? {確認理由:!matches ? "指令不一致" :
        call.操作==="対象外" ? "判定対象外" : "操作と発話の不一致"} : {})});
    if(quiet || chat && recent(call.応答)) {
      ticket.result=notice || "静かに見守っています。";
      if(notice) origin?.turn(input,notice);
      if(!prior) inform(ticket.result);
      return ticket.result;
    }
    if(chat) {
      // 会話の回答も完了した一手。次回は観察と会話だけに限定し、履歴から操縦を許可しない。
      if(isText && loop?.ticket===ticket) {
        ticket.watch??={};
        ticket.result=call.応答;
        remember(call.応答);
      }
      return respond(call.応答);
    }
    if(call.操作==="無音" && !isText) {ticket.silent=true;return null;}
    if(autonomous && (explore || ticket.watch) && !accepted) {
      // 原文違い・無効な操作は一切使わず、取り直した観測だけで次の一手を判断する。
      ticket.refresh=true;
      inform("今回の判定を見送りました。反復は新しい観測から続けます。");
      return "再観測待ち";
    }
    if(prior && !matches) return respond("元の指令と一致しないため反復を中断しました。次の指令を待ちます。");
    if(explore && !accepted) return respond(loop?.ticket===ticket ?
      "探索を続けられないため停止します。" : "探索には反復継続をオンにしてください。");
    // 保留中も会話・観測と停止には応答する。音声だけでは操縦を再開しない。
    if(ticket.voice && accepted && loop?.held &&
        !["状態確認","停止"].includes(call.操作) && !(call.操作==="Codex" && call.種類!=="変更"))
      return respond("操縦を保留中です。車体を確認し、画面から新しい指令を送ってください。");
    if(accepted && call.操作==="Codex") {
      if(activeJob) return respond("コーデックスは別の依頼を処理中です。");
      if(candidate && call.種類==="変更" && call.対象!=="速度設定") return respond("前の変更案を先に確認してください。");
      if(ticket.voice && call.種類==="変更") {
        if(repeatPurpose()) holdRepeat("確認待ち","変更依頼を受けたため操縦を保留しています。車体の状態と変更案を確認してください。");
        else pauseRepeat("音声指令",ticket.voice);
      }
      const 受付=call.対象+"の"+call.種類+"依頼を、コーデックスで処理開始しました。";
      const 入力方法=isText?"テキスト":"音声";
      activeJob=new AbortController();
      log("Codex開始",{種類:call.種類,対象:call.対象,入力方法,画像添付:!!observation,履歴あり:!!history?.length});
      respond(受付);
      // OAuthの判定と同じ時点の履歴・観測だけを使い、今の依頼や受付を二重に渡さない。
      const request={...call,入力方法,observation,history,previous:previous?.対象===call.対象 ? previous : undefined};
      ticket.deferred=true;
      void finish(request,受付,activeJob.signal,announce,origin,turn,ticket).finally(()=>complete(ticket));
      return 受付;
    }
    let text=isText ? "操作内容を確認できませんでした。「右見て」のように方向や動作を指定してください。" :
      "操縦指示を聞き取れませんでした。もう一度お願いします。";
    if(accepted) {
      let confirmed=false;
      // 音声による操縦は今の一手だけに割り込む。保留中の再停止は保留を解除しない。
      if(ticket.voice && !loop?.held && call.操作!=="状態確認") interruptStep(ticket);
      // 状態確認は実行時に新しい測定値を読み直す。時間の経った操縦指示は実行しない。
      const timely=()=>["停止","状態確認"].includes(call.操作) || clock()-started<12000;
      const expired=()=>{
        ticket.reason="応答期限切れ";
        return "時間が経ったので操作しませんでした。";
      };
      if(!timely()) {
        ticket.refresh=autonomous && explore && (driving || scan);
        text=expired();
      }
      else if(!execute) {
        ticket.reason="自律操縦待ち";
        text="車体の操作には、接続してAI自律を選び、自律操縦を有効にしてください。";
      } else if(!observation && call.操作!=="停止") {
        ticket.reason="実行条件";
        text="最新の映像とセンサー値を確認できません。";
      } else {
        progress("車体を確認中");
        // 物音の判定が終わるまで送信が保留された場合も、操縦期限を延長しない。
        const {開始角度,終了角度,刻み幅}=call;
        const options=scan ? {開始角度,終了角度,刻み幅,signal} : driving ?
          {操縦秒数:seconds,signal,...(pair ? {推力:pair} : variable ? {速度:call.速度} : {})} : undefined;
        ticket.issued=true;
        text=await execute(call.操作,result=>{
          if(scan) {
            if(!result || !Array.isArray(result.測定) || result.角度!==0) return;
            ticket.sonar={呼出ID:call.呼出ID,引数:{発話:call.発話,開始角度,終了角度,刻み幅},結果:result};
            const summary=scanSummary(result.測定),at=clock();
            const recent=ticket.scan && at>=ticket.scan.at && at-ticket.scan.at<20000;
            ticket.scan={summary,at,count:recent ? ticket.scan.count+1 : 1};
            log("測距結果",{測距点数:result.測定.length,有効点数:result.測定.filter(p=>Number.isFinite(p.距離)).length});
          }
          confirmed=true;
        },()=>!signal.aborted && timely(),options,()=>{ticket.issued=false;});
        if(confirmed && (call.操作!=="停止" || autonomous && explore)) {
          if(driving && explore)
            ticket.trail=[...ticket.trail,{operation:call.操作,speed:pair ?
              Math.round(Math.max(Math.abs(pair.左輪推力),Math.abs(pair.右輪推力))*100) : call.速度,distance}].slice(-4);
          if(text && (variable || call.操縦秒数!==undefined))
            text+="（"+[...(pair ? ["左"+pair.左輪推力,"右"+pair.右輪推力] : variable ? ["指定速度"+call.速度] : []),
              ...(call.操縦秒数!==undefined ? [seconds+"秒"] : [])].join("、")+"）";
          // PCには元の文を表示し、AIの履歴や反復には受理結果だけを残す。
          ticket.result=text?.replace(/^車輪はオフです。/u,"");
        }
        else if(!confirmed && text==null && !timely()) text=expired();
        else if(!confirmed) ticket.reason="車体応答未確認";
      }
      if(text) log("操作結果",{操作:call.操作,結果:text,確認済み:confirmed,理由:ticket.reason});
    }
    if(ticket.refresh) {
      inform("古い判定を破棄しました。最新の映像と距離でもう一度判断します。");
      return text;
    }
    return respond(text);
  }
  async function say(text,signal) {
    if(checking) await checking;
    signal.throwIfAborted();
    const mp3=await speech("speak",Buffer.from(text.replaceAll("%","パーセント"),"utf8"),signal);
    signal.throwIfAborted();
    if(!mp3.length) throw Error("音声合成失敗");
    const pcm=await decode(mp3,signal);
    signal.throwIfAborted();
    return pcm;
  }
  async function reply(wav,cancel,progress,execute,observation,announce,turn) {
    const voice=turn || beginSpeech();
    if(voice && (voice!==incoming || voice.signal.aborted)) return null;
    const signal=AbortSignal.any([cancel,AbortSignal.timeout(REQUEST_TIMEOUT),...(voice?[voice.signal]:[])]);
    let interim,notice;
    const send=announce && ((text,kind,scope)=>{
      if(kind!=="音声合成") return announce(text);
      const result=announce(text,kind,scope);
      if(result===false) return false;
      notice=text;
      interim=Promise.resolve(result).catch(()=>false);
      return true;
    });
    try {
      let text,spoken;
      try {
        text=await decide(wav,signal,progress,execute,observation,send,undefined,false,voice);
      } finally {
        // 判定が次の依頼で取り消されても、転送済みの途中案内が終わるまで再生枠を保持する。
        if(interim) spoken=await interim;
      }
      if(!text || signal.aborted || spoken && sameSpeech(notice,text)) return null;
      progress("音声合成中");
      return await say(text,signal);
    } finally {
      if(!turn) voice?.finish();
    }
  }
  async function ask(input,cancel,{execute,observation,announce,allowRepeat=true}={}) {
    if(closed || !checked || typeof input!=="string" || !input.trim() ||
        input.length>200 || /\p{C}/u.test(input.replaceAll("\n",""))) return false;
    pauseRepeat("指令変更");
    if(typed.busy?.()) return false;
    const command=textCommand=new AbortController();
    const signal=AbortSignal.any([cancel,command.signal,AbortSignal.timeout(REQUEST_TIMEOUT)]);
    try {
      const text=await decide(input.trim(),signal,()=>{},execute,observation,announce,undefined,allowRepeat);
      return !!text && !signal.aborted && !closed;
    } catch(error) {
      if(command.signal.aborted) return false;
      throw error;
    }
  }
  function review() {
    if(!candidate) return null;
    const {id,対象,変更前,変更後}=candidate;
    return {id,対象,変更前,変更後};
  }
  async function resolve(id,accept) {
    if(!candidate || candidate.id!==id || typeof accept!=="boolean" || candidate.saving) return false;
    const draft=candidate;
    draft.saving=true;
    try {
      if(accept) await apply(draft);
      candidate=null;
      const message=accept ? draft.対象+"の変更を保存しました。次の接続または機器更新で反映します。" : "変更案を破棄しました。";
      if(draft.origin && draft.origin===session) {
        session.result(draft.turn,accept?"保存":"破棄",message);
        if(accept && session.previous?.対象===draft.対象) session.previous=undefined;
      }
      inform(message);
      return true;
    } catch {
      draft.saving=false;
      inform("元のファイルが変わったか、書き込めません。変更案を保存していません。");
      return false;
    }
  }
  function close() {
    repeat(false);
    pauseRepeat("切断");
    closed=true;
    session?.clear();
    session=undefined;
    activeJob?.abort();
    for(const proc of [run,typed,feedback,speech]) proc.close?.();
  }
  return {startConversation,probe,available:()=>checked,beginSpeech,reply,ask,say,log,repeat,pauseRepeat,
    repeatPurpose,continueRepeat,observeDrive,repeating:()=>enabled,repeatActive:()=>!!loop,review,resolve,close};
}

module.exports={voicePilot,confirmed,voiceObservation,worker};
