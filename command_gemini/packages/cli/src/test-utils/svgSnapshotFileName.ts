/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createHash } from 'node:crypto';

const suffix = '.snap.svg';
const maxFileNameLength = 70;

export function svgSnapshotFileName(
  testFile: string,
  snapshotName: string,
): string {
  const sanitize = (name: string) =>
    name.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
  const stem =
    sanitize(testFile.replace(/\.test\.tsx?$/, '')) +
    '-' +
    sanitize(snapshotName);
  if (stem.length + suffix.length <= maxFileNameLength) {
    return stem + suffix;
  }
  // Keep the name recognizable, and distinguish long names with identical prefixes.
  const hash = createHash('sha256').update(stem).digest('hex').slice(0, 16);
  return stem.slice(0, 44) + '-' + hash + suffix;
}
