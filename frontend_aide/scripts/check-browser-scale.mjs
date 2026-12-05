// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {electronExecutable} from '../viewer/launch-options.mjs';
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const child=spawn(electronExecutable(),[fileURLToPath(new URL('../checks/browser-scale-desktop.cjs',import.meta.url))],{env,windowsHide:true,stdio:['ignore','inherit','inherit','ipc']});
const timer=setTimeout(()=>{child.kill();console.error('Browser倍率試験が時間内に終了しませんでした');},90000);
try{const [code]=await once(child,'exit');process.exitCode=code||0;}finally{clearTimeout(timer);}
