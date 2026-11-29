// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1".
// Commercial use requires prior written consent from all copyright holders.
// See LICENSE for full terms. Thank you for keeping the rules.
// https://github.com/monjyu1101/AiDiy2027
import {listMuseModelIds} from '../../../scripts/muse-models.mjs';

export async function museModels(options) {
  const ids = await listMuseModelIds(options);
  return Object.fromEntries(ids.map(id => [id, `yyyy/mm/dd - ${id}`]));
}
