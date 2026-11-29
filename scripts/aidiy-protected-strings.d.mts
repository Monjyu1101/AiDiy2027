export function readProtectedStrings(cwd: string, home?: string): string[];
export const protectedInputMessage: string;
export function containsProtectedInput(cwd: string, ...texts: unknown[]): boolean;
export function rejectProtectedInput(cwd: string, ...texts: unknown[]): void;
