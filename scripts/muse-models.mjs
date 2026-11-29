// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import {execFile} from 'node:child_process';
import {promisify, stripVTControlCharacters} from 'node:util';
import {resolveMuseInstallation} from './muse-installation.mjs';

export async function listMuseModelIds({resolve = resolveMuseInstallation, run = promisify(execFile), installation, signal} = {}) {
  try {
    installation ??= await resolve();
    if (!installation) return [];
    const {stdout} = await run(installation.binary, ['exec', '--list-models'], {
      encoding:'utf8', timeout:15000, maxBuffer:256 * 1024, windowsHide:true, shell:false, signal,
    });
    const ids = stripVTControlCharacters(stdout).split(/\r?\n/).map(line => line.trim())
      .filter(id => /^[a-z0-9][a-z0-9._:/-]{0,199}$/i.test(id) && !['auto','same','__proto__','constructor','prototype'].includes(id));
    return [...new Set(ids)];
  } catch {
    return [];
  }
}
