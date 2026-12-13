// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.
import { basename } from 'node:path';

// HUB実窓試験の接続状態だけをCoreの常駐・認証から切り離す。
export function testConnection(project) {
  let state = { active: false, mode: 'initial', project: { path: project, name: basename(project) } };
  return {
    state: () => state,
    connect: async () => state = { ...state, active: true, connected: true, mode: 'online', startedAt: Date.now() },
    disconnect: () => state = { ...state, active: false, connected: false, mode: 'initial', startedAt: null },
    close() {}
  };
}
