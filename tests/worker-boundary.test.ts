import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSessionCookie,
  clearSessionCookie,
  parseJsonBody,
  safeDecodeParam,
  SESSION_COOKIE_NAME
} from '../worker/http.ts';
import { extractSessionToken, hashPassword, hexToBytes, verifyPassword } from '../worker/auth.ts';

test('hashPassword and verifyPassword verify valid credentials and reject tampered hashes', async () => {
  const hash = await hashPassword('SuperSecretPass123');
  assert.equal(await verifyPassword('SuperSecretPass123', hash), true);
  assert.equal(await verifyPassword('WrongPassword', hash), false);
  assert.equal(await verifyPassword('SuperSecretPass123', 'pbkdf2$500$abcd$ef01'), false);
  assert.equal(await verifyPassword('SuperSecretPass123', 'plain$100000$abcd$ef01'), false);
  assert.equal(await verifyPassword('SuperSecretPass123', 'pbkdf2$100000$zz$ef01'), false);
});

test('hexToBytes rejects odd lengths and non-hex characters', () => {
  assert.deepEqual(Array.from(hexToBytes('0aff') ?? []), [10, 255]);
  assert.equal(hexToBytes('abc'), null);
  assert.equal(hexToBytes('zzzz'), null);
  assert.equal(hexToBytes(''), null);
});

test('extractSessionToken supports Bearer header and HttpOnly cookie with length guard', () => {
  const validToken = 'a'.repeat(32);
  const bearerReq = new Request('https://venefit.app/api/clients', {
    headers: { Authorization: `Bearer ${validToken}` }
  });
  assert.equal(extractSessionToken(bearerReq), validToken);

  const cookieReq = new Request('https://venefit.app/api/clients', {
    headers: { Cookie: `other=1; ${SESSION_COOKIE_NAME}=${validToken}; theme=dark` }
  });
  assert.equal(extractSessionToken(cookieReq), validToken);

  const shortReq = new Request('https://venefit.app/api/clients', {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=short` }
  });
  assert.equal(extractSessionToken(shortReq), null);
});

test('session cookie builders enforce HttpOnly, SameSite=Lax, and conditional Secure flag', () => {
  const secure = buildSessionCookie('tok1234567890123456', true);
  assert.match(secure, /HttpOnly/);
  assert.match(secure, /SameSite=Lax/);
  assert.match(secure, /Secure/);

  const local = buildSessionCookie('tok1234567890123456', false);
  assert.match(local, /HttpOnly/);
  assert.doesNotMatch(local, /Secure/);

  const cleared = clearSessionCookie(true);
  assert.match(cleared, /Max-Age=0/);
});

test('parseJsonBody rejects malformed JSON and non-object JSON with HTTP 400', async () => {
  const okRes = await parseJsonBody(
    new Request('https://venefit.app/api/clients', {
      method: 'POST',
      body: JSON.stringify({ name: 'Elena' })
    })
  );
  assert.equal(okRes.ok, true);

  const badJson = await parseJsonBody(
    new Request('https://venefit.app/api/clients', { method: 'POST', body: '{broken' })
  );
  assert.equal(badJson.ok, false);
  assert.equal(badJson.error.status, 400);

  const arrayJson = await parseJsonBody(
    new Request('https://venefit.app/api/clients', { method: 'POST', body: '[1,2,3]' })
  );
  assert.equal(arrayJson.ok, false);
  assert.equal(arrayJson.error.status, 400);
});

test('safeDecodeParam catches invalid percent encoding instead of throwing URIError', () => {
  assert.equal(safeDecodeParam('client%201'), 'client 1');
  assert.equal(safeDecodeParam('%E0%A4%A'), null);
  assert.equal(safeDecodeParam('   '), null);
  assert.equal(safeDecodeParam(undefined), null);
});
