// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

// 開発用の node_modules を導入していない PC でも同梱画面を照合できる。
export async function 配布物一覧() {
  const files = ['package.json', 'package-lock.json', 'scripts/build-panel.mjs', 'scripts/verify-panel.mjs',
    'index.html', 'main.js', 'App.vue', 'style.css', 'THIRD_PARTY_NOTICES.txt', 'view.js', 'view.css']
  for (const entry of await readdir(resolve(root, 'components'), { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) files.push(relative(root, resolve(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  }
  const records = await Promise.all(files.sort().map(async file => {
    const bytes = await readFile(resolve(root, file))
    const data = /\.(vue|m?js|cjs|html|json|css|txt|svg)$/.test(file) ? bytes.toString('utf8').replace(/\r\n/g, '\n') : bytes
    return [file, createHash('sha256').update(data).digest('hex')]
  }))
  return Object.fromEntries(records)
}

export async function 配布物確認() {
  const expected = JSON.parse(await readFile(resolve(root, 'build-manifest.json'), 'utf8'))
  const actual = await 配布物一覧()
  return Object.keys(expected).length === Object.keys(actual).length &&
    Object.entries(actual).every(([key, hash]) => expected[key] === hash)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!await 配布物確認()) throw Error('ソースと配布画面が一致しません。')
    console.log('Vue パネルのソースと配布画面は一致しています。')
  } catch (error) {
    console.error(error.message, 'この remote フォルダで npm ci と npm run build:panel を実行してください。')
    process.exitCode = 1
  }
}
