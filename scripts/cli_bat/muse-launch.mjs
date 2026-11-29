// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
import {resolveMuseInstallation} from '../muse-installation.mjs';
import {listMuseModelIds} from '../muse-models.mjs';

async function selectModel(models, input, output) {
  const menu = createInterface({input, crlfDelay:Infinity});
  try {
    output.write('\nMuse Code model list\n');
    for (const [index, id] of models.entries()) output.write(`  ${index + 1}: ${id}\n`);
    if (!models.length) output.write('  The model list is unavailable. Enter starts the CLI default.\n');
    output.write('  0: Exit\nModel number [Enter: default]: ');
    for await (const line of menu) {
      const answer = line.trim();
      if (answer === '0') return;
      if (!answer) return '';
      if (/^[1-9]\d*$/.test(answer) && Number(answer) <= models.length) {
        return models[Number(answer) - 1];
      }
      output.write('Invalid input. Enter a listed number, or press Enter: ');
    }
  } finally { menu.close(); }
}

export async function launchMuse(args, {input = process.stdin, output = process.stdout,
  resolve = resolveMuseInstallation, list = listMuseModelIds, spawnCli = spawn} = {}) {
  const installation = await resolve();
  if (!installation) {
    output.write('Muse Code was not found. See https://dev.meta.ai/docs/muse-code\n');
    return 1;
  }
  const cliArgs = ['--yolo'];
  if (!args.some(arg => arg === '--model' || arg.startsWith('--model='))) {
    const model = await selectModel(await list({installation}), input, output);
    if (model === undefined) return 0;
    if (model) cliArgs.push('--model', model);
  }
  cliArgs.push(...args);
  return new Promise((resolveExit, reject) => {
    const child = spawnCli(installation.binary, cliArgs, {stdio:'inherit', shell:false});
    child.once('error', reject);
    child.once('close', code => resolveExit(code ?? 1));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { process.exitCode = await launchMuse(process.argv.slice(2)); }
  catch (error) { console.error('Muse Code:', error.message); process.exitCode = 1; }
}
