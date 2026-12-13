// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {electronExecutable} from '../viewer/launch-options.mjs';
import {withDesktopCheckProfile} from './browser-check-cleanup.mjs';
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const probe=fileURLToPath(new URL('../checks/browser-scale-desktop.cjs',import.meta.url));
await withDesktopCheckProfile('aidiy-browser-scale-',async profile=>{
  const child=spawn(electronExecutable(),[probe,profile],{env,windowsHide:true,stdio:['ignore','inherit','inherit','ipc']});
  const timer=setTimeout(()=>{child.kill();console.error('Browser倍率試験が時間内に終了しませんでした');},90000);
  try {
    const [code]=await once(child,'close');
    process.exitCode=code??1;
  } finally {
    clearTimeout(timer);
  }
});
