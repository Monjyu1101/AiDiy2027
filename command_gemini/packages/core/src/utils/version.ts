/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { getPackageJson } from './package.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let versionPromise: Promise<string> | undefined;

/** Keep the upstream nightly identity in the package, not in AiDiy API requests. */
export function aidiyClientVersion(version: string): string {
  if (!process.env['AIDIY_GEMINI_ROOT']) return version;
  return /^(\d+\.\d+\.\d+)(?:[-+ ].*)?$/.exec(version)?.[1] ?? version;
}

export function getVersion(): Promise<string> {
  if (versionPromise) {
    return versionPromise;
  }
  versionPromise = (async () => {
    const pkgJson = await getPackageJson(__dirname);
    return aidiyClientVersion(
      process.env['CLI_VERSION'] || pkgJson?.version || 'unknown',
    );
  })();
  return versionPromise;
}

/** For testing purposes only */
export function resetVersionCache(): void {
  versionPromise = undefined;
}
