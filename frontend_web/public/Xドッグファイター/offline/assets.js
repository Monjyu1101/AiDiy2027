(() => {
  const files = globalThis.XFiles = Object.create(null)
  globalThis.XAsset = (name, data) => {
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.ogg') ? 'audio/ogg' : 'application/octet-stream'
    const bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(data)
      : Uint8Array.from(atob(data), ch => ch.charCodeAt(0))
    files[name] = URL.createObjectURL(new Blob([bytes], {type}))
  }
  globalThis.XAssetList = ["amber.png","blue.png","crag.png","cumulus.png","dawn.png","elevation.png","foley.bin","grain.png","grove.png","normal.png","skyline.ogg","squall.png","terrain.png","wave.png"]
})()
