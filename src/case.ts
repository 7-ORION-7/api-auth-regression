import { test as base, expect, type TestDetails } from '@playwright/test';
import { loadMatrix } from './matrix.ts';
import { apiRiskUrl, asvsUrl } from './owasp.ts';
import { Vampi } from './vampi.ts';

const matrix = new Map(loadMatrix().map((entry) => [entry.id, entry]));

/** Title and report details of a case, taken from the matrix so that the test does not repeat them. */
export function matrixCase(id: string): [title: string, details: TestDetails] {
  const entry = matrix.get(id);
  if (entry === undefined) throw new Error(`${id} is not in roles-matrix.yaml`);
  return [
    `${entry.id} ${entry.title}`,
    {
      tag: `@${entry.class}`,
      annotation: [
        { type: 'case', description: entry.id },
        { type: 'resource', description: `${entry.action}: ${entry.resource}` },
        { type: 'a red result proves that', description: entry.evidence },
        ...(entry.chained_from ? [{ type: 'impact of', description: entry.chained_from }] : []),
        ...entry.owasp.asvs.map((item) => ({ type: `ASVS 5.0.0 ${item}`, description: asvsUrl(item) })),
        ...entry.owasp.api.map((item) => ({ type: `OWASP ${item}`, description: apiRiskUrl(item) })),
        ...(entry.owasp.api.length === 0 ? [{ type: 'OWASP API 2023', description: 'no category fits clearly' }] : []),
      ],
    },
  ];
}

interface Fixtures {
  vampi: Vampi;
  /** `expect` for the security claim of the case. Preconditions use plain `expect`. */
  security: <T>(actual: T, claim: string) => ReturnType<typeof expect<T>>;
}

export const test = base.extend<Fixtures>({
  vampi: async ({ request, baseURL }, use, testInfo) => {
    const vampi = new Vampi(request, baseURL);
    await use(vampi);
    await testInfo.attach('http-exchanges', { body: vampi.transcript, contentType: 'text/plain' });
  },

  security: [
    async ({}, use, testInfo) => {
      const id = testInfo.annotations.find(({ type }) => type === 'case')?.description;
      if (id === undefined) throw new Error('Declare the test with matrixCase(id)');
      let checks = 0;
      await use((actual, claim) => {
        checks += 1;
        // `npm run verify` only accepts a red result whose message starts with this ID.
        return expect(actual, `[${id}] ${claim}`);
      });
      if (testInfo.status === 'passed' && checks === 0) {
        throw new Error('The test passed without running any security check');
      }
    },
    { auto: true },
  ],
});

export { expect };
