import { createHmac } from 'node:crypto';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/**
 * Builds a token like the ones VAmPI issues, without logging in. With no key the token
 * is unsigned (`alg: none`), which a server must never accept.
 */
export function forgeToken(username: string, key?: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: key === undefined ? 'none' : 'HS256', typ: 'JWT' });
  const content = `${header}.${encode({ exp: now + 3600, iat: now, sub: username })}`;
  const signature = key === undefined ? '' : createHmac('sha256', key).update(content).digest('base64url');
  return `${content}.${signature}`;
}
