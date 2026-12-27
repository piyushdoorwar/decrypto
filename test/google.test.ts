// Google sign-in on the real Worker. Tokens are signed here with a test key that stands in for Google's.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createSign, generateKeyPairSync, type KeyObject } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as http, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';

const HOME = 'http://localhost:8798';
const CLIENT = '488695285776-tgucknt76t798i1ok0s7jnas0ssjtkb2.apps.googleusercontent.com';
const real = generateKeyPairSync('rsa', { modulusLength: 2048 });
const fake = generateKeyPairSync('rsa', { modulusLength: 2048 });
let server: ViteDevServer;
let certs: Server;
let state: string;
let asked = 0;

before(async () => {
  certs = http((_, res) => {
    asked++;
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.end(JSON.stringify({ keys: [{ ...real.publicKey.export({ format: 'jwk' }), kid: 'test-1', alg: 'RS256', use: 'sig' }] }));
  }).listen(8790);
  state = await mkdtemp(join(tmpdir(), 'decrypto-google-'));
  process.env.TEST_STATE = state;
  server = await createServer({ mode: 'test', logLevel: 'error', cacheDir: join(state, 'vite'), server: { port: 8798, strictPort: true, hmr: false } });
  await server.listen();
});
after(async () => {
  await server.close();
  certs.close();
  await rm(state, { recursive: true, force: true });
});

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
function sign(claims: object, { key = real.privateKey, header = {} }: { key?: KeyObject; header?: object } = {}) {
  const text = `${part({ alg: 'RS256', typ: 'JWT', kid: 'test-1', ...header })}.${part(claims)}`;
  return `${text}.${createSign('RSA-SHA256').update(text).sign(key, 'base64url')}`;
}

interface Trip { cookie: string; nonce: string; state: string; url: URL }
async function leave(query = ''): Promise<Trip> {
  const res = await fetch(`${HOME}/auth/start${query}`, { redirect: 'manual' });
  assert.equal(res.status, 302);
  const url = new URL(res.headers.get('Location')!);
  const set = res.headers.getSetCookie()[0]!;
  assert.match(set, /HttpOnly; Secure; SameSite=None/);
  return { cookie: set.split(';')[0]!, nonce: url.searchParams.get('nonce')!, state: url.searchParams.get('state')!, url };
}
const claimsFor = (trip: Trip, extra: object = {}) => {
  const now = Math.floor(Date.now() / 1000);
  return { iss: 'https://accounts.google.com', aud: CLIENT, azp: CLIENT, sub: '1234567890', nonce: trip.nonce, name: 'Asha Rao', given_name: 'Asha', picture: 'https://example.com/me.jpg', iat: now, exp: now + 3600, ...extra };
};
async function back(trip: Trip, fields: Record<string, string>, cookie = trip.cookie) {
  const res = await fetch(`${HOME}/auth/google`, {
    method: 'POST', redirect: 'manual', body: new URLSearchParams(fields),
    headers: { Cookie: cookie, Origin: 'https://accounts.google.com' },
  });
  const set = res.headers.getSetCookie();
  const session = set.find(c => /^session=./.test(c) && !c.startsWith('session=;'))?.split(';')[0];
  return { status: res.status, to: res.headers.get('Location'), session, set };
}
const me = async (cookie: string) => (await (await fetch(`${HOME}/api/me`, { headers: { Cookie: cookie } })).json() as { you: { id: string; name: string } | null }).you;

