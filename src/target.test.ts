import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { APIRequestContext } from '@playwright/test';
import { assertLabUrl } from './target.ts';
import { Vampi } from './vampi.ts';

test('accepts only the two lab addresses', () => {
  assert.equal(assertLabUrl('http://127.0.0.1:5001'), 'http://127.0.0.1:5001');
  assert.equal(assertLabUrl('http://127.0.0.1:5002/'), 'http://127.0.0.1:5002');
  const refused = [
    '',
    'http://example.com:5001',
    'http://localhost:5001',
    'http://127.0.0.1',
    'http://127.0.0.1:8080',
    'https://127.0.0.1:5001',
    'http://127.0.0.1.example.com:5001',
    'http://127.0.0.1:5001@example.com',
    'http://user@127.0.0.1:5001',
    'http://127.0.0.1:5001/path',
  ];
  for (const url of refused) assert.throws(() => assertLabUrl(url), /Refusing to test/, url);
});

test('the client refuses paths that lead to another host', async () => {
  const request = { fetch: () => assert.fail('a request was sent') } as unknown as APIRequestContext;
  const vampi = new Vampi(request, 'http://127.0.0.1:5001');
  for (const path of ['http://example.com/', '//example.com/', '\\\\example.com/', 'http://127.0.0.1:5002/']) {
    await assert.rejects(vampi.send('GET', path), /Refusing to leave the lab/, path);
  }
});
