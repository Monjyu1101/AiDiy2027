import { describe, expect, it } from 'vitest';
import { aidiyDisplayVersion } from './aidiyDisplayVersion.js';

describe('AiDiy Gemini version display', () => {
  it.each([
    ['0.75.0-nightly.20261208.g47337ee16', true, '0.75.0+aidiy'],
    [
      '0.75.0-nightly.20261208.g47337ee16',
      false,
      '0.75.0-nightly.20261208.g47337ee16',
    ],
    ['1.2.3+aidiy', true, '1.2.3+aidiy'],
    ['unknown', true, 'unknown'],
  ])('formats %s in AiDiy mode %s as %s', (upstream, aidiy, expected) => {
    expect(aidiyDisplayVersion(upstream, aidiy)).toBe(expected);
  });
});
