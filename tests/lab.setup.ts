import { expect, test as setup } from '@playwright/test';
import { TARGET_MODE_ANNOTATION } from '../src/target.ts';
import { Vampi } from '../src/vampi.ts';

const MAX_ATTEMPTS = 5;

setup('prepare lab data', async ({ request, baseURL }, testInfo) => {
  const vampi = new Vampi(request, baseURL);

  // Record what the target says it is. `npm run verify` compares it with what we asked for.
  const home = await vampi.send('GET', '/');
  const { vulnerable } = JSON.parse(home.body) as { vulnerable: unknown };
  const mode = vulnerable === 0 ? 'secure' : vulnerable === 1 ? 'vulnerable' : 'unknown';
  testInfo.annotations.push({ type: TARGET_MODE_ANNOTATION, description: mode });
  console.log(`${baseURL} reports mode: ${mode}`);

  // Whatever answers on this port, only a service that identifies itself as VAmPI gets more requests.
  expect(mode, 'the target must be VAmPI').not.toBe('unknown');

  // VAmPI picks random book titles that must be unique, so about 3% of resets fail with a 500.
  let reset = await vampi.sendRaw('GET', '/createdb');
  for (let attempt = 2; reset.status === 500 && attempt <= MAX_ATTEMPTS; attempt += 1) {
    reset = await vampi.sendRaw('GET', '/createdb');
  }
  expect(reset.status, 'the lab data must be created').toBe(200);

  const list = await vampi.send('GET', '/users/v1');
  const { users } = JSON.parse(list.body) as { users: { username: string }[] };
  expect(users.map(({ username }) => username)).toEqual(['name1', 'name2', 'admin']);
});
