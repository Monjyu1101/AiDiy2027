// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027

// Tiny:bit の専用環境だけを読む。pxt の実行、依存取得、設定の補修は行わない。
import {lstat, readFile} from 'node:fs/promises';
import path from 'node:path';

async function fileExists(file) {
  try { return (await lstat(file)).isFile(); }
  catch (error) { if (error.code === 'ENOENT') return false; throw error; }
}

async function metadata(file) {
  if (!await fileExists(file)) return null;
  try { return JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, '')); }
  catch (error) { if (error instanceof SyntaxError) return {}; throw error; }
}

function packageVersion(pkg, name) {
  return pkg?.name === name && typeof pkg.version === 'string' && /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(pkg.version)
    ? pkg.version : null;
}

export async function inspectMakeCode(root) {
  const modules = path.join(root, 'frontend_robo', 'tinybit', '.tinybit', 'node_modules');
  const cli = path.join(modules, 'pxt', 'cli.js');
  const target = path.join(modules, 'pxt-microbit');
  try {
    const [hasCli, pxt, microbit, targetInfo, settings] = await Promise.all([
      fileExists(cli), metadata(path.join(modules, 'pxt', 'package.json')),
      metadata(path.join(target, 'package.json')), metadata(path.join(target, 'pxtarget.json')),
      metadata(path.join(modules, 'pxtcli.json')),
    ]);
    if (!hasCli && !pxt && !microbit && !targetInfo && !settings) {
      return {状態:'未検出', 説明:'Tiny:bit 専用の MakeCode は未導入です。同梱の .hex を転送するだけなら不要です。'};
    }
    // pxt/cli.js はターゲット配下の pxt-core を優先し、なければ同じ node_modules 直下を使う。
    const core = path.join('pxt-core', 'built', 'pxt.js');
    const hasCore = await fileExists(path.join(target, 'node_modules', core)) || await fileExists(path.join(modules, core));
    const pxtVersion = packageVersion(pxt, 'pxt');
    const targetVersion = packageVersion(microbit, 'pxt-microbit');
    const issues = [];
    if (!hasCli || !pxtVersion) issues.push('pxt CLI');
    if (!targetVersion || targetInfo?.id !== 'microbit') issues.push('pxt-microbit');
    if (!hasCore) issues.push('pxt-core');
    if (settings?.targetdir !== 'pxt-microbit') issues.push('pxtcli.json の targetdir');
    const versions = [pxtVersion && 'pxt ' + pxtVersion, targetVersion && 'pxt-microbit ' + targetVersion];
    return {
      状態:issues.length ? '注意' : 'OK', パス:hasCli ? cli : modules,
      バージョン:versions.filter(Boolean).join(' / ') || null,
      説明:issues.length ? 'Tiny:bit の開発環境を確認してください。不足または設定不備　' + issues.join('、') :
        '専用の MakeCode CLI、コンパイラーと micro:bit ターゲット設定を確認しました。ビルドは実行していません。',
    };
  } catch {
    return {状態:'注意', 説明:'Tiny:bit の MakeCode 専用環境を読み取れません。配置とアクセス権を確認してください。'};
  }
}
