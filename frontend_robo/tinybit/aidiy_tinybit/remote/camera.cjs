const http = require('node:http')
const { isIPv4 } = require('node:net')

// 受信先はローカルのカメラだけ。HTTP リダイレクトや任意のパスは受け付けない。
function 接続先(ip) {
  if (typeof ip !== 'string' || !isIPv4(ip) || !/^(192\.168|10\.\d+|172\.(1[6-9]|2\d|3[01]))\./.test(ip))
    throw Error('車載カメラの IP アドレスを確認してください。')
  return { hostname: ip, port: 81, path: '/stream', agent: false }
}

function JPEG抽出(表示) {
  const 開始 = Buffer.from([0xff, 0xd8]), 終了 = Buffer.from([0xff, 0xd9])
  let buf = Buffer.alloc(0), 位置 = 0
  return chunk => {
    buf = Buffer.concat([buf, chunk])
    for (;;) {
      if (!位置) {
        const i = buf.indexOf(開始)
        if (i < 0) { buf = buf.subarray(-1); return }
        buf = buf.subarray(i)
        位置 = 2
      }
      const end = buf.indexOf(終了, 位置)
      if (end < 0) {
        if (buf.length > 2048 * 1024) throw Error('車載カメラの映像形式を確認してください。')
        位置 = Math.max(2, buf.length - 1)
        return
      }
      表示(buf.subarray(0, end + 2))
      buf = buf.subarray(end + 2)
      位置 = 0
    }
  }
}

function カメラ開始(ip, 表示, 異常) {
  const options = 接続先(ip)
  let closed = false, timer, last = -Infinity
  const req = http.get(options, res => {
    if (res.statusCode !== 200) return fail()
    const 追加 = JPEG抽出(frame => {
      if (closed || performance.now() - last < 32) return
      last = performance.now()
      clearTimeout(timer) // 受信が再開できるよう、表示期限はリモコン側で扱う。
      表示(frame)
    })
    res.on('data', chunk => { try { 追加(chunk) } catch { fail() } })
    for (const name of ['aborted', 'error', 'end']) res.on(name, fail)
  })
  function 監視(ms) { clearTimeout(timer); timer = setTimeout(fail, ms) }
  function 閉じる() { closed = true; clearTimeout(timer); req.destroy() }
  function fail() {
    if (closed) return
    閉じる()
    異常('映像が届きません。車載カメラの Wi-Fi と IP アドレスを確認してください。')
  }
  req.on('error', fail)
  監視(6500)
  return 閉じる
}
module.exports = { カメラ開始, 接続先, JPEG抽出 }
