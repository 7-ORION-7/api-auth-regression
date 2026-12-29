const ASVS = 'https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en';
const API_TOP_10 = 'https://github.com/OWASP/API-Security/blob/master/editions/2023/en';

const asvsChapters: Record<string, string> = {
  '8': '0x17-V8-Authorization.md',
};
const apiRisks: Record<string, string> = {
  'API1:2023': '0xa1-broken-object-level-authorization.md',
};

function lookup(files: Record<string, string>, key: string, reference: string): string {
  const file = files[key];
  if (file === undefined) throw new Error(`No OWASP link for ${reference}`);
  return file;
}

export function asvsUrl(requirement: string): string {
  return `${ASVS}/${lookup(asvsChapters, requirement.split('.')[0] ?? '', `ASVS ${requirement}`)}`;
}

export function apiRiskUrl(risk: string): string {
  return `${API_TOP_10}/${lookup(apiRisks, risk, risk)}`;
}
