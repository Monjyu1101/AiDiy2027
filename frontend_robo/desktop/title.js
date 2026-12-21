function setupRoboTitle({api,stop,report}) {
  // AIDE と同じピンの状態管理とパネル切替ドラッグを使用する。
  const $ = id => document.getElementById(id)
  const pin = $('pin'), fold = $('fold'), 最大 = document.querySelector('[data-window="最大"]')
  const 固定操作 = createWindowPinController({api,changed:state => {
    pin.disabled = !state.ready || state.busy || state.locked
    pin.setAttribute('aria-pressed',String(state.pinned))
    pin.title = state.error || (state.pinned ? 'ピン止めを解除（最前面 OFF）' : 'ピン止め（最前面 ON）')
    pin.setAttribute('aria-label',pin.title)
  }})
  pin.onclick = () => 固定操作.toggle()
  固定操作.start()
  window.addEventListener('focus',固定操作.refresh)
  api.最大化(value => {
    最大.classList.toggle('restore',value)
    最大.title = value ? '元のサイズに戻す' : '最大化'
    最大.setAttribute('aria-label',最大.title)
  })

  let 変更番号 = 0
  function 折り畳み表示(閉じた,途中) {
    const 説明 = 閉じた ? 'パネル内容を表示' : 'パネル内容を非表示'
    fold.title = 説明+'（ドラッグで移動）'
    fold.setAttribute('aria-label',説明)
    fold.setAttribute('aria-expanded',String(!閉じた))
    fold.firstElementChild.textContent = 閉じた ? '▶' : '▽'
    document.body.classList.toggle('folded',閉じた)
    document.body.classList.toggle('folding',途中)
    最大.disabled = 閉じた || 途中
    if ($('pcCheck')) $('pcCheck').hidden = 閉じた || 途中
    for (const part of document.querySelectorAll('main,footer')) part.inert = 閉じた || 途中
  }
  async function パネル切替() {
    const 世代 = ++変更番号
    const 閉じる = fold.getAttribute('aria-expanded') === 'true'
    // 操作部が見えない間の走行と自動回転を止め、接続・映像は維持する。
    if (閉じる) stop()
    折り畳み表示(閉じる,true)
    let ok = false
    try { ok = (await api.collapsePanel(閉じる))?.ok }
    catch { report('パネルの表示を切り替えられませんでした。') }
    finally { if (世代 === 変更番号) 折り畳み表示(ok ? 閉じる : !閉じる,false) }
  }
  const 移動操作 = createPanelToggleDrag({api,win:window,toggle:パネル切替})
  fold.onpointerdown = 移動操作.down
  fold.onpointermove = 移動操作.move
  fold.onpointerup = fold.onlostpointercapture = 移動操作.up
  fold.onpointercancel = 移動操作.cancel
  fold.onclick = 移動操作.click
  fold.ondragstart = () => false
  window.addEventListener('pagehide',()=>{ 固定操作.dispose(); 移動操作.dispose() })
}
