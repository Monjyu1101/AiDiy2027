export function readProtectedStrings(cwd: string, home?: string): Map<string, string>;
export function protectedInputWarning(cwd: string, ...texts: unknown[]): string | undefined;
export function rejectProtectedInput(cwd: string, ...texts: unknown[]): void;
export function protectedMarker(label: string): string;
