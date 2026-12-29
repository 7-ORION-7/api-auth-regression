import { stripVTControlCharacters } from 'node:util';

/**
 * gitleaks ends with 0 and says "no leaks found" even when git could not read part of the
 * history. Returns why the scan cannot be trusted, or undefined if it covered everything.
 */
export function incompleteScanReason(output: string): string | undefined {
  const lines = stripVTControlCharacters(output).split('\n');
  const error = lines.find((line) => / (ERR|FTL) /.test(line));
  if (error !== undefined) return error.trim();
  const scanned = /(\d+) commits scanned/.exec(lines.join('\n'))?.[1];
  return Number(scanned ?? 0) > 0 ? undefined : 'no commit was scanned';
}
