import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { Mode } from './target.ts';

export type Outcome = 'pass' | 'fail';
export type CaseClass = 'regression' | 'control' | 'residual';

export interface MatrixCase {
  id: string;
  area: 'authentication' | 'authorization';
  class: CaseClass;
  title: string;
  role: string;
  action: string;
  resource: string;
  expected: Record<Mode, Outcome>;
  evidence: string;
  /** Set when the case shows the impact of another one instead of a separate flaw. */
  chained_from?: string;
  owasp: { asvs: string[]; api: string[] };
}

const expectedByClass: Record<CaseClass, Record<Mode, Outcome>> = {
  regression: { secure: 'pass', vulnerable: 'fail' },
  control: { secure: 'pass', vulnerable: 'pass' },
  residual: { secure: 'fail', vulnerable: 'fail' },
};
const areaByPrefix: Record<string, MatrixCase['area']> = { AUTHN: 'authentication', AUTHZ: 'authorization' };
const textFields = ['title', 'role', 'action', 'resource', 'evidence'] as const;

/** Parses the matrix and rejects anything that would make a verdict ambiguous. */
export function parseMatrix(source: string): MatrixCase[] {
  const { cases, retired } = parse(source) as { cases: MatrixCase[]; retired?: { id: string }[] };
  if (!Array.isArray(cases) || cases.length === 0) throw new Error('The matrix has no cases');

  const usedIds = new Set((retired ?? []).map(({ id }) => id));
  for (const entry of cases) {
    const fail = (reason: string) => new Error(`Matrix case ${entry.id}: ${reason}`);

    const prefix = /^(AUTHN|AUTHZ)-\d{2}$/.exec(entry.id)?.[1];
    if (prefix === undefined) throw fail('invalid ID');
    if (usedIds.has(entry.id)) throw fail('the ID is duplicated or retired');
    usedIds.add(entry.id);

    if (entry.area !== areaByPrefix[prefix]) throw fail(`the ID does not belong to area "${entry.area}"`);
    for (const field of textFields) {
      if (typeof entry[field] !== 'string' || entry[field] === '') throw fail(`"${field}" is missing`);
    }

    const required = expectedByClass[entry.class] as Record<Mode, Outcome> | undefined;
    if (required === undefined) throw fail(`unknown class "${entry.class}"`);
    if (entry.expected?.secure !== required.secure || entry.expected?.vulnerable !== required.vulnerable) {
      throw fail(`the expected results do not match class "${entry.class}"`);
    }
    if (!Array.isArray(entry.owasp?.asvs) || !Array.isArray(entry.owasp?.api)) {
      throw fail('"owasp" must list "asvs" and "api"; use [] when there is no clear mapping');
    }
    if (entry.chained_from !== undefined && !cases.some(({ id }) => id === entry.chained_from && id !== entry.id)) {
      throw fail(`"chained_from" points to an unknown case`);
    }
  }
  return cases;
}

export function loadMatrix(): MatrixCase[] {
  return parseMatrix(readFileSync(new URL('../roles-matrix.yaml', import.meta.url), 'utf8'));
}
