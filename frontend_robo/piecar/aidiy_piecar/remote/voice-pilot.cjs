"use strict";

const path=require("node:path");
const {spawn}=require("node:child_process");
const {allowRequest,startJob,applyCandidate}=require("./codex-job.cjs");

// 認証情報、顔の座標、ログ、任意の文字列は添付しない。表示済み画像とセンサー値だけを選ぶ。
function voiceObservation(displayed,t,now=performance.now()) {
  if(!displayed || now<displayed.at || now-displayed.at>=650 || !t?.映像確認) return null;
  const {距離,経過時間,近接,角度,角度変更中,ライン,方向,左輪出力率,右輪出力率}=t;
  return {jpeg:displayed.frame,sensors:{
    距離cm:距離===null ? null : Math.round(距離*100)/100,測定後ms:経過時間,近接,角度,角度変更中,
    ライン:[...ライン],方向,左輪出力率,右輪出力率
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
  // 端末ごとに一つだけ起動し、確認・認識・合成を直列に処理する。中断時は古い応答ごと破棄。
  function run(mode,input,signal,observation,previous,history) {
    return new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      if(pending) throw Error("音声処理中");
      const payload=mode==="listen" || mode==="text" ? {
        ...(mode==="listen" ? {音声:input.toString("base64")} : {テキスト:input.toString("utf8")}),
        ...(observation ? {画像:observation.jpeg.toString("base64"),センサー:observation.sensors} : {}),
        ...(previous ? {直近の結果:previous} : {}),
        ...(history?.length ? {会話履歴:history} : {})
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
  if(操作==="停止") return /^(?:停止|ストップ|止まって|止めて|とまって|とめて|止まれ|動かないで)$/u.test(text);
  if(操作==="状態確認") return true; // 読み取りだけ
  if(操作==="前進") return /^(?:少し|ちょっと)?(?:前進(?:して)?|前(?:に|へ)?(?:少し|ちょっと)?進んで|進んで)$/u.test(text);
  const turn=/^(?:少し|ちょっと)?(左|右)(?:を|に|へ)?(?:少し|ちょっと)?(?:向いて|むいて|向け|回って|まわって|回転(?:して)?|向きを変えて)$/u.exec(text);
  return !!turn && 操作===turn[1]+"回転";
}

// Wi-Fi の制御接続ごとに作る。履歴は文字だけで、過去の録音・画像・センサー・コードは含めない。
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

function voicePilot({decode,run=worker(),typed=worker(),feedback=worker(),job=startJob,apply=applyCandidate,
                     clock=()=>performance.now(),log=()=>{},report=()=>{},preloadText=false}) {
  let checking,checked=false,recheck=0,activeJob,candidate,revision=0,closed=false;
  let session,notifications=Promise.resolve(),reportId=0;
  function startConversation(signal) {
    if(closed || signal.aborted) return;
    session?.clear();
    reportId++;
    const connected=session=conversation();
    signal.addEventListener("abort",()=>{
      connected.clear();
      if(session===connected) {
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
  async function finish(call,受付,signal,announce,origin,turn) {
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
    // 完了の表示・音声・次の依頼はOAuthの受領待ちで止めない。通知専用のパイプは発生順に使う。
    const id=reportId;
    notifications=notifications.then(()=>notify({種類,対象,発話,呼出ID,受付,状態,報告},id,origin));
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
        recheck=clock()+(ok ? 60000 : 10000);
        return ok;
      }).finally(()=>{checking=null;});
    return checking;
  }
  async function decide(input,signal,progress,execute,observation,announce) {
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
    const data=isText ? await typed("text",Buffer.from(input),signal,observation,previous,history) :
      await run("listen",input,signal,observation,previous,history);
    signal.throwIfAborted();
    if(origin!==session || closed) return null;
    const call=JSON.parse(data.toString("utf8"));
    let turn;
    function respond(text) {
      signal.throwIfAborted();
      if(!text || closed || origin!==session) return null;
      const utterance=isText ? input : call.発話;
      if(utterance) turn=origin?.turn(utterance,text);
      inform(text);
      if(isText) announce?.(text);
      return text;
    }
    // テキストの場合はモデルが書き換えた依頼を実行しない。
    const matches=!isText || input.normalize("NFKC")===call.発話?.normalize("NFKC");
    if(isText && matches) call.発話=input;
    const accepted=matches && (call.操作==="Codex" ? allowRequest(call) : confirmed(call));
    // 発話本文・録音・認証情報は出力しない。記録する結果は専用ツールが組み立てたものだけ。
    log("判定",{操作:accepted ? call.操作 : call.操作==="無音" ? "無音" : "対象外",所要ms:Math.round(clock()-started),履歴あり:!!history?.length});
    if(call.操作==="無音" && !isText) return null;
    if(accepted && call.操作==="Codex") {
      if(activeJob) return respond("コーデックスは別の依頼を処理中です。");
      if(candidate && call.種類==="変更" && call.対象!=="速度設定") return respond("前の変更案を先に確認してください。");
      const 受付=call.対象+"の"+call.種類+"依頼を、コーデックスで処理開始しました。";
      const 入力方法=isText?"テキスト":"音声";
      activeJob=new AbortController();
      log("Codex開始",{種類:call.種類,対象:call.対象,入力方法,画像添付:!!observation,履歴あり:!!history?.length});
      respond(受付);
      // OAuthの判定と同じ時点の履歴・観測だけを使い、今の依頼や受付を二重に渡さない。
      const request={...call,入力方法,observation,history,previous:previous?.対象===call.対象 ? previous : undefined};
      void finish(request,受付,activeJob.signal,announce,origin,turn);
      return 受付;
    }
    let text="車体の操作か設定の依頼を一つずつ指定してください。";
    if(accepted) {
      // 状態確認は実行時に新しい測定値を読み直す。時間の経った走行指示は実行しない。
      if(clock()-started>=12000 && !["停止","状態確認"].includes(call.操作)) text="時間が経ったので操作しませんでした。";
      else if(!execute) text="車体の操作には、接続してAI自律を選び、自動操縦を有効にしてください。";
      else if(!observation && call.操作!=="停止") text="最新の映像とセンサー値を確認できません。";
      else {
        progress("車体を確認中");
        text=await execute(call.操作);
      }
      if(text) log("操作結果",{操作:call.操作,結果:text});
    }
    return respond(text);
  }
  async function say(text,signal) {
    if(checking) await checking;
    signal.throwIfAborted();
    const mp3=await run("speak",Buffer.from(text.replaceAll("%","パーセント"),"utf8"),signal);
    signal.throwIfAborted();
    if(!mp3.length) throw Error("音声合成失敗");
    return decode(mp3,signal);
  }
  async function reply(wav,cancel,progress,execute,observation,announce) {
    const signal=AbortSignal.any([cancel,AbortSignal.timeout(25000)]);
    const text=await decide(wav,signal,progress,execute,observation,announce);
    if(!text || signal.aborted) return null;
    progress("音声合成中");
    return say(text,signal);
  }
  async function ask(input,cancel,{execute,observation,announce}={}) {
    if(closed || !checked || typed.busy?.() || typeof input!=="string" || !input.trim() ||
        input.length>200 || /[\p{C}]/u.test(input)) return false;
    const signal=AbortSignal.any([cancel,AbortSignal.timeout(25000)]);
    const text=await decide(input.trim(),signal,()=>{},execute,observation,announce);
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
    closed=true;
    session?.clear();
    session=undefined;
    activeJob?.abort();
    for(const proc of [run,typed,feedback]) proc.close?.();
  }
  return {startConversation,probe,available:()=>checked,reply,ask,say,log,review,resolve,close};
}

module.exports={voicePilot,confirmed,voiceObservation,worker};
