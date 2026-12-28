// Plays through the real Worker and rooms, running on this computer, with one live connection per phone.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import type { Action, View } from '../src/rules.ts';

const PORT = 8799;
const HOME = `http://localhost:${PORT}`;
let server: ViteDevServer;

async function startServer() {
  server = await createServer({ mode: 'test', logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false } });
  await server.listen();
}

before(async () => {
  process.env.TEST_STATE = await mkdtemp(join(tmpdir(), 'decrypto-'));
  await startServer();
});
after(async () => {
  for (const phone of Phone.all) phone.ws?.close();
  await server.close();
  await rm(process.env.TEST_STATE!, { recursive: true, force: true });
});

const post = (path: string, cookie = '', body: unknown = {}, origin = HOME) =>
  fetch(HOME + path, { method: 'POST', headers: { Origin: origin, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const get = (path: string, cookie = '') => fetch(HOME + path, { headers: { Cookie: cookie } });

async function until<T>(what: string, check: () => T | undefined | false | null, ms = process.env.CI ? 15_000 : 5000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() > end) assert.fail(`Timed out waiting for: ${what}`);
    await new Promise(r => setTimeout(r, 10));
  }
}

class Phone {
  static all: Phone[] = [];
  cookie = '';
  id = '';
  view: View | null = null;
  closed: { code: number; reason: string } | null = null;
  ws: WebSocket | null = null;
  sent = 0;
  reactions: string[] = [];
  raw = '';
  replies = new Map<number, { type: string; message?: string; field?: number | null }>();

  static async signIn(name: string) {
    const phone = new Phone();
    Phone.all.push(phone);
    const res = await post('/api/test-sign-in', '', { name });
    assert.equal(res.status, 200);
    phone.cookie = res.headers.get('Set-Cookie')!.split(';')[0]!;
    phone.id = (await res.json() as { you: { id: string } }).you.id;
    return phone;
  }
  /** A second device signed in to the same account. */
  twin() { const p = new Phone(); Phone.all.push(p); p.cookie = this.cookie; p.id = this.id; return p; }

  async open(code: string, origin = HOME) {
    this.view = null;
    this.closed = null;
    const ws = new WebSocket(`${HOME.replace('http', 'ws')}/api/rooms/${code}/live`, { headers: { Cookie: this.cookie, Origin: origin } } as never);
    this.ws = ws;
    ws.onmessage = e => {
      const message = JSON.parse(e.data as string);
      if (message.type === 'view') { this.view = message.view; this.raw = e.data as string; }
      else if (message.type === 'reaction') this.reactions.push(`${message.from === this.id ? 'me' : 'other'} ${message.emoji}`);
      else if (message.type === 'closed') { if (this.ws === ws) this.closed = { code: message.code, reason: message.reason }; }
      else this.replies.set(message.n, message);
    };
    ws.onclose = e => { if (this.ws === ws) this.closed ??= { code: e.code, reason: e.reason }; };
    await until('the room to answer', () => this.view || this.closed);
    return this;
  }
  async send(action: Action) {
    const n = ++this.sent;
    this.ws!.send(JSON.stringify({ n, action }));
    return until(`a reply to ${action.type}`, () => this.replies.get(n));
  }
  async do(action: Action) {
    const reply = await this.send(action);
    assert.equal(reply.type, 'done', `${action.type}: ${reply.message}`);
  }
  get live() { return this.view!.game!.live!; }
  get team() { return this.view!.players.find(p => p.id === this.id)!.team!; }
}

let run = 0;
async function room(count = 4) {
  run++;
  const phones = await Promise.all(Array.from({ length: count }, (_, k) => Phone.signIn(`P${run}-${k}`)));
  const res = await post('/api/rooms', phones[0]!.cookie);
  assert.equal(res.status, 201);
  const { code } = await res.json() as { code: string };
  for (const p of phones) await p.open(code);
  await until('everyone to be listed', () => phones.every(p => p.view!.players.length === count));
  return { code, phones, host: phones[0]! };
}
const all = (phones: Phone[], what: string, check: (p: Phone) => unknown) => until(what, () => phones.every(check));

async function begin(phones: Phone[]) {
  await phones[0]!.do({ type: 'start' });
  for (const p of phones) await p.do({ type: 'ready' });
  await all(phones, 'the first round', p => p.view!.phase === 'clues');
}

test('AUTH-01 rooms need a sign-in, and a forged or changed cookie is refused', async () => {
  assert.equal((await post('/api/rooms')).status, 401);
  const phone = await Phone.signIn('Forger');
  assert.equal((await get('/api/me', phone.cookie)).status, 200);
  const [name, token] = phone.cookie.split('=') as [string, string];
  const [body, mac] = token.split('.') as [string, string];
  const changed = Buffer.from(JSON.stringify({ id: 'someone-else', name: 'X', exp: 9e15 })).toString('base64url');
  for (const bad of [`${changed}.${mac}`, `${body}.AAAA`, body, 'x.y.z', '%%%.%%%']) {
    assert.deepEqual(await (await get('/api/me', `${name}=${bad}`)).json(), { you: null });
  }
});

test('Requests and live connections from another site are refused', async () => {
  const { code, phones } = await room(1);
  assert.equal((await post('/api/rooms', phones[0]!.cookie, {}, 'https://evil.example')).status, 403);
  const other = await Phone.signIn('Elsewhere');
  await other.open(code, 'https://evil.example');
  assert.equal(other.view, null);
});

test('AUTH-05 a player can change their name', async () => {
  const phone = await Phone.signIn('Before');
  const res = await post('/api/name', phone.cookie, { name: '  After   that\u0000 ' });
  const { you } = await res.json() as { you: { id: string; name: string } };
  assert.deepEqual([you.id, you.name], [phone.id, 'After that']);
});

test('ROOM-02 and ROOM-05 codes avoid lookalikes and ignore case', async () => {
  const { code, phones } = await room(1);
  assert.match(code, /^[2-9A-HJKMNP-Z]{6}$/);
  assert.equal((await get(`/api/rooms/${code.toLowerCase()}`, phones[0]!.cookie)).status, 200);
  assert.equal((await get('/api/rooms/ZZZZZZ', phones[0]!.cookie)).status, 404);
  assert.equal((await get('/api/rooms/%00', phones[0]!.cookie)).status, 404);
});

test('ROOM-08 a ninth person is told the room is full', async () => {
  const { code } = await room(8);
  const ninth = await (await Phone.signIn('Ninth')).open(code);
  assert.deepEqual(ninth.closed, { code: 4003, reason: 'This room is full.' });
});

test('ROOM-10 a removed player is disconnected and cannot come back', async () => {
  const { code, phones, host } = await room(3);
  const out = phones[2]!;
  await host.do({ type: 'remove', target: out.id });
  await until('the removal', () => out.closed);
  assert.equal(out.closed!.code, 4003);
  await out.open(code);
  assert.match(out.closed!.reason, /removed you/);
});

test('A full round on six live phones, with nothing secret sent to the wrong one', async () => {
  const { phones, host } = await room(6);
  await begin(phones);
  const givers = phones.filter(p => p.live.code);
  assert.equal(givers.length, 2, 'only the clue-givers receive a code');
  for (const p of phones) {
    const them = phones.find(x => x.team !== p.team)!;
    for (const word of them.view!.game!.words) assert.ok(!p.raw.includes(`"${word}"`));
  }

  const [one, two] = givers as [Phone, Phone];
  const codes = Object.fromEntries(givers.map(g => [g.team, g.live.code!]));
  const refused = await one.send({ type: 'sendClues', clues: ['fine', one.view!.game!.words[0]!, 'good'] });
  assert.equal(refused.field, 1);
  await one.do({ type: 'sendClues', clues: ['q1', 'q2', 'q3'] });
  assert.deepEqual(one.live.sentClues, ['q1', 'q2', 'q3']);
  const teammate = phones.find(p => p.team === one.team && p !== one)!;
  await until('the first team to learn their clues were sent', () => teammate.live.cluesSent[one.team]);
  assert.equal(teammate.live.sentClues, null, 'the clue-giver alone gets the submitted ticket before both teams send');
  await until('the first clues to be noticed', () => two.live.cluesSent[one.team]);
  assert.ok(!two.raw.includes('"q1"'), 'clues wait for both teams');
  await two.do({ type: 'sendClues', clues: ['r1', 'r2', 'r3'] });
  await all(phones, 'the clues', p => p.live.clues?.m && p.live.clues.i);

  for (const giver of givers) {
    const [a, b] = phones.filter(p => p.team === giver.team && p !== giver) as [Phone, Phone];
    const digits = codes[giver.team]!;
    await a.do({ type: 'draft', kind: 'decode', digits: [digits[0]!, 0, 0] });
    await until('the live draft', () => b.live.decode!.digits[0] === digits[0]);
    const rival = phones.find(p => p.team !== giver.team)!;
    assert.ok(!('digits' in rival.live.theyLocked), 'rivals learn only whether a guess is locked');
    await a.do({ type: 'lock', kind: 'decode', digits });
    await b.do({ type: 'lock', kind: 'decode', digits });
  }
  await all(phones, 'the reveal', p => p.view!.phase === 'reveal');
  assert.deepEqual(host.view!.score, { m: { points: 0, words: 0, rounds: 0 }, i: { points: 0, words: 0, rounds: 0 } });
  assert.deepEqual(host.view!.game!.past[0]!.m.code, codes.m);
});

test('AUTH-07 a second device takes over the seat', async () => {
  const { code, phones, host } = await room(4);
  const first = phones[1]!;
  const second = await first.twin().open(code);
  await until('the first device to be told', () => first.closed);
  assert.equal(first.closed!.code, 4000);
  assert.equal(second.view!.players.length, 4);
  await new Promise(r => setTimeout(r, 100));
  assert.ok(host.view!.players.every(p => p.connected), 'the player never looks gone');
  await second.do({ type: 'setTeam', team: second.team });
});

test('NET-01 and NET-03 others see a dropped phone, and it returns to the same step', async () => {
  const { code, phones, host } = await room(4);
  await begin(phones);
  const giver = phones.find(p => p.live.code && p !== host)!;
  const before = giver.live.code;
  giver.ws!.close();
  await until('the drop to show', () => host.view!.players.some(p => p.id === giver.id && !p.connected));
  await giver.open(code);
  assert.deepEqual(giver.live.code, before);
  await until('the return to show', () => host.view!.players.every(p => p.connected));
});

test('TECH-03 a game survives a restart of the server', async () => {
  const { code, phones } = await room(4);
  await begin(phones);
  const words = phones.map(p => p.view!.game!.words);
  const codes = phones.map(p => p.live.code);
  await server.close();
  await startServer();
  const [first, ...rest] = phones as [Phone, Phone, Phone, Phone];
  await first.open(code);
  assert.equal(first.view!.players.filter(p => p.connected).length, 1, 'nobody else looks connected yet');
  for (const p of rest) await p.open(code);
  assert.deepEqual(phones.map(p => p.view!.game!.words), words);
  assert.deepEqual(phones.map(p => p.live.code), codes);
});

test('ROOM-14 a head count for people signed in, and nothing for anyone else', async () => {
  const { code, phones, host } = await room(3);
  await host.do({ type: 'addBot' });
  const look = async (cookie: string) => { const res = await fetch(`${HOME}/api/rooms/${code}`, { headers: { Cookie: cookie } }); return [res.status, await res.json()] as [number, object]; };
  const visitor = await Phone.signIn('Visitor-peek');
  assert.deepEqual(await look(visitor.cookie), [200, { code, host: host.view!.players.find(p => p.id === host.view!.hostId)!.name, people: 3, bots: 1, playing: false, full: false, seated: false }]);
  assert.deepEqual((await look(host.cookie))[1], { code, host: null, people: 2, bots: 1, playing: false, full: false, seated: true });
  const [status, body] = await look('');
  assert.equal(status, 401);
  assert.deepEqual(Object.keys(body), ['message'], 'signed out, the room stays unknown');
  phones[2]!.ws!.close();
  for (let k = 0; k < 40 && (await look(visitor.cookie) as [number, { people: number }])[1].people !== 2; k++) await new Promise(done => setTimeout(done, 50));
  assert.equal((await look(visitor.cookie) as [number, { people: number }])[1].people, 2, 'someone away is not counted');
});

test('UI-24 reactions reach every player after the reveal, and nothing else gets through', async () => {
  const { phones, host } = await room(4);
  const react = (emoji: string) => host.send({ type: 'react', emoji } as never);
  assert.match((await react('🔥')).message!, /after the reveal/);
  await begin(phones);
  assert.match((await react('🔥')).message!, /after the reveal/);
  await host.do({ type: 'stop' });
  assert.match((await react('<b>')).message!, /one of the reactions/);
  const before = host.raw;
  for (let k = 0; k < 5; k++) assert.equal((await react('🔥')).type, 'done');
  await all(phones, 'the reaction', p => p.reactions.length >= 3);
  assert.deepEqual(phones.map(p => p.reactions), phones.map(p => Array(3).fill(p === host ? 'me 🔥' : 'other 🔥')), 'three a second at most');
  assert.equal(host.raw, before, 'the game itself did not change');
});

test('TECH-05 bad messages are refused and leave the room working', async () => {
  const { phones, host } = await room(4);
  const guest = phones[1]!;
  assert.match((await guest.send({ type: 'start' })).message!, /Only the host/);
  assert.match((await guest.send({ type: 'join', name: 'Me' })).message!, /Unknown action/);
  assert.match((await guest.send({ type: 'disconnect' })).message!, /Unknown action/);
  for (const junk of ['', 'null', '[]', '{"n":1}', '{"n":1,"action":{"type":5}}', 'x'.repeat(5000)]) guest.ws!.send(junk);
  await host.do({ type: 'setMinutes', minutes: 3 });
  await until('the change to arrive', () => guest.view!.minutes === 3);
});

test('PUB-04 too many rooms, wrong codes or messages are stopped', async () => {
  const maker = await Phone.signIn('Maker');
  for (let k = 0; k < 10; k++) assert.equal((await post('/api/rooms', maker.cookie)).status, 201);
  assert.equal((await post('/api/rooms', maker.cookie)).status, 429);

  const guesser = await Phone.signIn('Guesser');
  for (let k = 0; k < 20; k++) assert.equal((await get('/api/rooms/ZZZZZZ', guesser.cookie)).status, 404);
  assert.equal((await get('/api/rooms/ZZZZZZ', guesser.cookie)).status, 429);

  const { phones } = await room(1);
  for (let k = 0; k < 100; k++) phones[0]!.ws!.send('{}');
  await until('the flood to be cut off', () => phones[0]!.closed);
  assert.equal(phones[0]!.closed!.code, 4008);
});

test('ROOM-13 an unused room is deleted, and its link says so', async () => {
  const { code, phones } = await room(1); // tests use 3 seconds in place of 24 hours
  const [phone] = phones as [Phone];
  await until('the room to end', () => phone.closed, 8000);
  assert.deepEqual(phone.closed, { code: 4004, reason: 'This room has ended.' });
  await phone.open(code);
  assert.equal(phone.closed!.code, 4004);
  assert.equal((await get(`/api/rooms/${code}`, phone.cookie)).status, 404);
});

test('BOT-02 bots play on their own over a live connection, and stop at the person', async () => {
  const { phones, host } = await room(1);
  assert.equal(host.view!.bots, true);
  for (let k = 0; k < 3; k++) await host.do({ type: 'addBot' });
  await host.do({ type: 'start' });
  await host.do({ type: 'ready' });
  await until('the first round', () => host.view!.phase === 'clues');
  assert.ok(host.live.code, 'the person gives the first clues');
  await host.do({ type: 'sendClues', clues: ['q1', 'q2', 'q3'] });
  await until('the bots to finish round 1', () => host.view!.phase === 'reveal');
  await host.do({ type: 'next' });
  await until('the bots to write clues', () => host.view!.phase === 'guess');
  assert.equal(host.live.decode!.proposedBy, null);
  await host.do({ type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  await host.do({ type: 'lock', kind: 'intercept', digits: [1, 2, 3] });
  await until('a bot to confirm, and the reveal', () => host.view!.phase === 'reveal');
  assert.equal(phones.length, 1);
});
