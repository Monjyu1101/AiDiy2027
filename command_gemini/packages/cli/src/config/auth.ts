/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AuthType,
  getErrorMessage,
  loadApiKey,
  validateVertexLocation,
  activeAiDiyGoogleProvider,
  aidiyBridgeProvider,
  aidiyGoogleApiKey,
  aidiyGeminiRoot,
  aidiyGoogleOAuthApplication,
} from '@google/gemini-cli-core';
import { loadEnvironment, loadSettings } from './settings.js';

const aidiyOAuthClientConfigured = () => {
  const { clientId, clientSecret } = aidiyGoogleOAuthApplication();
  return Boolean(clientId && clientSecret);
};

const aidiyOAuthNotConfigured =
  'Google ログインは対象アカウントと許可済み OAuth アプリの設定が必要です。' +
  '個人向け Google ログインは終了しています。API キーを使う場合は、' +
  'aidiy_gemini --model google_chat/<モデルID> または freeai_chat/<モデルID> で起動してください。';

export async function validateAuthMethod(
  authMethod: string,
): Promise<string | null> {
  const provider = activeAiDiyGoogleProvider();
  if (provider) {
    const expected =
      provider === 'google_oauth'
        ? AuthType.LOGIN_WITH_GOOGLE
        : aidiyBridgeProvider(provider) ? AuthType.GATEWAY : AuthType.USE_GEMINI;
    if (authMethod !== expected)
      return '認証経路を切り替える場合は aidiy_gemini --model <プロバイダ>/<モデルID> で起動してください。';
    if (provider === 'google_oauth' && !aidiyOAuthClientConfigured()) {
      return aidiyOAuthNotConfigured;
    }
    if (provider !== 'google_oauth') {
      try {
        aidiyGoogleApiKey(provider);
      } catch (error) {
        return (error as Error).message;
      }
    }
    return null;
  }
  if (
    process.env['AIDIY_GEMINI_ROOT'] &&
    authMethod === AuthType.LOGIN_WITH_GOOGLE &&
    !aidiyOAuthClientConfigured()
  ) {
    return aidiyOAuthNotConfigured;
  }
  if (aidiyGeminiRoot() && authMethod !== AuthType.LOGIN_WITH_GOOGLE) {
    if (authMethod !== AuthType.USE_GEMINI) return 'AiDiy の区分付きモデルで起動してください。';
    try { aidiyGoogleApiKey('google_chat'); return null; }
    catch (error) { return (error as Error).message; }
  }
  loadEnvironment(loadSettings().merged, process.cwd());
  if (
    authMethod === AuthType.LOGIN_WITH_GOOGLE ||
    authMethod === AuthType.COMPUTE_ADC
  ) {
    return null;
  }

  if (authMethod === AuthType.USE_GEMINI) {
    const key = process.env['GEMINI_API_KEY'] || (await loadApiKey());
    if (!key) {
      return (
        'When using Gemini API, you must specify the GEMINI_API_KEY environment variable.\n' +
        'Update your environment and try again (no reload needed if using .env)!'
      );
    }
    return null;
  }

  if (authMethod === AuthType.USE_VERTEX_AI) {
    const rawVertexLocation = process.env['GOOGLE_CLOUD_LOCATION'];
    if (rawVertexLocation) {
      try {
        validateVertexLocation(rawVertexLocation);
      } catch (error) {
        return getErrorMessage(error);
      }
    }
    const hasVertexProject =
      !!process.env['GOOGLE_CLOUD_PROJECT'] ||
      !!process.env['GOOGLE_CLOUD_PROJECT_ID'];
    const hasVertexLocation = !!rawVertexLocation;
    const hasVertexProjectLocationConfig =
      hasVertexProject && hasVertexLocation;
    const hasGoogleApiKey = !!process.env['GOOGLE_API_KEY'];
    if (!hasVertexProjectLocationConfig && !hasGoogleApiKey) {
      if (hasVertexProject && !hasVertexLocation) {
        return (
          'When using Vertex AI with a Google Cloud project, you must also specify the GOOGLE_CLOUD_LOCATION environment variable (or GOOGLE_API_KEY if using express mode).\n' +
          'Update your environment and try again (no reload needed if using .env)!'
        );
      }
      return (
        'When using Vertex AI, you must specify either:\n' +
        '• GOOGLE_CLOUD_PROJECT and GOOGLE_CLOUD_LOCATION environment variables.\n' +
        '• GOOGLE_API_KEY environment variable (if using express mode).\n' +
        'Update your environment and try again (no reload needed if using .env)!'
      );
    }
    return null;
  }

  return 'Invalid auth method selected.';
}
