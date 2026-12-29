/**
 * Runs every case against both targets and decides whether the suite proves what the
 * matrix declares. Exits with 0 only if it does. It never starts the lab: that would
 * hide a stopped container.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { JSONReport } from '@playwright/test/reporter';
import { loadMatrix } from '../src/matrix.ts';
import { judge } from '../src/verdict.ts';

const REPORT_DIR = 'reports/verify';
const RESULTS = `${REPORT_DIR}/results.json`;

function run(): JSONReport {
  // A report from an earlier run must never be mistaken for this one.
  rmSync(REPORT_DIR, { recursive: true, force: true });
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  // The exit code is not used: a detected flaw is red, so Playwright always ends with an error.
  const { error, signal } = spawnSync(process.execPath, [cli, 'test'], {
    stdio: 'inherit',
    env: { ...process.env, REPORT_DIR },
  });
  if (error) throw error;
  if (signal) throw new Error(`Playwright was stopped by ${signal}`);
  if (!existsSync(RESULTS)) throw new Error('Playwright did not write a report; its own error is above');
  return JSON.parse(readFileSync(RESULTS, 'utf8')) as JSONReport;
}

try {
  const { lines, problems } = judge(loadMatrix(), run());
  console.log(`\nVerdict\n\n${lines.map((line) => `  ${line}`).join('\n')}\n`);
  if (problems.length > 0) {
    console.log(`Problems:\n${problems.map((problem) => `  - ${problem}`).join('\n')}\n`);
  }
  console.log(problems.length === 0 ? 'VERIFIED: every case behaves as the matrix declares.' : 'NOT VERIFIED.');
  console.log(`HTML report: ${REPORT_DIR}/html/index.html`);
  process.exitCode = problems.length === 0 ? 0 : 1;
} catch (error) {
  console.error(`\nNOT VERIFIED: ${(error as Error).message}`);
  process.exitCode = 1;
}
