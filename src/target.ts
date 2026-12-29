export const modes = ['secure', 'vulnerable'] as const;
export type Mode = (typeof modes)[number];

/** Annotation in which the setup records the mode that the target itself reports. */
export const TARGET_MODE_ANNOTATION = 'target-mode';

const LAB_PORTS = ['5001', '5002'];
const DEFAULT_URLS: Record<Mode, string> = {
  secure: 'http://127.0.0.1:5001',
  vulnerable: 'http://127.0.0.1:5002',
};

/**
 * This suite sends real attacks, so it only accepts the lab started by compose.yaml.
 * The check is an allowlist of exact values: `localhost` is refused too, because what it
 * resolves to depends on the machine.
 */
export function assertLabUrl(raw: string): string {
  const url = URL.parse(raw);
  const isLab =
    url !== null &&
    url.protocol === 'http:' &&
    url.hostname === '127.0.0.1' &&
    LAB_PORTS.includes(url.port) &&
    url.href === `${url.origin}/`;
  if (!isLab) {
    throw new Error(`Refusing to test "${raw}": only http://127.0.0.1 on ports ${LAB_PORTS.join(' or ')} is allowed`);
  }
  return url.origin;
}

export function labUrl(mode: Mode): string {
  return assertLabUrl(process.env[`${mode.toUpperCase()}_URL`] ?? DEFAULT_URLS[mode]);
}
