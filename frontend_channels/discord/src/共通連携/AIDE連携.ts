/*!
 * -*- coding: utf-8 -*-
 *
 * -------------------------------------------------------------------------
 * COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
 * Licensed under "AiDiy 公開利用ライセンス v1.1".
 * Commercial use requires prior written consent from all copyright holders.
 * See LICENSE for full terms. Thank you for keeping the rules.
 * https://github.com/monjyu1101/AiDiy2027
 * -------------------------------------------------------------------------
 */

import { createRequire } from 'node:module';

// frontend_aide/host は CommonJS。日本語名の export を ESM の静的解析に依存させず読む。
// tsx の require フックでソースを直接共有し、VSIX / out の生成を不要にする。
const require = createRequire(import.meta.url);
export const { 起動解決, コード起動解決, Pi会話引数, 単独コード名, 会話引数, CLI実行 } = require('../../../../frontend_aide/host/src/runner.ts') as typeof import('../../../../frontend_aide/host/src/runner');
export const { コード要求実行 } = require('../../../../frontend_aide/host/src/protocol.ts') as typeof import('../../../../frontend_aide/host/src/protocol');
export const { LiveConnection, 入力レート, 音声入力, 音声操作 } = require('../../../../frontend_aide/host/aidiy_live/src/protocol.ts') as typeof import('../../../../frontend_aide/host/aidiy_live/src/protocol');
export const { ライブ選択エラー } = require('../../../../frontend_aide/host/aidiy_live/src/model-catalog.ts') as typeof import('../../../../frontend_aide/host/aidiy_live/src/model-catalog');
export const { ライブモデル読込, ライブモデル保存, コードモデル読込, コードモデル保存 } = require('../../../../frontend_aide/host/src/model-preferences.ts') as typeof import('../../../../frontend_aide/host/src/model-preferences');
export const { 接続元許可 } = require('../../../../frontend_aide/host/src/forwarded-origin.ts') as typeof import('../../../../frontend_aide/host/src/forwarded-origin');

export const { internalAuthorization } = require('../../../../frontend_aide/host/src/internal-auth.ts') as typeof import('../../../../frontend_aide/host/src/internal-auth');
