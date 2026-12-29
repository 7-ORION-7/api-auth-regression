import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { JSONReport } from '@playwright/test/reporter';
import type { Mode } from './target.ts';

export interface Run {
  report: JSONReport;
  exitCode: number;
  htmlReport: string;
}

/** Runs the cases against the given targets and returns the report of that run, never an older one. */
export function runCases(name: string, targets: readonly Mode[]): Run {
  const reportDir = `reports/${name}`;
  const results = `${reportDir}/results.json`;
  rmSync(reportDir, { recursive: true, force: true });

  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const { error, signal, status } = spawnSync(
    process.execPath,
    [cli, 'test', ...targets.map((mode) => `--project=${mode}`)],
    { stdio: 'inherit', env: { ...process.env, REPORT_DIR: reportDir } },
  );
  if (error) throw error;
  if (signal) throw new Error(`Playwright was stopped by ${signal}`);
  if (!existsSync(results)) throw new Error('Playwright did not write a report; its own error is above');

  return {
    report: JSON.parse(readFileSync(results, 'utf8')) as JSONReport,
    exitCode: status ?? 1,
    htmlReport: `${reportDir}/html/index.html`,
  };
}
