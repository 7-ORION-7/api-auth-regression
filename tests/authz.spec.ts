import { expect, matrixCase, test } from '../src/case.ts';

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

  // No leak is not enough: a server error does not leak anything either.
  expect([401, 403, 404], 'the API must deny the request explicitly').toContain(attack.status);
});
