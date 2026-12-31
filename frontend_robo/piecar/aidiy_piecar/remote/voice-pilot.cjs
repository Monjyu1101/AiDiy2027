"use strict";

const path=require("node:path");
const {randomUUID}=require("node:crypto");
const {spawn}=require("node:child_process");
const {allowRequest,startJob,applyCandidate}=require("./codex-job.cjs");

// 認証情報、顔の座標、ログ、任意の文字列は添付しない。表示済み画像とセンサー値だけを選ぶ。
function voiceObservation(displayed,t,now=performance.now(),wheels=true,allowDelayed=false) {
  if(!displayed || !t || !Number.isFinite(displayed.at) || now<displayed.at) return null;
  const delay=now-displayed.at;
  const stale=delay>=650 || !t.映像確認;
  if(stale && !allowDelayed) return null;
  const {距離,経過時間,近接,角度,角度変更中,ライン,方向,左輪出力率,右輪出力率}=t;
  return {jpeg:displayed.frame,sensors:{
    距離cm:距離===null ? null : Math.round(距離*100)/100,測定後ms:経過時間,近接,角度,角度変更中,
    ライン:[...ライン],方向,左輪出力率,右輪出力率,...(wheels ? {} : {タイヤ:false}),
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

// 関数と聞き取った全文が同じ単発指示を示す場合だけ受理。引用・否定・条件・連続操作は通さない。
function confirmed({操作,発話}) {
  if(typeof 発話!=="string" || !発話 || 発話.length>80) return false;
  const text=発話.normalize("NFKC").replace(/[\s、,]/gu,"").replace(/[。.!]+$/u,"")
    .replace(/^(?:パイカー|ピエカー|PieCar|ロボット)/iu,"").replace(/(?:ください|下さい|お願い(?:します)?|ね)$/u,"")
    .replace("みぎ","右").replace("ひだり","左");
  if(操作==="停止") return /^(?:(?:反復(?:継続)?|探索|自律操縦|操縦)(?:を|の)?(?:中止|やめて|止めて|とめて|終了|停止)(?:して)?|停止(?:して)?|ストップ|止まって|止めて|とまって|とめて|止まれ|動かないで)$/u.test(text);
  if(操作==="状態確認") return true; // 読み取りだけ
  if(操作==="前進") return /^(?:少し|ちょっと)?(?:前進(?:して)?|前(?:に|へ)?(?:少し|ちょっと)?進んで|進んで)$/u.test(text);
  const turn=/^(?:少し|ちょっと)?(左|右)(?:側|がわ)?(?:を|に|へ)?(?:少し|ちょっと)?(?:向いて|むいて|向け|回って|まわって|回転(?:して)?|向きを変えて|(?:見て|みて)(?:みて)?)$/u.exec(text);
  return !!turn && 操作===turn[1]+"回転";
}

// 自由探索は直接入力された目的だけに限定する。引用、否定、複数指示は受け付けない。
function exploration(text) {
  const goal=text.normalize("NFKC").replace(/[\s、,]/gu,"").replace(/[。.!]+$/u,"")
    .replace(/(?:ください|下さい|お願い(?:します)?|ね)$/u,"");
  return /^(?:自由に|安全に)?(?:(?:この|お)?(?:部屋(?:の中)?|室内|周囲|辺り|あたり|周り|フロア|屋内)(?:を|で)?)?(?:自由に|安全に|ゆっくり)?(?:探索(?:して)?|探検(?:して)?|巡回(?:して)?|見回って|探し回って)$/u.test(goal);
}

// 性格だけの指定と、探索も求める指令を区別する。否定や引用、任意の複合指令から操縦を推測しない。
function catGoal(text,allowExplore) {
  const goal=text.normalize("NFKC").replace(/[\s、,]/gu,"").replace(/[。.!]+$/u,"")
    .replace(/(?:ください|下さい|お願い(?:します)?|ね)$/u,"");
  const match=/^(?:あなたは|君は|これからは?)?(?:好奇心(?:が)?旺盛な|好奇心いっぱいの|活発な|お?しゃべりな?|喋れる|話せる|しゃべれる)*(?:猫|ネコ|ねこ)(?:ちゃん)?(.*)$/u.exec(goal);
  if(!match) return null;
  const tail=match[1];
  if(/^(?:(?:として|のように|みたいに)?(?:振る?舞って|ふるまって|過ごして|話して|おしゃべりして)|になって|として)?$/u.test(tail))
    return {explore:false};
  const action=/^(?:として|のように|みたいに|になって)(.+)$/u.exec(tail);
  return allowExplore && action && exploration(action[1]) ? {explore:true} : null;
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
  let enabled=false,loop,incoming;
  function beginSpeech() {
    if(!enabled || closed) return null;
    incoming?.cancel();
    const current=loop?.ticket;
    const 指令=current?.input || current?.call?.発話 || "";
    const controller=new AbortController();
    let release;
    const turn={
      context:{指令,前回の結果:指令 ? current.result || current.lastResult || "" : "",
        ...(current?.cat ? {役割:"好奇心旺盛な猫"} : {})},
      signal:controller.signal,
      done:new Promise(resolve=>{release=resolve;}),
      finish() {
        if(incoming===turn) incoming=undefined;
        release();
      },
      cancel() {controller.abort();turn.finish();},
    };
    incoming=turn;
    return turn;
  }
  function beginRepeat(ticket) {
    loop={ticket,abort:new AbortController()};
    log("反復開始",{});
    onRepeat(true,true);
  }
  // 左右を見た後に続けるのは元の観察・探索目的だけ。音声の回転を反復の対象にしない。
  function lookGoal(operation) {
    const current=loop?.ticket;
    if(!["左回転","右回転"].includes(operation) || !current?.input || current.deferred ||
        !(current.cat || current.explore || current.call?.操作==="状態確認" || current.lastCall?.操作==="状態確認")) return;
    const {origin,input,cat,explore,announce}=current;
    return {origin,input,cat,explore,announce,call:current.call ?? current.lastCall};
  }
  function pauseRepeat(reason="停止操作",priority) {
    if(incoming && incoming!==priority) incoming.cancel();
    const owner=loop;
    if(!owner) return;
    loop=undefined;
    clearTimeout(owner.timer);
    // 判定の途中で反復をオンにした場合も、採用済みの音声指令を古い応答で上書きしない。
    owner.ticket.cancelled=true;
    owner.abort.abort();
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
    pauseRepeat(reason);
    inform(message);
    // 元の接続と自律操縦が続いているときだけ、専用の定型文を案内する。
    ticket.announce?.(message);
  }
  function complete(ticket) {
    pending.delete(ticket);
    if(!loop || loop.ticket!==ticket) return;
    if(ticket.silent) return pauseRepeat("無音");
    if(!ticket.result || !ticket.call || ticket.origin!==session || closed ||
        !ticket.deferred && ticket.signal.aborted) {
      return pauseRepeat(ticket.reason || (ticket.call?.操作==="停止" ? "停止判定" : "実行未確認"));
    }
    // 直前の単発操作が止まり、次の観測を取得してから一つだけ問い合わせる。
    // 猫は見守る間を置く。マイクの依頼はこの待ち時間にもすぐ受け付ける。
    schedule(loop,ticket.cat ? 15000 : 750);
  }
  function schedule(owner,delay) {
    owner.waitStarted=undefined;
    owner.timer=setTimeout(()=>void resume(owner),delay);
  }
  async function resume(owner) {
    while(owner===loop && incoming) await incoming.done;
    if(owner!==loop) return;
    const {ticket}=owner;
    try {
      const operation=ticket.call?.操作 ?? (ticket.cat ? "見守り" : "状態確認");
      const context=checked && repeatContext(operation,owner.stoppedAt);
      if(closed || ticket.origin!==session) return pauseRepeat("接続変更");
      if(context?.halt==="保護停止") return stopRepeat("保護停止のため反復を中断しました。安全を確認してから新しい指令を送ってください。",context.halt);
      if(!context || context.halt) return stopRepeat("実行条件が変わったため、次の指令を待ちます。",context?.halt || "実行条件");
      // 旋回前の画像で続けない。停止と正面復帰が確認できた後に、次の画像と測距を待つ。
      if(context.wait || owner.afterLook && owner.stoppedAt===undefined) {
        if(!context.wait) owner.stoppedAt=clock();
        owner.waitStarted??=clock();
        if(clock()-owner.waitStarted>=12000) return stopRepeat("車体の停止か最新の観測を確認できず、次の指令を待ちます。","観測待ちタイムアウト");
        owner.timer=setTimeout(()=>void resume(owner),200);
        return;
      }
      const signal=AbortSignal.any([owner.abort.signal,context.signal,AbortSignal.timeout(25000)]);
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
  function inform(text) {
    reportId++;
    if(!closed) report({本文:text,処理中:!!activeJob,変更案:!!candidate});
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
        if(!ok) pauseRepeat("認証未確認");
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
    const scope={repeating,id:(repeating ? origin?.repeat : origin?.dialogue) ?? randomUUID()};
    ticket.sessionId=scope.id;
    // 音声の文字起こしや「状態確認」の回答から、途中で探索の権限が増えないようにする。
    // 単発でも見守りの例文には会話・表情・発声だけを許す。探索は反復時だけ。
    const cat=prior ? prior.cat : isText && (repeating || execute && observation) ? catGoal(input,repeating) : null;
    const explore=prior ? prior.explore : cat ? cat.explore : isText && exploration(input);
    ticket.explore=explore;
    ticket.cat=cat;
    if((explore || cat) && (!observation || !execute)) {
      ticket.reason="探索準備待ち";
      const reason="探索には車載映像が必要です。AI自律を選び、自律操縦を有効にしてください。";
      inform(reason);
      return reason;
    }
    const step=explore || cat || prior ? {探索:explore,前回の結果:prior?.result ?? "",
      ...(cat ? {役割:"好奇心旺盛な猫"} : {})} : undefined;
    let eyes=origin && observation?.display ? {} : undefined;
    const nextItem=async speech=>{
      const context=eyes ? {...scope,eyes} : scope;
      const data=isText ? await typed("text",Buffer.from(input),signal,observation,previous,history,step,undefined,speech,context) :
        await run("listen",input,signal,observation,previous,history,undefined,ticket.voice?.context,speech,context);
      // 判定を待つ間に始まった音声の優先順位が確定するまでは、新たな操作を送らない。
      while(loop?.ticket===ticket && incoming) await incoming.done;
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
    const canSpeak=!!announce && (!prior || !!cat);
    let call=await infer(canSpeak ? {} : undefined);
    if(!call) return null;
    const matchesInput=answer=>!isText || input.normalize("NFKC")===answer.発話?.normalize("NFKC");
    const recent=text=>cat && cat.said?.some(s=>sameSpeech(s,text));
    const remember=text=>{if(cat) cat.said=[...(cat.said || []),text].slice(-6);};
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
      if(utterance) turn=origin?.turn(utterance,text);
      inform(text);
      // 探索の経過と変わらない測定結果は画面に残し、繰り返し発声してマイクを塞がない。
      const unchanged=prior?.result && ticket.result && sameSpeech(prior.result,text);
      const moving=(prior || cat) && explore && ticket.result && call.操作!=="会話";
      if(isText && !unchanged && !moving && !(notice && sameSpeech(notice,text)))
        announce?.(text,"通知",ticket.result ? signal : undefined);
      return text;
    }
    // テキストの場合はモデルが書き換えた依頼を実行しない。
    const matches=matchesInput(call);
    if(isText && matches) call.発話=input;
    const same=!prior || !!prior.call && call.操作===prior.call.操作 && call.対象===prior.call.対象 && call.種類===prior.call.種類;
    const chat=matches && (!step || !!cat) && spokenAnswer(call);
    const quiet=!!cat && matches && call.操作==="見守り";
    const accepted=chat || quiet || matches && (explore ?
      loop?.ticket===ticket && ["前進","左回転","右回転","状態確認","停止"].includes(call.操作) :
      !cat && same && (call.操作==="Codex" ? allowRequest(call) : confirmed(call)));
    if(accepted) ticket.call=call;
    else ticket.reason=matches ? "対象外" : "指令不一致";
    // 発話本文・録音・認証情報は出力しない。記録する結果は専用ツールが組み立てたものだけ。
    log("判定",{操作:accepted ? call.操作 : call.操作==="無音" ? "無音" : "対象外",所要ms:Math.round(clock()-started),
      入力方法:prior ? "反復" : isText ? "テキスト" : "音声",画像添付:!!observation,履歴あり:!!history?.length,
      推論レベル:repeating ? "persistent" : "high",途中依頼:!!ticket.voice?.context.指令});
    if(quiet || chat && cat && recent(call.応答)) {
      ticket.result=notice || "静かに見守っています。";
      if(notice) origin?.turn(input,notice);
      if(!prior) inform(ticket.result);
      return ticket.result;
    }
    if(chat) {
      if(cat) {ticket.result=call.応答;remember(call.応答);}
      return respond(call.応答);
    }
    if(call.操作==="無音" && !isText) {ticket.silent=true;return null;}
    if(prior && !matches) return respond("元の指令と一致しないため反復を中断しました。次の指令を待ちます。");
    if(explore && !accepted) return respond(loop?.ticket===ticket ?
      "探索を続けられないため停止します。" : "探索には反復継続をオンにしてください。");
    if(accepted && call.操作==="Codex") {
      if(activeJob) return respond("コーデックスは別の依頼を処理中です。");
      if(candidate && call.種類==="変更" && call.対象!=="速度設定") return respond("前の変更案を先に確認してください。");
      if(ticket.voice && call.種類==="変更") pauseRepeat("音声指令",ticket.voice);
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
    let text="車体の操作か設定の依頼を一つずつ指定してください。";
    if(accepted) {
      let confirmed=false;
      const goal=ticket.voice && lookGoal(call.操作);
      if(ticket.voice && call.操作!=="状態確認") pauseRepeat("音声指令",ticket.voice);
      // 状態確認は実行時に新しい測定値を読み直す。時間の経った操縦指示は実行しない。
      const timely=()=>["停止","状態確認"].includes(call.操作) || clock()-started<12000;
      const expired=()=>{
        ticket.reason="応答期限切れ";
        return "時間が経ったので操作しませんでした。";
      };
      if(!timely()) text=expired();
      else if(!execute) {
        ticket.reason="自律操縦待ち";
        text="車体の操作には、接続してAI自律を選び、自律操縦を有効にしてください。";
      } else if(!observation && call.操作!=="停止") {
        ticket.reason="実行条件";
        text="最新の映像とセンサー値を確認できません。";
      } else {
        progress("車体を確認中");
        // 物音の判定が終わるまで送信が保留された場合も、操縦期限を延長しない。
        text=await execute(call.操作,()=>{confirmed=true;},()=>!signal.aborted && timely());
        if(confirmed && call.操作!=="停止") ticket.result=text;
        else if(!confirmed && text==null && !timely()) text=expired();
        else if(!confirmed) ticket.reason="車体応答未確認";
      }
      if(text) log("操作結果",{操作:call.操作,結果:text,確認済み:confirmed,理由:ticket.reason});
      if(goal && ticket.result && enabled && !loop && incoming===ticket.voice && !signal.aborted &&
          !closed && goal.origin===session) {
        // 応答の読み上げが終わるまで resume は待つ。停止、接続変更、未確認時は復帰しない。
        goal.result=text;
        beginRepeat(goal);
        loop.afterLook=true;
        schedule(loop,750);
      }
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
    if(voice && (voice!==incoming || !enabled || voice.signal.aborted)) return null;
    const signal=AbortSignal.any([cancel,AbortSignal.timeout(25000),...(voice?[voice.signal]:[])]);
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
      const text=await decide(wav,signal,progress,execute,observation,send,undefined,false,voice);
      const spoken=interim && await interim;
      if(!text || signal.aborted || spoken && sameSpeech(notice,text)) return null;
      progress("音声合成中");
      return await say(text,signal);
    } finally {
      if(!turn) voice?.finish();
    }
  }
  async function ask(input,cancel,{execute,observation,announce,allowRepeat=true}={}) {
    if(closed || !checked || typeof input!=="string" || !input.trim() ||
        input.length>200 || /[\p{C}]/u.test(input)) return false;
    pauseRepeat("指令変更");
    if(typed.busy?.()) return false;
    const signal=AbortSignal.any([cancel,AbortSignal.timeout(25000)]);
    const text=await decide(input.trim(),signal,()=>{},execute,observation,announce,undefined,allowRepeat);
    return !!text && !signal.aborted && !closed;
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
    closed=true;
    session?.clear();
    session=undefined;
    activeJob?.abort();
    for(const proc of [run,typed,feedback,speech]) proc.close?.();
  }
  return {startConversation,probe,available:()=>checked,beginSpeech,reply,ask,say,log,repeat,pauseRepeat,repeating:()=>enabled,repeatActive:()=>!!loop,review,resolve,close};
}

module.exports={voicePilot,confirmed,voiceObservation,worker};
