// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import {fileURLToPath} from 'node:url';
import {portableInstaller} from './portable.mjs';

export const FFMPEG_IDS = Object.freeze(['ffmpeg','ffprobe','ffplay']);
const script = fileURLToPath(new URL('../../../scripts/windows_ffmpeg.py', import.meta.url));

export const {inspect:inspectFfmpeg, execute:executeFfmpeg} = portableInstaller({
  name:'FFmpeg', script, ids:FFMPEG_IDS, folder:'ffmpeg', timeout:600000,
  unsupported:'Windows x64 専用です。',
  details:{
    パッケージ:'FFmpeg（Gyan Essentials・Windows x64）', 関連項目:FFMPEG_IDS,
    説明:'ffmpeg / ffprobe / ffplay の3本をまとめて操作します。', 規約URL:'https://ffmpeg.org/legal.html',
    確認説明:'配布 ZIP の SHA-256 を照合し、~/.aidiy/bin/ffmpeg/ 直下に配置します。PATH や外部の導入先は変更しません。',
    再導入説明:'配布 ZIP の検証後に3本をまとめて入れ替えます。',
  },
});
