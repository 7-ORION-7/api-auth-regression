import { defineConfig } from '@playwright/test';
import { labUrl, modes } from './src/target.ts';

const reportDir = process.env.REPORT_DIR ?? 'reports/latest';

export default defineConfig({
  testDir: 'tests',
  forbidOnly: true,
  // A retry could turn a real failure into a green result.
  retries: 0,
  // Setups run first and one at a time, so a reset can never delete the data of a running test.
  workers: 1,
  timeout: 15_000,
  outputDir: `${reportDir}/artifacts`,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: `${reportDir}/html` }],
    ['json', { outputFile: `${reportDir}/results.json` }],
  ],
  // Both targets run the same files. The only difference between them is the URL.
  projects: modes.flatMap((mode) => [
    { name: `setup:${mode}`, testMatch: 'lab.setup.ts', use: { baseURL: labUrl(mode) } },
    { name: mode, testMatch: '*.spec.ts', dependencies: [`setup:${mode}`], use: { baseURL: labUrl(mode) } },
  ]),
});
