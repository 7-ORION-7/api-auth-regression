import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseMatrix } from './matrix.ts';

const matrix = (changes: Record<string, unknown> = {}, retired: string[] = []) =>
  JSON.stringify({
    cases: [
      {
        id: 'AUTHZ-01',
        area: 'authorization',
        class: 'regression',
        title: 'title',
        role: 'role',
        action: 'read',
        resource: 'GET /',
        expected: { secure: 'pass', vulnerable: 'fail' },
        evidence: 'evidence',
        owasp: { asvs: [], api: [] },
        ...changes,
      },
    ],
    retired: retired.map((id) => ({ id })),
  });

test('accepts a complete case', () => {
  assert.equal(parseMatrix(matrix())[0]?.id, 'AUTHZ-01');
});

test('rejects cases that contradict themselves or reuse a retired ID', () => {
  assert.throws(() => parseMatrix(matrix({}, ['AUTHZ-01'])), /duplicated or retired/);
  assert.throws(() => parseMatrix(matrix({ class: 'control' })), /do not match class "control"/);
  assert.throws(() => parseMatrix(matrix({ area: 'authentication' })), /does not belong to area/);
  assert.throws(() => parseMatrix(matrix({ evidence: '' })), /"evidence" is missing/);
  assert.throws(() => parseMatrix(matrix({ chained_from: 'AUTHZ-99' })), /unknown case/);
});
