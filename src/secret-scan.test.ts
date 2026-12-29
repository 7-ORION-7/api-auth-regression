import assert from 'node:assert/strict';
import { test } from 'node:test';
import { incompleteScanReason } from './secret-scan.ts';

test('accepts a scan of the whole history', () => {
  assert.equal(incompleteScanReason('3:26AM INF 10 commits scanned.\n3:26AM INF no leaks found'), undefined);
});

test('rejects a scan that git could not finish, even if gitleaks reports no leaks', () => {
  // Real output: gitleaks 8.30.1 ended with exit code 0.
  const partial = [
    '\u001b[90m3:27AM\u001b[0m \u001b[31mERR\u001b[0m [git] error: unable to open loose object 93944ed1: Permission denied',
    '3:27AM INF 3 commits scanned.',
    '3:27AM INF no leaks found',
  ].join('\n');
  assert.match(incompleteScanReason(partial) ?? '', /unable to open loose object/);
  assert.equal(incompleteScanReason('3:27AM INF 0 commits scanned.\n3:27AM INF no leaks found'), 'no commit was scanned');
  assert.equal(incompleteScanReason(''), 'no commit was scanned');
});
