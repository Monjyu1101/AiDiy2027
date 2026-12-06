// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
// Nodeの部品試験専用。実画面のbundleと同じくVueを一つに揃える。
// node --import ./frontend_diag/checks/ui-runtime.mjs --test <checks>
import {createRequire,registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
const require=createRequire(new URL('../ui/package.json',import.meta.url));
const vue=new URL('./index.mjs',pathToFileURL(require.resolve('vue/package.json'))).href;
const commonjs=pathToFileURL(require.resolve('vue')).href;
registerHooks({resolve(specifier,context,nextResolve){
 return specifier==='vue'
  ? {url:context.conditions.includes('import')?vue:commonjs,shortCircuit:true}
  : nextResolve(specifier,context);
}});
