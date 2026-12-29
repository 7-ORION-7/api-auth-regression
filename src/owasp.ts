const ASVS = 'https://github.com/OWASP/ASVS/blob/v5.0.0_release/5.0/en';
const API_TOP_10 = 'https://github.com/OWASP/API-Security/blob/master/editions/2023/en';

const asvsChapters: Record<string, string> = {
  '6': '0x15-V6-Authentication.md',
  '8': '0x17-V8-Authorization.md',
  '9': '0x18-V9-Self-contained-Tokens.md',
  '13': '0x22-V13-Configuration.md',
  '15': '0x24-V15-Secure-Coding-and-Architecture.md',
};
const apiRisks: Record<string, string> = {
  'API1:2023': '0xa1-broken-object-level-authorization.md',
  'API2:2023': '0xa2-broken-authentication.md',
  'API3:2023': '0xa3-broken-object-property-level-authorization.md',
  'API5:2023': '0xa5-broken-function-level-authorization.md',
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
