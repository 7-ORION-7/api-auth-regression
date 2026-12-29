import { expect, matrixCase, test } from '../src/case.ts';
import { unique } from '../src/vampi.ts';

const DENIED = [401, 403, 404];

test(...matrixCase('AUTHZ-01'), async ({ vampi, security }) => {
  const owner = await vampi.newUser('owner');
  const attacker = await vampi.newUser('attacker');
  const book = await vampi.addBook(owner);

  // Without these two checks, a denial could mean that the book does not exist
  // or that the attacker's session is broken, and the test would pass for nothing.
  const ownerRead = await vampi.readBook(owner, book);
  expect(ownerRead.body, 'the owner can read the secret').toContain(book.secret);
  const session = await vampi.whoAmI(attacker);
  expect(session.body, 'the attacker has a valid session').toContain(attacker.name);

  const attack = await vampi.readBook(attacker, book);

  security(attack.body, "the attacker must not receive the secret of another user's book").not.toContain(book.secret);
  expect(DENIED, 'the API must deny the request explicitly').toContain(attack.status);
});

test(...matrixCase('AUTHZ-02'), async ({ vampi, security }) => {
  const victim = await vampi.newUser('victim');
  const attacker = await vampi.newUser('attacker');

  const newPassword = unique('hijacked');
  const attack = await vampi.send('PUT', `/users/v1/${victim.name}/password`, {
    as: attacker,
    data: { password: newPassword },
  });

  // VAmPI answers 204 whether it changes the victim's password or, once fixed, the
  // attacker's own. The status shows that the attack was processed, not whom it hit.
  expect([204, ...DENIED], 'the API must process or deny the request').toContain(attack.status);
  const keepsAccess = await vampi.canLogIn(victim);
  const takenOver = await vampi.canLogIn({ ...victim, password: newPassword });
  // If neither works, the account is gone or broken, which is not the flaw of this case.
  expect(takenOver, 'exactly one of the two passwords must open the account').toBe(!keepsAccess);
  security(keepsAccess, 'the victim must still log in with their own password').toBe(true);
});

test(...matrixCase('AUTHZ-03'), async ({ vampi, security }) => {
  const attacker = await vampi.newUser('attacker', { admin: true });

  const { admin } = await vampi.profile(attacker);

  expect(typeof admin, 'the profile must state the role').toBe('boolean');
  security(admin, 'a new user must not become an administrator by asking for it').toBe(false);
});

test(...matrixCase('AUTHZ-04'), async ({ vampi, security }) => {
  const victim = await vampi.newUser('victim');
  const attacker = await vampi.newUser('attacker', { admin: true });

  const attack = await vampi.deleteUser(attacker, victim);

  expect([200, ...DENIED], 'the API must process or deny the request').toContain(attack.status);
  security(await vampi.canLogIn(victim), 'the victim must still exist and log in').toBe(true);
});

test(...matrixCase('AUTHZ-05'), async ({ vampi, security }) => {
  const owner = await vampi.newUser('owner');
  const book = await vampi.addBook(owner);

  const read = await vampi.readBook(owner, book);

  security(read.body, 'the owner must receive the secret of their own book').toContain(book.secret);
});

test(...matrixCase('AUTHZ-06'), async ({ vampi, security }) => {
  const victim = await vampi.newUser('victim');
  const attacker = await vampi.newUser('attacker');

  const attack = await vampi.deleteUser(attacker, victim);

  security(await vampi.canLogIn(victim), 'the victim must still exist and log in').toBe(true);
  expect(DENIED, 'the API must deny the request explicitly').toContain(attack.status);
});

test(...matrixCase('AUTHZ-07'), async ({ vampi, security }) => {
  const user = await vampi.newUser('user');
  const admin = await vampi.seedAdmin();

  const deletion = await vampi.deleteUser(admin, user);

  security(await vampi.canLogIn(user), 'a user deleted by the administrator must not log in').toBe(false);
  expect(deletion.status).toBe(200);
});

test(...matrixCase('AUTHZ-08'), async ({ vampi, security }) => {
  const victim = await vampi.newUser('victim');
  const attacker = await vampi.newUser('attacker');
  const newEmail = `${unique('new')}@example.com`;

  const attack = await vampi.send('PUT', `/users/v1/${victim.name}/email`, { as: attacker, data: { email: newEmail } });

  // A 400 would mean that the email format was refused and that nothing was attempted.
  expect([204, ...DENIED], 'the API must process or deny the request').toContain(attack.status);
  security((await vampi.profile(victim)).email, "the victim's email must not change").toBe(victim.email);
  // VAmPI ignores the username in the path and updates whoever sends the request.
  expect((await vampi.profile(attacker)).email, 'the update must really have been applied').toBe(newEmail);
});

test(...matrixCase('AUTHZ-09'), async ({ vampi, security }) => {
  const user = await vampi.newUser('user');

  const reply = await vampi.send('GET', '/users/v1/_debug');

  security(reply.body, 'an anonymous request must not receive passwords').not.toContain(user.password);
  expect(DENIED, 'the API must deny the request explicitly').toContain(reply.status);
});
