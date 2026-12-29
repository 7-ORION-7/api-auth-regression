import { stripVTControlCharacters } from 'node:util';
import type { JSONReport, JSONReportSuite } from '@playwright/test/reporter';
import type { MatrixCase, Outcome } from './matrix.ts';
import { type Mode, modes, TARGET_MODE_ANNOTATION } from './target.ts';

type ReportedTest = JSONReportSuite['specs'][number]['tests'][number];

export interface CaseResult {
  case: MatrixCase;
  mode: Mode;
  /** "invalid" means that the result proves nothing: see the problems. */
  actual: Outcome | 'invalid';
}

export interface Verdict {
  results: CaseResult[];
  /** Anything that stops the run from being a valid proof. Empty means the suite behaves as declared. */
  problems: string[];
}

const annotation = (test: ReportedTest, type: string) =>
  test.annotations.find((item) => item.type === type)?.description;

const firstLine = (message = 'no error message') =>
  stripVTControlCharacters(message).replace(/^Error: /, '').split('\n')[0] ?? '';

function collectTests(suites: JSONReportSuite[]): ReportedTest[] {
  return suites.flatMap((suite) => [...suite.specs.flatMap(({ tests }) => tests), ...collectTests(suite.suites ?? [])]);
}

/**
 * Reduces a test to pass or fail, or throws if it proves neither. A failure only counts
 * when every error is the security check of that same case: a stopped container, a
 * broken precondition or a timeout are also red, but they detect nothing.
 */
function outcomeOf(test: ReportedTest, id: string): Outcome {
  if (test.expectedStatus !== 'passed') throw new Error('is skipped or marked as an expected failure');
  const [result, ...retries] = test.results;
  if (result === undefined) throw new Error('did not run');
  if (retries.length > 0) throw new Error('ran more than once');
  if (result.status === 'passed') return 'pass';
  if (result.status !== 'failed') throw new Error(`ended as "${result.status}"`);

  const reasons = result.errors.map(({ message }) => firstLine(message));
  const unrelated = reasons.length === 0 ? 'no error message' : reasons.find((reason) => !reason.startsWith(`[${id}] `));
  if (unrelated !== undefined) throw new Error(`is red for the wrong reason: ${unrelated}`);
  return 'fail';
}

function checkSetup(tests: ReportedTest[], mode: Mode): string[] {
  const setup = tests.find(({ projectName }) => projectName === `setup:${mode}`);
  const result = setup?.results[0];
  if (setup === undefined || result === undefined) return [`${mode}: the setup did not run`];

  const problems: string[] = [];
  if (result.status !== 'passed') problems.push(`${mode}: the setup failed: ${firstLine(result.errors[0]?.message)}`);
  const actual = annotation(setup, TARGET_MODE_ANNOTATION);
  if (actual !== undefined && actual !== mode) problems.push(`${mode}: wrong target, it reports mode "${actual}"`);
  if (actual === undefined && result.status === 'passed') problems.push(`${mode}: the target mode was not recorded`);
  return problems;
}

export function judge(matrix: MatrixCase[], report: JSONReport, targets: readonly Mode[] = modes): Verdict {
  const tests = collectTests(report.suites);
  const results: CaseResult[] = [];
  const problems = report.errors.map(({ message }) => `Playwright: ${firstLine(message)}`);

  for (const mode of targets) {
    problems.push(...checkSetup(tests, mode));
    const reported = tests.filter(({ projectName }) => projectName === mode);

    for (const entry of matrix) {
      const { id, expected } = entry;
      const [test, ...duplicates] = reported.filter((item) => annotation(item, 'case') === id);
      let actual: CaseResult['actual'] = 'invalid';
      try {
        if (test === undefined) throw new Error('has no test');
        if (duplicates.length > 0) throw new Error('has more than one test');
        actual = outcomeOf(test, id);
        if (actual !== expected[mode]) throw new Error(`should ${expected[mode]} but it is a ${actual}`);
      } catch (error) {
        problems.push(`${mode}: ${id} ${(error as Error).message}`);
      }
      results.push({ case: entry, mode, actual });
    }

    const known = new Set(matrix.map(({ id }) => id));
    for (const test of reported) {
      const id = annotation(test, 'case');
      if (id === undefined || !known.has(id)) problems.push(`${mode}: a test is not in the matrix (${id ?? 'no case ID'})`);
    }
  }
  return { results, problems };
}
