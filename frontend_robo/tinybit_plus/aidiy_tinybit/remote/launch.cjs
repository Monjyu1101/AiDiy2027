const { spawn } = require('node:child_process')
const path = require('node:path')
const fs = require('node:fs')
const dir = path.resolve(__dirname,'../../.tinybit/node_modules/electron')
const file = path.join(dir,'path.txt')
const electron = fs.existsSync(file) && path.join(dir,'dist',fs.readFileSync(file,'utf8').trim())
if (!electron || !fs.existsSync(electron)) {
  console.error('リモコンの準備が必要です。frontend_robo フォルダで python _setup.py を実行してください。')
  process.exit(1)
}
if (process.argv.includes('--check')) {
  console.log('aidiy_tinybit / Electron '+require(path.join(dir,'package.json')).version)
  process.exit(0)
}
const child = spawn(electron, [__dirname], { stdio: 'inherit' })
child.on('error', () => { console.error('Electron を起動できません。python _setup.py で環境を確認してください。'); process.exitCode = 1 })
child.on('exit', code => { process.exitCode = code ?? 1 })
