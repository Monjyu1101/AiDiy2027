// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

export function テキスト操作を作成(指令, { 判定, 入力欄, 選択, reviewDialog }, host) {
  const { window, document } = host
  const api = window.piecar
  const catPrompt="好奇心旺盛で、活発でおしゃべりな猫のように振る舞って。車体も自由に操作して。";
  // 再起動時に最後に受け付けた指令を入力欄に戻すだけ。再送や反復の開始はしない。
  const lastPromptKey="piecar.最後のテキスト指令";
  function initialPrompt() {
    try {
      const value=window.localStorage?.getItem(lastPromptKey);
      if(value?.trim() && value.length<=200 && !/\p{C}/u.test(value.replaceAll("\n",""))) return value;
    } catch {}
    return catPrompt;
  }
  指令.本文 = initialPrompt()
  let answerVersion = 0, submitting = null, reviewing = null

  function canSendExample() {
    return !指令.本文 && !submitting && 判定().例文可
  }
  function showAnswer(text) {
    ++answerVersion
    指令.返答 = text
  }
  function inputUi() {
    const { bluetooth, repeat, repeatActive, autonomyReady, mic, autonomous, 送信可, 確認不可 } = 判定()
    指令.入力不可 = bluetooth
    指令.例文表示 = canSendExample()
    指令.反復表示 = !指令.例文表示 && repeat
    指令.反復案内 = !autonomyReady ? "共有ログインを確認" : mic ? "音声指令を優先" : "テキスト指令"
    指令.入力例 = bluetooth ? "Wi-Fi Direct で利用できます" :
      repeat && repeatActive ? "新しい指令に切り替える" : catPrompt
    指令.説明 = bluetooth ? "テキスト依頼は Wi-Fi Direct 側で利用できます" :
      !autonomyReady ? "共有OpenAI OAuthのログインを確認してください" :
      "入力内容と、接続時はこの接続の会話履歴・車載画像1枚・センサー値をOpenAIに送ります。車体操作はAI自律で自律操縦中のみ。調査と変更は必要な場合だけCodexに依頼します。"
    const text = 指令.本文.trim()
    const replace = !!text && autonomous && submitting?.autonomous && submitting.text !== text
    指令.送信不可 = !送信可 || !text || (!!submitting && !replace)
    指令.送信表示 = replace ? "切替" : submitting ? "確認中" : "送信"
    指令.確認不可 = 確認不可
  }

  async function sendPrompt(example = false) {
    const value = example ? catPrompt : 指令.本文
    if (document.hidden || !document.hasFocus() || !value.trim()) return
    const { generation, autonomous, 送信可 } = 判定()
    if (example ? !canSendExample() : 指令.送信不可 || !送信可) return
    const previousAnswer = answerVersion
    const request = submitting = { text: value.trim(), autonomous }
    // 送信時にだけ選択する。遅れて返った応答で次の入力やカーソル位置を変えない。
    if (example) 指令.本文 = value
    選択()
    inputUi()
    try {
      const result = await api.ask(request.text, request.autonomous)
      if (submitting !== request) return
      if (result) {
        try { window.localStorage?.setItem(lastPromptKey, request.text) } catch {}
      }
      const now = 判定()
      if (!result && generation === now.generation && !now.bluetooth && previousAnswer === answerVersion) {
        showAnswer(!now.autonomyReady ? "共有ログインを確認してください。" :
          now.connected && request.autonomous ? "依頼を完了できませんでした。車体の接続、映像、距離計の向きを確認してください。" :
          "依頼を受け付けられませんでした。ネットワークと共有ログインを確認してください。")
      }
    } catch {
      const now = 判定()
      if (submitting === request && generation === now.generation && !now.bluetooth) showAnswer("依頼を確認できませんでした。")
    } finally {
      if (submitting === request) { submitting = null; inputUi() }
    }
  }

  function キー操作(event) {
    if (!event.isTrusted || event.defaultPrevented || event.isComposing || event.keyCode === 229) return
    const example = event.key === "Tab"
    if (example) {
      if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
          document.activeElement !== 入力欄 || !指令.例文表示 || !canSendExample()) return
    } else if (event.key !== "Enter" || event.shiftKey) return
    event.preventDefault()
    if (!event.repeat) void sendPrompt(example)
  }

  const 解除 = api.依頼結果(data=>{
    // 走査中の画面更新に依存せず、測定が終わった時点で全方向の結果を一度に表示する。
    const points=data.測距結果?.測定;
    const detail=points?.length>1 ? "　"+points.map(p=>
      (p.角度>0?"+":"")+p.角度+"° "+(p.距離===null?"未取得":p.距離+"cm")).join("　") : "";
    showAnswer(data.本文+detail);
    指令.処理中 = !!data.処理中
    指令.変更案あり = !!data.変更案
  })

  async function 確認(event) {
    if (!event.isTrusted || 指令.確認不可) return
    const data = await api.codexReview()
    if (!data || reviewDialog.open || 判定().確認不可) return
    reviewing = data.id
    指令.見出し = data.対象 + "の変更案"
    指令.変更前 = data.変更前
    指令.変更後 = data.変更後
    指令.保存不可 = 判定().保存不可
    指令.補足 = 指令.保存不可 ? "保存するには自律操縦を解除し、車体を停止してください。" : ""
    reviewDialog.showModal()
  }
  function 閉じる() {
    reviewing = null
    指令.変更前 = 指令.変更後 = ""
  }
  async function 決定(event, 保存) {
    if (!event.isTrusted || !reviewDialog.open || !reviewing || 保存 && (指令.保存不可 || 判定().保存不可)) return
    if (await api.codexResolve(reviewing, 保存)) reviewDialog.close()
    else 指令.補足 = "反映できません。車体の停止状態と元のソースを確認してください。"
  }

  return { 更新: inputUi, 返答: showAnswer, キー操作, 確認, 閉じる, 決定,
    送信(event) { if (event.isTrusted) return sendPrompt() },
    終了() { submitting = null; 解除?.() },
  }
}
