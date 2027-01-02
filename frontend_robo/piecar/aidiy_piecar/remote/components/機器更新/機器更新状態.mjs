// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// 除去対象の版と署名は表示値から組み立てず、直前の照合で受け取ったものを使う。
export function 機器操作を作成(機器, { render, stop }, host) {
  const { window, document, performance, setTimeout, clearTimeout } = host
  const api = window.piecar
  let moduleSeq = 0, moduleReady = false, moduleTimer, catalogEntry, removal

  function 更新(接続済, 変更不可, 送信不可) {
    機器.非表示 = !接続済 || !機器.一覧.length
    機器.変更不可 = 変更不可
    const cannotChange = !機器.表示中 || !moduleReady || 機器.処理中 || 送信不可
    if (cannotChange || (removal && performance.now() - removal.time > 10000)) removal = null
    機器.送信不可 = cannotChange
    機器.除去不可 = cannotChange || !catalogEntry || !!(removal && performance.now() - removal.time < 500)
    機器.除去確認中 = !!removal
  }

  function moduleMessage(message,warn=false) {
    機器.版=message;
    機器.注意=warn;
  }
  async function inspectModule(action="read",refresh=false) {
    const device=機器.選択;
    if(!機器.表示中 || 機器.処理中 || !機器.一覧.includes(device)) return;
    clearTimeout(moduleTimer);
    const seq=++moduleSeq;
    const expected=catalogEntry;
    機器.処理中=action!=="read";
    if(!refresh) {
      moduleReady=false;
      catalogEntry=null;
      moduleMessage(action==="remove" ? "カタログ除去の署名を確認中…" :
        action==="send" ? "転送・署名確認・試験中…" : "使用中の版を確認中…");
    }
    render();
    try {
      const result=await (action==="remove" ? api.removeModule(device,expected) :
        action==="send" ? api.updateModule(device) : api.moduleStatus(device));
      if(moduleSeq!==seq) return;
      if(!result) throw Error("no result");
      const failed=["rollback","failed","cancelled"].includes(result.state);
      const label=result.state==="rollback" ? "復旧済み" : failed ? "前回は未適用" :
        result.update!==null ? "更新中" : result.state==="removed" ? "除去済み" :
        action==="send" || result.state==="updated" ? "照合済み" : "使用中";
      const version=result.version ? "機器版 "+result.version : "車体アプリ";
      moduleMessage(label+"　"+version+"　"+result.sha.slice(0,8),failed);
      moduleReady=result.update===null;
      const {version:number,highestVersion,sha}=result;
      catalogEntry=number && moduleReady ? {version:number,highestVersion,sha} : null;
      if(removal && (removal.device!==device || removal.version!==number ||
         removal.highestVersion!==highestVersion || removal.sha!==sha)) removal=null;
    } catch {
      if(moduleSeq!==seq) return;
      moduleReady=false;
      moduleMessage(機器.処理中 ? "変更を確認できません。使用中の版を再確認してください。" : "版を取得できません。",true);
    } finally {
      if(moduleSeq===seq) {
        機器.処理中=false;
        render();
        // 確定後に車両側で前の版へ戻ったときも、表示を更新する。
        moduleTimer=setTimeout(()=>{if(seq===moduleSeq) void inspectModule("read",true);},1500);
      }
    }
  }
  function closeModules() {
    if(機器.処理中) return;
    moduleSeq++;
    clearTimeout(moduleTimer);
    機器.表示中=moduleReady=false;
    render();
  }
  function toggle(event) {
    if(!event.isTrusted || 機器.非表示 || 機器.変更不可) return;
    if(機器.表示中) return closeModules();
    機器.表示中=true;
    stop("全体停止");
    機器.選択=機器.一覧.includes("前方距離計") ? "前方距離計" : 機器.一覧[0];
    機器.統計="";
    return inspectModule();
  }
  function send(event) {
    if(!event.isTrusted || !document.hasFocus() || 機器.送信不可) return;
    if(removal) { removal=null; render(); return; }
    return inspectModule("send");
  }
  function remove(event) {
    if(!event.isTrusted || !document.hasFocus() || 機器.除去不可 || !catalogEntry) return;
    const device=機器.選択;
    if(!removal || removal.device!==device || performance.now()-removal.time>10000) {
      removal={...catalogEntry,device,time:performance.now()};
      render();
      return;
    }
    if(performance.now()-removal.time>=500) return inspectModule("remove");
  }

  function 終了() {
    moduleSeq++
    clearTimeout(moduleTimer)
    機器.一覧 = []
    機器.表示中 = 機器.処理中 = moduleReady = false
    removal = catalogEntry = null
  }
  return { 更新, 終了, 切替: toggle, 閉じる: closeModules, 確認: () => inspectModule(),
    送信: send, 除去: remove, 取消() { removal = null } }
}
