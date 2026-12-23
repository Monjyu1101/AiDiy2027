// PieCar 共通。機種・イメージ・対象ディスクの決定と消去確認はメインプロセスで行う。
(() => {
  const api = window.リモコン
  const open = document.getElementById('transfer')
  const dialog = document.createElement('dialog')
  dialog.id = 'sd-write'
  dialog.setAttribute('aria-labelledby','sd-title')
  dialog.innerHTML = [
    '<h2 id="sd-title"><svg viewBox="0 0 24 24" aria-hidden="true">',
    '<path d="M5 9l6-6h7a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM12 6v4m3-4v4M9 16h6"/></svg>SD書き込み</h2>',
    '<div class="sd-source"><span>起動イメージ</span><b id="sd-image"></b><span id="sd-size"></span></div>',
    '<div class="row"><b id="sd-label">書き込み先のSDドライブ</b>',
    '<button type="button" id="sd-refresh">一覧を更新</button></div>',
    '<div id="sd-cards" role="radiogroup" aria-labelledby="sd-label"></div>',
    '<progress id="sd-progress" max="100" aria-label="SD書き込みの進捗" hidden></progress>',
    '<p id="sd-status" role="status" aria-live="polite"></p><p id="sd-note"></p>',
    '<div class="sd-actions"><button type="button" id="sd-close">閉じる</button>',
    '<button type="button" id="sd-start" class="primary" disabled>書き込む</button></div>',
  ].join('')
  document.body.append(dialog)
  const find = name => dialog.querySelector('#sd-' + name)
  const start = find('start'), close = find('close'), refresh = find('refresh')
  const cards = find('cards'), progress = find('progress'), status = find('status')
  let selected, writing = false, loading = false
  const phases = {elevate:'Windows の管理者承認を待っています', check:'起動イメージを照合中',
    lock:'SDカードを再確認中', write:'SDカードに書き込み中', verify:'SDカードを読み戻して照合中',
    mount:'書き込んだカードの起動領域を確認中', setup:'Wi-Fi Direct の初回設定と認証情報を照合中'}
  function message(text, kind = '') {
    status.textContent = text
    status.dataset.kind = kind
  }
  function selectCard(item) {
    const row = document.createElement('label')
    row.innerHTML = '<input type="radio" name="sd-drive"><span><strong></strong><small></small></span><b></b>'
    const radio = row.querySelector('input')
    radio.disabled = item.small
    row.querySelector('strong').textContent = item.drives
    row.querySelector('small').textContent = 'ディスク ' + item.number + '　' + item.name
    row.querySelector('b').textContent = item.size + (item.small ? '（容量不足）' : '')
    radio.onchange = () => {
      selected = item.key
      start.disabled = false
      message('選択したカード全体のデータが消えます。ドライブと容量を確認してください。','warn')
    }
    cards.append(row)
  }
  async function load() {
    if (loading || writing) return
    loading = true
    selected = undefined
    start.hidden = progress.hidden = true
    start.disabled = refresh.disabled = true
    cards.replaceChildren()
    find('image').textContent = '確認中…'
    find('size').textContent = find('note').textContent = ''
    message('SDドライブを探しています…')
    try {
      const result = await api.SDドライブ()
      if (!dialog.open) return
      if (!result) { dialog.close(); return }
      find('image').textContent = result.image
      find('size').textContent = result.size || ''
      find('note').textContent = result.note
      if (result.error) return message(result.error,'error')
      result.cards.forEach(selectCard)
      start.hidden = false
      if (!result.cards.length) message('書き込み可能なSDドライブがありません。\nカードを挿して、書き込み禁止を解除してから一覧を更新してください。')
      else if (result.cards.every(item => item.small)) message('容量が足りません。別のSDカードを挿して一覧を更新してください。','warn')
      else message('USBメモリも表示されることがあります。対象のSDカードを選択してください。')
    } catch {
      find('image').textContent = '確認できません'
      message('SDドライブを確認できませんでした。一覧を更新してください。','error')
    } finally {
      loading = refresh.disabled = false
    }
  }
  api.SD進捗(({phase,percent}) => {
    if (!writing || !Object.hasOwn(phases,phase)) return
    progress.hidden = false
    const pending = ['elevate','lock','mount','setup'].includes(phase)
    if (pending) progress.removeAttribute('value')
    else progress.value = percent
    message(phases[phase] + (pending ? '…' : '　' + percent + '%') + '\n完了するまでカードを抜かないでください。')
  })
  start.onclick = async () => {
    if (writing || loading || !selected) return
    writing = close.disabled = start.disabled = refresh.disabled = cards.inert = true
    try {
      const result = await api.SD書き込み(selected)
      if (result?.cancelled) {
        start.disabled = cards.inert = false
        message('キャンセルしました。SDカードは変更していません。')
        return
      }
      if (!result?.done) throw Error(result?.error || 'ドライブを選び直してください。')
      let detail = 'Windows で安全に取り外してください。'
      if (result.configured === true) {
        const mode = result.drive ? '実車・センサーと手動走行' : '模擬・走行なし'
        detail = '初回設定済み（日本・11ch・' + mode + '）。' + detail +
          '\n車輪を浮かせて起動し、自動再起動後にリモコンから接続してください。'
      } else if (result.configured === false) {
        detail = '初回設定は未実施です。このままでは接続できません。「使い方」の初回設定を行ってください。'
      }
      message('書き込みと読み戻し照合が完了しました。\n' + detail +
        '\nフォーマットを求められたらキャンセルします。', result.configured === false ? 'warn' : 'ok')
    } catch (error) {
      message(error.message,'error')
    } finally {
      writing = close.disabled = refresh.disabled = false
      progress.hidden = true
      if (start.disabled) {
        selected = undefined
        start.hidden = true
        close.focus()
      }
    }
  }
  open.onclick = () => {
    if (open.disabled || dialog.open) return
    dialog.showModal()
    close.focus()
    void load()
  }
  refresh.onclick = () => { cards.inert = false; void load() }
  close.onclick = () => { if (!writing) dialog.close() }
  dialog.oncancel = event => { if (writing) event.preventDefault() }
  dialog.onclose = () => { cards.inert = false }
})()
