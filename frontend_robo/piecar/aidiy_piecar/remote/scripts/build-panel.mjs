// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { compileScript, parse } from '@vue/compiler-sfc'
import { 配布物一覧 } from './verify-panel.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const 表示 = '/*! COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors. See LICENSE and THIRD_PARTY_NOTICES.txt. */'

// Electron の file: でそのまま読み込めるようにする。起動時のコンパイラや外部サイトへの接続は不要。
await build({
  absWorkingDir: root,
  entryPoints: ['main.js'],
  outfile: 'view.js',
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  bundle: true,
  minify: true,
  legalComments: 'eof',
  banner: { js: 表示, css: 表示 },
  define: {
    'process.env.NODE_ENV': '"production"',
    __VUE_OPTIONS_API__: 'false',
    __VUE_PROD_DEVTOOLS__: 'false',
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
  },
  plugins: [{
    name: 'vue-sfc',
    setup(builder) {
      builder.onLoad({ filter: /\.vue$/ }, async ({ path }) => {
        const filename = relative(root, path).replaceAll('\\', '/')
        const { descriptor, errors } = parse(await readFile(path, 'utf8'), { filename })
        if (errors.length) throw errors[0]
        if (descriptor.styles.length) throw Error(filename + ' の CSS は同じフォルダの .css から import してください。')
        const { content } = compileScript(descriptor, {
          id: filename,
          inlineTemplate: true,
          templateOptions: { transformAssetUrls: false },
        })
        return { contents: content, loader: 'js', resolveDir: dirname(path) }
      })
    },
  }],
})
await writeFile(resolve(root, 'build-manifest.json'), JSON.stringify(await 配布物一覧(), null, 2) + '\n')
