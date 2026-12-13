// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.

import {fileURLToPath} from 'node:url';
import {portableInstaller} from './portable.mjs';

export const SUMATRA_ID = 'sumatra-pdf';
const script = fileURLToPath(new URL('../../../scripts/windows_sumatra.py', import.meta.url));

export const {inspect:inspectSumatra, execute:executeSumatra} = portableInstaller({
  name:'Sumatra PDF', script, ids:[SUMATRA_ID], folder:'sumatrapdf', timeout:120000,
  unsupported:'WindowsのF文書印刷向けです。',
  details:{
    パッケージ:'Sumatra PDF（AiDiy ポータブル版）',
    説明:'WindowsのF文書印刷用です。通常のブラウザー印刷には不要です。',
    確認説明:'操作対象は ~/.aidiy/bin/sumatrapdf 内の AiDiy 配置版だけです。PATH 上や他の方法で導入した版・利用者設定は変更しません。',
    再導入説明:'公式 ZIP を再取得して照合後に入れ替えます。事前に削除しません。',
  },
});
