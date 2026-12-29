/**
 * Runs every case against both targets and decides whether the suite proves what the
 * matrix declares. Exits with 0 only if it does. It never starts the lab: that would
 * hide a stopped container.
 */
import { loadMatrix } from '../src/matrix.ts';
import { runCases } from '../src/run.ts';
import { modes } from '../src/target.ts';
import { judge } from '../src/verdict.ts';

try {
  // Playwright's own exit code is not used: a detected flaw is red, so it always ends with an error.
  const { report, htmlReport } = runCases('verify', modes);
  const { results, problems } = judge(loadMatrix(), report);

  console.log('\nVerdict\n');
  for (const { case: entry, mode, actual } of results) {
    const expected = entry.expected[mode];
    const mark = actual === expected ? 'ok ' : 'BAD';
    console.log(`  ${mark} ${entry.id}  ${entry.class.padEnd(10)}  ${mode.padEnd(10)}  expected ${expected}, got ${actual}`);
  }
  if (problems.length > 0) console.log(`\nProblems:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`);
  console.log(problems.length === 0 ? '\nVERIFIED: every case behaves as the matrix declares.' : '\nNOT VERIFIED.');
  console.log(`HTML report: ${htmlReport}`);
  process.exitCode = problems.length === 0 ? 0 : 1;
} catch (error) {
  console.error(`\nNOT VERIFIED: ${(error as Error).message}`);
  process.exitCode = 1;
}
