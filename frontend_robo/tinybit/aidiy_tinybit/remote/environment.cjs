const { execFile } = require('node:child_process')
const { readFile } = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { 接続先 } = require('./camera.cjs')
const cwd = path.resolve(__dirname, '..')
const 専用環境 = path.resolve(cwd,'../.tinybit')
const python実行 = path.join(専用環境,'venv',process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')

function 書込ツール(引数) {
  return new Promise(resolve => {
    // 実際の転送には時間制限を付けない。環境確認は USB が応答しなくても打ち切る。
    execFile(python実行, ['-B','-X','utf8',path.join(cwd,'tinybit_plus.py'),引数],
      {cwd,windowsHide:true,timeout:引数 === '--environment' ? 20000 : 0},
      (err,stdout) => resolve({成功:!err,stdout}))
  })
}

function 診断結果(stdout) {
  const 結果 = {}
  for (const line of stdout.trim().split(/\r?\n/)) {
    try { Object.assign(結果,JSON.parse(line)) } catch {}
  }
  return 結果
}

function 同じネットワーク(ip,一覧) {
  try { 接続先(ip) } catch { return null }
  const 宛先 = ip.split('.')
  return Object.values(一覧).flat().some(n => {
    if (!n || n.internal || n.family !== 'IPv4' || n.address === ip || n.netmask === '0.0.0.0') return false
    const 自局 = n.address.split('.')
    return n.netmask.split('.').every((mask,i) => (自局[i] & mask) === (宛先[i] & mask))
  })
}

async function 版(folder,name) {
  try {
    const data = JSON.parse(await readFile(path.join(folder,'node_modules',name,'package.json'),'utf8'))
    if (data.name === name && /^\d+\.\d+\.\d+$/.test(data.version)) return data.version
  } catch {}
  return null
}

async function 開発環境() {
  // 実行中の Electron 内蔵 Node と、起動用の Node.js は別々に調べる。
  const node = await new Promise(resolve => {
    execFile('node',['-p','JSON.stringify([process.versions.node,process.execPath])'],
      {cwd,windowsHide:true,timeout:12000},(err,out) => {
        try { if (!err) return resolve(JSON.parse(out)) } catch {}
        resolve([])
      })
  })
  const npm = node[1] ? await 版(path.dirname(node[1]),'npm') : null
  const [pxt,microbit] = await Promise.all(['pxt','pxt-microbit'].map(name=>版(専用環境,name)))
  return {node:node[0],npm,pxt,microbit}
}

async function 環境確認(ip) {
  const [python,開発] = await Promise.all([書込ツール('--environment'),開発環境()])
  return {...診断結果(python.stdout),...開発,Electron:process.versions.electron,
    ネットワーク:同じネットワーク(ip,os.networkInterfaces())}
}
module.exports = { 書込ツール,環境確認,同じネットワーク,診断結果,python実行 }
