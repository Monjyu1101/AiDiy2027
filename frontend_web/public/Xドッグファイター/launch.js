// Standard modules on a server. The file entry point uses the same code
// bundled ahead of time since browsers block imports from local files.
(() => {
  const failed = reason => {
    const label = document.getElementById('load-error')
    label.hidden = false
    label.textContent = '空域を開けません。' + reason
    document.getElementById('loader').hidden = true
    document.getElementById('launch-label').textContent = '読込失敗'
  }
  function load(src, module, done) {
    const s = document.createElement('script')
    if (module) s.type = 'module'
    s.src = src
    if (done) s.onload = done
    s.onerror = () => failed(src + ' を確認してください。')
    document.body.append(s)
  }
  window.flightError = failed
  // Asset scripts run one at a time, then the game starts with all of them ready.
  function loadAssets(names) {
    if (!names.length) return load('offline/flight.js', false)
    load('offline/assets/' + names[0] + '.js', false, () => loadAssets(names.slice(1)))
  }
  if (location.protocol === 'file:') load('offline/assets.js', false, () => loadAssets(window.XAssetList))
  else load('game.js', true)
})()
