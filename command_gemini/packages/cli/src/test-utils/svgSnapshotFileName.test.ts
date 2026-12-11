/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { svgSnapshotFileName } from './svgSnapshotFileName.js';

describe('SVG snapshot filenames', () => {
  it('preserves existing short names and the exact length boundary', () => {
    expect(svgSnapshotFileName('InputPrompt.test.tsx', 'draw cursor (1)')).toBe(
      'InputPrompt-draw-cursor-1-.snap.svg',
    );
    const atLimit = 'a'.repeat(59);
    expect(svgSnapshotFileName('x.test.ts', atLimit)).toBe(
      'x-' + atLimit + '.snap.svg',
    );
    expect(svgSnapshotFileName('x.test.ts', atLimit + 'a')).toHaveLength(70);
  });

  it('uses stable distinct short names for long near-identical tests', () => {
    const prefix = 'same-'.repeat(35);
    const first = svgSnapshotFileName('InputPrompt.test.tsx', prefix + '1');
    expect(first).toMatch(/^InputPrompt-.*-[a-f0-9]{16}\.snap\.svg$/);
    expect(first).toHaveLength(70);
    expect(svgSnapshotFileName('InputPrompt.test.tsx', prefix + '1')).toBe(first);
    expect(svgSnapshotFileName('InputPrompt.test.tsx', prefix + '2')).not.toBe(first);
  });
});
