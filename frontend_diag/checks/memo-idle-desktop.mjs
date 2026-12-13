// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {desktopBinary} from '../diag/起動/desktop.mjs';
import {withDesktopCheckProfile} from '../../frontend_aide/scripts/browser-check-cleanup.mjs';

// Electron がプロファイルを解放した後、今回作成したフォルダーだけを親で片付ける。
await withDesktopCheckProfile('memo-idle-',async profile=>{
  const env={...process.env};
  delete env.ELECTRON_RUN_AS_NODE;
  const probe=fileURLToPath(new URL('./memo-idle-probe.cjs',import.meta.url));
  const child=spawn(await desktopBinary(),[probe,profile],{env,windowsHide:true,stdio:['ignore','inherit','inherit','ipc']});
  const [code]=await once(child,'close');
  process.exitCode=code??1;
});
