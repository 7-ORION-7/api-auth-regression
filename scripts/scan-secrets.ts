/**
 * Looks for secrets in the whole git history with gitleaks. Exits with 0 only if it found
 * none and could read every commit.
 */
import { spawnSync } from 'node:child_process';
import { incompleteScanReason } from '../src/secret-scan.ts';

const IMAGE =
  'ghcr.io/gitleaks/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f';

const { stdout, stderr, status, error } = spawnSync(
  'docker',
  [
    ...['run', '--rm', '--network', 'none', '--volume', `${process.cwd()}:/repo:ro`, IMAGE],
    ...['git', '--no-banner', '--redact', '--verbose', '--config', '/repo/.gitleaks.toml', '/repo'],
  ],
  { encoding: 'utf8' },
);
if (error) throw error;
console.log(`${stdout}${stderr}`.trim());

const reason = incompleteScanReason(stderr);
if (reason !== undefined) console.error(`\nINCOMPLETE SCAN, not a valid result: ${reason}`);
process.exitCode = reason === undefined ? (status ?? 1) : 1;
