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
// ASCII cells never become double-width in a CJK terminal. Matching foreground
// and background colors paint solid cells; monochrome terminals show '#'.
const CHEVRON = ['##    ', '  ##  ', '    ##', '  ##  ', '##    '] as const;

// AiDiy uses the same four-column letter shapes as CODEX, with each lowercase
// i occupying one column. Add exactly one empty cell between adjacent glyphs.
const GLYPHS = [
  [' ## ', '#  #', '####', '#  #', '#  #'], // A
  [' ', '#', ' ', '#', '#'], // i
  ['### ', '#  #', '#  #', '#  #', '### '], // D
  [' ', '#', ' ', '#', '#'], // i
  ['    ', '#  #', '#  #', ' ## ', '##  '], // y
] as const;

const ROWS = CHEVRON.map((_, row) =>
  GLYPHS.map((glyph) => glyph[row]).join(' '),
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
        const row = ROWS[index]!;
        const color = RAINBOW[index];
        const arrowStart = chevron.indexOf('#');
        return (
          <Text key={index} wrap="truncate">
            {Array.from(row.matchAll(/#+| +/g), (run) =>
              run[0].startsWith('#') ? (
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
              {'##'}
            </Text>
          </Text>
        );
      })}
    </Box>
  );
}
