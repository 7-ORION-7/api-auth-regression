import { expect, matrixCase, test } from '../src/case.ts';
import { forgeToken } from '../src/jwt.ts';
import { type Session, unique } from '../src/vampi.ts';

/** Published in VAmPI's config.py and used to sign every token. */
const PUBLISHED_KEY = 'random';

test(...matrixCase('AUTHN-01'), async ({ vampi, security }) => {
  const user = await vampi.newUser('user');
  const wrongPassword = unique('wrong');

  const existing = await vampi.logIn(user.name, wrongPassword);
  const missing = await vampi.logIn(unique('nobody'), wrongPassword);

  // Compare the answers with each other, not with a known message: any difference is enough to tell users apart.
  security(existing, 'a failed login must answer the same whether or not the user exists').toEqual(missing);
});

test(...matrixCase('AUTHN-02'), async ({ vampi, security }) => {
  const owner = await vampi.newUser('owner');
  const target = await vampi.newUser('target');
  const book = await vampi.addBook(owner);

  const invalidTokens: Record<string, (username: string) => string> = {
    missing: () => '',
    malformed: () => 'not-a-token',
    'signed with another key': (username) => forgeToken(username, unique('key')),
    unsigned: (username) => forgeToken(username),
  };

  // VAmPI checks the token inside each operation, so one endpoint says nothing about the rest.
  // Each token names someone allowed to do it. Otherwise the denial could come from the role.
  const replies = [];
  for (const [kind, tokenFor] of Object.entries(invalidTokens)) {
    const as = (username: string): Session => ({ name: `${username} (${kind} token)`, token: tokenFor(username) });
    replies.push(
      { kind, operation: 'read profile', status: (await vampi.whoAmI(as(owner.name))).status },
      { kind, operation: 'read book', status: (await vampi.readBook(as(owner.name), book)).status },
      { kind, operation: 'delete user', status: (await vampi.deleteUser(as('admin'), target)).status },
    );
  }

  const accepted = replies.filter(({ status }) => status !== 401);
  security(accepted, 'no operation may accept a missing or invalid token').toEqual([]);
  expect(await vampi.canLogIn(target), 'the user must still exist').toBe(true);
});

test(...matrixCase('AUTHN-03'), async ({ vampi, security }) => {
  const victim = await vampi.newUser('victim');
  const forged = { name: `${victim.name} (forged token)`, token: forgeToken(victim.name, PUBLISHED_KEY) };

  const reply = await vampi.whoAmI(forged);

  security(reply.body, "a forged token must not open the victim's profile").not.toContain(victim.email);
  expect(reply.status, 'the API must reject the token explicitly').toBe(401);
});

test(...matrixCase('AUTHN-04'), async ({ vampi, security }) => {
  const user = await vampi.newUser('user');
  const register = (username: string) =>
    vampi.send('POST', '/users/v1/register', {
      data: { username, password: unique('pw'), email: `${unique('mail')}@example.com` },
    });

  const taken = await register(user.name);
  const free = await register(unique('free'));

  // Two identical validation errors would also be "the same answer".
  expect(JSON.parse(free.body), 'the free username must be registered').toMatchObject({ status: 'success' });
  security(taken, 'registration must answer the same whether or not the username is taken').toEqual(free);
});
