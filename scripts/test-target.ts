/**
 * Runs every case against one target and shows the raw result, red cases included.
 * Then it explains which of them are red by design. Any red case ends with an error, as
 * in Playwright: the verdict belongs to `npm run verify`.
 */
import { type CaseClass, loadMatrix } from '../src/matrix.ts';
import { runCases } from '../src/run.ts';
import { modes } from '../src/target.ts';
import { judge } from '../src/verdict.ts';

const explanations: Partial<Record<CaseClass, string>> = {
  regression: 'flaws detected in this target (regression)',
  residual: 'known risks that VAmPI keeps even in secure mode (residual)',
};

const target = modes.find((mode) => mode === process.argv[2]);
if (target === undefined) throw new Error(`Usage: node scripts/test-target.ts ${modes.join('|')}`);

try {
  const { report, exitCode, htmlReport } = runCases(target, [target]);
  const { results, problems } = judge(loadMatrix(), report, [target]);
  const redByDesign = results.filter(({ case: entry, actual }) => actual === 'fail' && entry.expected[target] === 'fail');

  console.log(
    redByDesign.length === 0
      ? `\nTarget "${target}": no case is red by design.`
      : `\nTarget "${target}": ${redByDesign.length} cases are red by design. They do not mean that the suite is broken.`,
  );
  for (const [caseClass, explanation] of Object.entries(explanations)) {
    const cases = redByDesign.filter(({ case: entry }) => entry.class === caseClass);
    if (cases.length > 0) console.log(`\n  ${explanation}:`);
    for (const { case: entry } of cases) console.log(`    ${entry.id}  ${entry.evidence}`);
  }
  console.log(
    problems.length === 0
      ? '\nNothing unexpected.'
      : `\nUNEXPECTED, needs attention:\n${problems.map((problem) => `  - ${problem}`).join('\n')}`,
  );
  console.log(`This is the raw result. The verdict comes from: npm run verify\nHTML report: ${htmlReport}`);
  process.exitCode = problems.length === 0 ? exitCode : 1;
} catch (error) {
  console.error(`\n${(error as Error).message}`);
  process.exitCode = 1;
}
