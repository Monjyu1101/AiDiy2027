// The release date belongs to the AiDiy label, not the upstream package or API.
export const AIDIY_DISPLAY_SUFFIX = ' (2026.12.31) + AiDiy';

export function aidiyDisplayVersion(
  upstream: string,
  aidiyLaunch = Boolean(process.env['AIDIY_GEMINI_ROOT']),
): string {
  if (!aidiyLaunch) return upstream;
  const base =
    /^(\d+\.\d+\.\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(
      upstream,
    )?.[1];
  return base ? base + AIDIY_DISPLAY_SUFFIX : upstream;
}
