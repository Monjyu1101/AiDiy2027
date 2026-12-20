const { spawn } = require('node:child_process')
const path = require('node:path')
const {python実行} = require('./environment.cjs')

function 音声準備(指定) {
  return new Promise(resolve => {
    const dir = path.resolve(__dirname,'..')
    const p = spawn(python実行,['-B','-X','utf8',path.resolve(dir,'音声合成.py')],
      {cwd:dir,windowsHide:true,timeout:30000,stdio:['pipe','pipe','ignore']})
    let output = ''
    p.stdout.setEncoding('utf8')
    p.stdout.on('data',s=>{ output += s })
    p.stdin.on('error',()=>{})
    p.on('error',()=>resolve({エラー:'専用の Python が見つかりません。frontend_robo で python _setup.py を実行してください。'}))
    p.on('close',()=>{
      try { resolve(JSON.parse(output)) }
      catch { resolve({エラー:'音声変換が完了しません。接続や AiDiy の設定を確認してください。'}) }
    })
    p.stdin.end(JSON.stringify(指定))
  })
}
module.exports = { 音声準備 }
