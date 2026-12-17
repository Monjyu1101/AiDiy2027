// COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
// Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE for full terms.

import { Box, Text } from 'ink';

const GOLD = '#FFD700';
const RAINBOW = [
  '#64A7FF',
  '#818DF5',
  '#C187E8',
  '#E486BD',
  '#F59A97',
] as const;
// Keep Gemini's original rainbow chevron, also drawn with full cells.
const CHEVRON = ['██    ', '  ██  ', '    ██', '  ██  ', '██    '] as const;

// AiDiy portion of Pi's welcome mark, without Pi's own icon or the trailing
// hyphen. Full terminal cells keep the shape independent of half-block
// alignment and font fallback in the embedded xterm renderer.
const GLYPHS = [
  ['.a.', 'a.a', 'aaa', 'a.a'], // A
  ['a', '.', 'a', 'a'], // i: one terminal column
  ['aa.', 'a.a', 'a.a', 'aa.'], // D
  ['a', '.', 'a', 'a'], // i
  ['a.a', 'a.a', '.aa', 'aa.'], // y
] as const;

const ROWS = ([0, 1, 2, 3] as const).map((row) =>
  GLYPHS.map((glyph) =>
    Array.from(glyph[row], (pixel) =>
      (pixel === 'a' ? '█' : ' ').repeat(glyph[0].length === 1 ? 1 : 2),
    ).join(''),
  ).join(' '),
);

const WORDMARK_WIDTH = ROWS[0]!.length;
const GAP = '  ';
export const AIDIY_WELCOME_LOGO_WIDTH =
  WORDMARK_WIDTH + GAP.length + CHEVRON[0].length;

export function AidiyWelcomeLogo({
  availableColumns,
}: {
  availableColumns: number;
}) {
  if (availableColumns < AIDIY_WELCOME_LOGO_WIDTH) {
    return (
      <Text wrap="truncate">
        <Text bold color={GOLD}>
          AiDiy
        </Text>
        {' '}
        <Text bold color={RAINBOW[2]}>
          {'>'}
        </Text>
      </Text>
    );
  }

  return (
    <Box flexDirection="column" width={AIDIY_WELCOME_LOGO_WIDTH} flexShrink={0}>
      {CHEVRON.map((chevron, index) => {
        const row = ROWS[index] ?? ' '.repeat(WORDMARK_WIDTH);
        const color = RAINBOW[index];
        const arrowStart = chevron.indexOf('█');
        return (
          <Text key={index} wrap="truncate">
            {Array.from(row.matchAll(/█+| +/g), (run) =>
              run[0].startsWith('█') ? (
                <Text key={run.index} color={GOLD} backgroundColor={GOLD}>
                  {run[0]}
                </Text>
              ) : (
                run[0]
              ),
            )}
            {GAP}
            {chevron.slice(0, arrowStart)}
            <Text color={color} backgroundColor={color}>
              {'██'}
            </Text>
          </Text>
        );
      })}
    </Box>
  );
}
