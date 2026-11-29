// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import {findMuseInstallation} from '../../../scripts/muse-installation.mjs';

export async function inspectMuse(candidates, platform) {
  if (!candidates.length) return {};
  const installed = await findMuseInstallation(candidates, platform);
  return installed ? {状態:'OK',パス:installed.launcher,バージョン:installed.version,説明:'Meta の Muse Code のバージョン記録と CLI 本体を確認しました。'}
    : {状態:'未確認', パス:candidates[0], 説明:'muse は見つかりましたが、Meta の Muse Code の配置とバージョンを照合できませんでした。'};
}
