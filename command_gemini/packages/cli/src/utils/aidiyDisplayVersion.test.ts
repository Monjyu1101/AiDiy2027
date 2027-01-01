import { describe, expect, it } from 'vitest';
import { aidiyDisplayVersion } from './aidiyDisplayVersion.js';

describe('AiDiy Gemini version display', () => {
  it.each([
    ['0.76.0-nightly.20261230.g4b0312ccb', true, '0.76.0 (2026.12.31) + AiDiy'],
    [
      '0.76.0-nightly.20261230.g4b0312ccb',
      false,
      '0.76.0-nightly.20261230.g4b0312ccb',
    ],
    ['1.2.3+aidiy', true, '1.2.3 (2026.12.31) + AiDiy'],
    ['0.76.0', true, '0.76.0 (2026.12.31) + AiDiy'],
    ['unknown', true, 'unknown'],
  ])('formats %s in AiDiy mode %s as %s', (upstream, aidiy, expected) => {
    expect(aidiyDisplayVersion(upstream, aidiy)).toBe(expected);
  });
});