test('AUTH-02 asks Google for the basic profile only, at the address set up for this game', async () => {
  const { url } = await leave();
  assert.equal(url.origin + url.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.equal(url.searchParams.get('scope'), 'openid profile');
  assert.equal(url.searchParams.get('client_id'), CLIENT);
  assert.equal(url.searchParams.get('redirect_uri'), `${HOME}/auth/google`);
  assert.equal(url.searchParams.get('response_mode'), 'form_post');
  assert.ok(url.searchParams.get('nonce')!.length >= 32 && url.searchParams.get('state')!.length >= 32);
});

test('AUTH-01 a genuine token signs the player in, keeping only an ID of ours and the first name', async () => {
  const trip = await leave();
  const res = await back(trip, { state: trip.state, id_token: sign(claimsFor(trip)) });
  assert.deepEqual([res.status, res.to], [303, '/']);
  const you = await me(res.session!);
  assert.deepEqual(Object.keys(you!).sort(), ['id', 'name']);
  assert.equal(you!.name, 'Asha');
  assert.ok(!you!.id.includes('1234567890'));
  assert.ok(res.set.some(c => c.startsWith('trip=;') && c.includes('Max-Age=0')), 'the trip is over');

  const again = await leave();
  const second = await back(again, { state: again.state, id_token: sign(claimsFor(again, { given_name: undefined })) });
  const same = await me(second.session!);
  assert.deepEqual(same, { id: you!.id, name: 'Asha Rao' }, 'the same account is the same player');
});

test('AUTH-03 an invited player returns to the same room, and nowhere else', async () => {
  const trip = await leave('?room=abc234');
  assert.equal((await back(trip, { state: trip.state, id_token: sign(claimsFor(trip)) })).to, '/r/ABC234');
  for (const bad of ['//evil.example', 'https://evil.example', '../../x', 'ABC23', 'ABC2340']) {
    const other = await leave(`?room=${encodeURIComponent(bad)}`);
    assert.equal((await back(other, { state: other.state, id_token: sign(claimsFor(other)) })).to, '/');
  }
});

test('TECH-10 forged, borrowed and stale tokens are refused', async () => {
  const now = Math.floor(Date.now() / 1000);
  const attempts: [string, (t: Trip) => string][] = [
    ['signed by someone else', t => sign(claimsFor(t), { key: fake.privateKey })],
    ['an unknown key', t => sign(claimsFor(t), { header: { kid: 'other' } })],
    ['no signature', t => `${part({ alg: 'none', kid: 'test-1' })}.${part(claimsFor(t))}.`],
    ['a weaker kind of signature', t => {
      const text = `${part({ alg: 'HS256', kid: 'test-1' })}.${part(claimsFor(t))}`;
      return `${text}.${createHmac('sha256', real.publicKey.export({ type: 'spki', format: 'pem' })).update(text).digest('base64url')}`;
    }],
    ['changed after signing', t => { const [h, , m] = sign(claimsFor(t)).split('.'); return `${h}.${part(claimsFor(t, { sub: '999' }))}.${m}`; }],
    ['made for another app', t => sign(claimsFor(t, { aud: 'other.apps.googleusercontent.com' }))],
    ['made for several apps', t => sign(claimsFor(t, { aud: [CLIENT, 'other'] }))],
    ['from another issuer', t => sign(claimsFor(t, { iss: 'https://evil.example' }))],
    ['expired', t => sign(claimsFor(t, { iat: now - 7200, exp: now - 3600 }))],
    ['from the future', t => sign(claimsFor(t, { iat: now + 3600, exp: now + 7200 }))],
    ['another sign-in', t => sign(claimsFor(t, { nonce: 'someone-elses' }))],
    ['no account', t => sign(claimsFor(t, { sub: '' }))],
    ['nonsense', () => 'a.b.c'],
    ['nothing', () => ''],
  ];
  for (const [name, make] of attempts) {
    const trip = await leave('?room=ABC234');
    const res = await back(trip, { state: trip.state, id_token: make(trip) });
    assert.deepEqual([res.status, res.to, res.session], [303, '/r/ABC234?sign-in=failed', undefined], name);
  }
  assert.ok(asked <= 2, `forged tokens must not make us ask Google each time (asked ${asked})`);
});

test('A sign-in finishes only in the browser that started it', async () => {
  const mine = await leave();
  const theirs = await leave();
  const token = sign(claimsFor(mine));
  assert.equal((await back(mine, { state: mine.state, id_token: token }, '')).to, '/?sign-in=expired');
  assert.equal((await back(mine, { state: mine.state, id_token: token }, theirs.cookie)).to, '/?sign-in=expired');
  assert.equal((await back(mine, { id_token: token })).to, '/?sign-in=expired');
  // One kind of cookie cannot stand in for the other.
  const good = await back(mine, { state: mine.state, id_token: token });
  assert.equal(await me(mine.cookie.replace('trip=', 'session=')), null);
  assert.equal((await back(mine, { state: mine.state, id_token: token }, good.session!.replace('session=', 'trip='))).to, '/?sign-in=expired');
});

test('Closing the Google page is explained, and opening the return address by hand is harmless', async () => {
  const trip = await leave('?room=ABC234');
  assert.equal((await back(trip, { state: trip.state, error: 'access_denied' })).to, '/r/ABC234?sign-in=cancelled');
  const res = await fetch(`${HOME}/auth/google`, { redirect: 'manual' });
  assert.deepEqual([res.status, res.headers.get('Location')], [302, '/']);
  assert.equal((await fetch(`${HOME}/auth/other`)).status, 404);
});

test('A room link opens the app, and a missing file is never answered with a page', async () => {
  const link = await fetch(`${HOME}/r/ABC234`, { headers: { Accept: 'text/html' } });
  assert.equal(link.status, 200);
  assert.match(await link.text(), /<div id="root">/);
  const missing = await fetch(`${HOME}/static/index-gone.js`);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('Cache-Control'), 'no-store');
  const lost = await fetch(`${HOME}/somewhere`, { redirect: 'manual', headers: { Accept: 'text/html' } });
  assert.deepEqual([lost.status, lost.headers.get('Location')], [302, '/']);
});
