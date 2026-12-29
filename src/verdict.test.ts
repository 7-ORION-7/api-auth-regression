import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { JSONReport } from '@playwright/test/reporter';
import { loadMatrix } from './matrix.ts';
import type { Mode } from './target.ts';
import { judge } from './verdict.ts';

const matrix = loadMatrix().filter(({ id }) => id === 'AUTHZ-01');
const LEAK = '\u001b[31mError: [AUTHZ-01] the attacker must not receive the secret\u001b[39m\n\nexpect(received)...';

interface Fake {
  status?: string;
  errors?: string[];
  id?: string;
  expectedStatus?: string;
  annotated?: boolean;
}
const passed: Fake = { status: 'passed' };
const leaked: Fake = { status: 'failed', errors: [LEAK] };

const fakeTest = (projectName: string, annotationType: string, value: string, fake: Fake) => ({
  projectName,
  expectedStatus: fake.expectedStatus ?? 'passed',
  annotations: fake.annotated === false ? [] : [{ type: annotationType, description: value }],
  results: fake.status ? [{ status: fake.status, errors: (fake.errors ?? []).map((message) => ({ message })) }] : [],
});

/** Builds the part of a Playwright JSON report that the verdict reads. */
function problemsWith(secure: Fake[], vulnerable: Fake[], targets: Partial<Record<Mode, string>> = {}, setup = passed): string[] {
  const cases = { secure, vulnerable };
  const tests = (['secure', 'vulnerable'] as const).flatMap((mode) => [
    fakeTest(`setup:${mode}`, 'target-mode', targets[mode] ?? mode, setup),
    ...cases[mode].map((fake) => fakeTest(mode, 'case', fake.id ?? 'AUTHZ-01', fake)),
  ]);
  const report = { errors: [], suites: [{ specs: [], suites: [{ specs: [{ tests }] }] }] };
  return judge(matrix, report as unknown as JSONReport).problems;
}

test('accepts a flaw detected in vulnerable mode and fixed in secure mode', () => {
  assert.deepEqual(problemsWith([passed], [leaked]), []);
});

test('rejects a red result that is not the security check of the case', () => {
  const wrongReasons = [
    'Error: apiRequestContext.fetch: connect ECONNREFUSED 127.0.0.1:5002',
    'Error: the owner can read the secret\n\n> 17 | security(attack.body, "[AUTHZ-01] the attacker...")',
    'Error: [AUTHZ-02] another case',
  ];
  for (const reason of wrongReasons) {
    assert.match(problemsWith([passed], [{ status: 'failed', errors: [reason] }]).join(), /AUTHZ-01 is red for the wrong reason/);
  }
  assert.match(problemsWith([passed], [{ status: 'failed', errors: [LEAK, 'Error: teardown'] }]).join(), /wrong reason: teardown/);
  assert.match(problemsWith([passed], [{ status: 'failed' }]).join(), /wrong reason: no error message/);
});

test('rejects a flaw that is not detected, and a fix that does not work', () => {
  assert.deepEqual(problemsWith([passed], [passed]), ['vulnerable: AUTHZ-01 should fail but it is a pass']);
  assert.deepEqual(problemsWith([leaked], [leaked]), ['secure: AUTHZ-01 should pass but it is a fail']);
});

test('rejects a target that is not in the mode we asked for', () => {
  assert.deepEqual(problemsWith([passed], [leaked], { vulnerable: 'secure' }), [
    'vulnerable: wrong target, it reports mode "secure"',
  ]);
});

test('rejects a setup that failed or did not record the mode', () => {
  const failed: Fake = { status: 'failed', errors: ['Error: the lab data must be created'] };
  assert.match(problemsWith([passed], [leaked], {}, failed).join(), /secure: the setup failed: the lab data must be created/);
  assert.match(problemsWith([passed], [leaked], {}, {}).join(), /secure: the setup did not run/);
  assert.match(problemsWith([passed], [leaked], {}, { ...passed, annotated: false }).join(), /the target mode was not recorded/);
});

test('rejects cases that did not run, timed out or were neutralized', () => {
  assert.match(problemsWith([passed], []).join(), /AUTHZ-01 has no test/);
  assert.match(problemsWith([passed], [{}]).join(), /AUTHZ-01 did not run/);
  assert.match(problemsWith([passed], [{ status: 'timedOut', errors: [LEAK] }]).join(), /ended as "timedOut"/);
  assert.match(problemsWith([passed], [{ ...leaked, expectedStatus: 'failed' }]).join(), /expected failure/);
});

test('rejects duplicated tests and tests that are not in the matrix', () => {
  assert.match(problemsWith([passed, passed], [leaked]).join(), /more than one test/);
  assert.match(problemsWith([passed, { ...passed, id: 'AUTHZ-99' }], [leaked]).join(), /not in the matrix \(AUTHZ-99\)/);
});
