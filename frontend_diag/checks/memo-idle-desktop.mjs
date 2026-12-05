// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import {spawn} from 'node:child_process';import {once} from 'node:events';import {fileURLToPath} from 'node:url';import {desktopBinary} from '../diag/起動/desktop.mjs';
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;const child=spawn(await desktopBinary(),[fileURLToPath(new URL('./memo-idle-probe.cjs',import.meta.url))],{env,windowsHide:true,stdio:['ignore','inherit','inherit','ipc']});const [code]=await once(child,'exit');process.exitCode=code||0;
