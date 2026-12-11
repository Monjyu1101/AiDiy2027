/**
 * Keep the upstream build identity for Google requests and diagnostics.
 * Only the AiDiy launcher's user-facing version gets the AiDiy label.
 */
export function aidiyDisplayVersion(
  upstream: string,
  aidiyLaunch = Boolean(process.env['AIDIY_GEMINI_ROOT']),
): string {
  if (!aidiyLaunch) return upstream;
  const base =
    /^(\d+\.\d+\.\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(
      upstream,
    )?.[1];
  return base ? `${base}+aidiy` : upstream;
}
