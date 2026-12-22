// 外部カメラは選択した機器の映像だけを取得する。録音・録画は行わない。
function カメラ解放(stream) {
  for (const track of stream?.getTracks() ?? []) track.stop()
}

class 外部カメラ {
  constructor(video, media) {
    this.video = video
    this.media = media
    this.世代 = 0
  }

  async 一覧() {
    const devices = await this.media?.enumerateDevices() ?? []
    return devices.filter(d => d.kind === 'videoinput' && d.deviceId && d.deviceId !== 'default')
  }

  閉じる() {
    this.世代++
    clearTimeout(this.期限)
    if (this.frame != null) this.video.cancelVideoFrameCallback(this.frame)
    this.frame = null
    カメラ解放(this.video.srcObject)
    this.video.srcObject = null
    this.video.hidden = true
  }

  async 開く(deviceId, 受信, 失敗) {
    this.閉じる()
    const 世代 = this.世代
    const 異常 = msg => {
      if (世代 !== this.世代) return
      this.閉じる()
      失敗(msg)
    }
    if (!this.media?.getUserMedia) return 異常('外部カメラを利用できない環境です。')
    try {
      const video = {width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}}
      if (deviceId) video.deviceId = {exact:deviceId}
      const stream = await this.media.getUserMedia({video,audio:false})
      // 許可ダイアログの表示中に閉じたり入力元を変更した場合も、遅れて届いた機器を解放する。
      if (世代 !== this.世代) return カメラ解放(stream)
      const track = stream.getVideoTracks()[0]
      if (!track || track.readyState === 'ended') {
        カメラ解放(stream)
        return 異常('外部カメラが見つかりません。')
      }
      track.addEventListener('ended',()=>異常('外部カメラの接続が切れました。'),{once:true})
      this.video.srcObject = stream
      this.video.hidden = false
      const 監視 = ms => {
        clearTimeout(this.期限)
        this.期限 = setTimeout(()=>異常('外部カメラの映像が止まりました。開き直してください。'),ms)
      }
      監視(6000)
      await this.video.play()
      if (世代 !== this.世代) return
      const 更新 = (now, data) => {
        if (世代 !== this.世代) return
        this.frame = this.video.requestVideoFrameCallback(更新)
        if (track.muted || this.video.readyState < 2) return
        // カメラから取得できるときは撮影時刻を使い、古いフレームで次の走行を始めない。
        const 時刻 = data.captureTime > 0 && data.captureTime <= now ? data.captureTime : now
        if (now - 時刻 > 950) return
        clearTimeout(this.期限) // 映像が一時停止しても、同じ入力での復帰を待つ。
        受信(時刻)
      }
      this.frame = this.video.requestVideoFrameCallback(更新)
    } catch (e) {
      const エラー = {
        NotAllowedError:'Windows の設定でデスクトップアプリのカメラへのアクセスを許可してください。',
        NotFoundError:'外部カメラが見つかりません。接続を確認してください。',
        OverconstrainedError:'選んだカメラが使えません。別のカメラを選んでください。',
        NotReadableError:'外部カメラを開けません。ほかのアプリで使用中か確認してください。'
      }
      異常(エラー[e.name] || '外部カメラを開始できませんでした。')
    }
  }
}

// プレビューは動画のまま表示し、画像判断用の変換は最大毎秒 5 枚、同時に 1 枚だけにする。
function 画像変換器(video) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d',{alpha:false})
  let 変換中 = false, 前回 = -Infinity
  return async function 変換(時刻) {
    if (!ctx || 変換中 || 時刻 - 前回 < 200 || !video.videoWidth || !video.videoHeight) return
    前回 = 時刻
    変換中 = true
    try {
      const scale = Math.min(1, 800 / Math.max(video.videoWidth,video.videoHeight))
      const w = Math.round(video.videoWidth * scale), h = Math.round(video.videoHeight * scale)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.drawImage(video,0,0,w,h)
      const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.78))
      if (blob) return new Uint8Array(await blob.arrayBuffer())
    } finally {
      ctx.clearRect(0,0,canvas.width,canvas.height)
      変換中 = false
    }
  }
}
if (typeof module !== 'undefined') module.exports = { 外部カメラ }
