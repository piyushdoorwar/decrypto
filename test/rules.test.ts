import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  act, clueError, endsAt, judge, newRoom, nextTick, skipAt, startProblem, tick, view,
  type Action, type GuessKind, type State, type Team,
} from '../src/rules.ts';
import { WORDS } from '../src/words.ts';

const MIN = 60_000;

/** A seeded generator, so a failure can be repeated. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Table {
  now = 1_000_000;
  state: State;
  random: () => number;
  words: readonly string[] = WORDS;
  constructor(ids = ['a', 'b', 'c', 'd'], seed = 1) {
    this.random = seeded(seed);
    this.state = newRoom(this.now);
    for (const id of ids) this.join(id);
  }
  do(id: string, action: Action) {
    this.state = act(this.state, id, action, this);
    return this;
  }
  join(id: string) { this.now += 1; return this.do(id, { type: 'join', name: id.toUpperCase(), photo: null }); }
  wait(ms: number) { this.now += ms; this.state = tick(this.state, this.now); return this; }
  see(id: string) { return view(this.state, id, this.now); }
  fails(id: string, action: Action, message: RegExp) {
    const before = structuredClone(this.state);
    assert.throws(() => this.do(id, action), { name: 'RuleError', message });
    assert.deepEqual(this.state, before, 'a refused action changes nothing');
  }
  get game() { return this.state.game!; }
  get round() { return this.game.rounds.at(-1)!; }
  team(t: Team) { return this.state.players.filter(p => p.team === t).map(p => p.id); }
  giver(t: Team) { return this.round.halves[t].giver; }
  guesser(t: Team) { return this.team(t).find(id => id !== this.giver(t))!; }
  begin() {
    this.do(this.state.hostId!, { type: 'start' });
    for (const p of this.state.players) if (p.team) this.do(p.id, { type: 'ready' });
    return this;
  }
  n = 0;
  clues() { for (const t of ['m', 'i'] as const) this.do(this.giver(t), { type: 'sendClues', clues: [`q${this.n++}`, `q${this.n++}`, `q${this.n++}`] }); return this; }
  lock(t: Team, kind: GuessKind, digits: number[]) {
    const half = kind === 'decode' ? t : t === 'm' ? 'i' : 'm';
    for (const id of this.team(t)) {
      const guess = this.round.halves[half][kind]!;
      if (guess.locked || (kind === 'decode' && id === this.giver(t))) continue;
      this.do(id, { type: 'lock', kind, digits });
    }
    return this;
  }
  /** Plays a round. Each letter says what happens: decode right for m, i; intercept right for m, i. */
  play({ dm = true, di = true, xm = false, xi = false } = {}) {
    this.clues();
    const code = { m: this.round.halves.m.code, i: this.round.halves.i.code };
    const wrong = (c: number[]) => [c[1]!, c[0]!, c[2]!];
    const first = this.round.number === 1;
    this.lock('m', 'decode', dm ? code.m : wrong(code.m));
    this.lock('i', 'decode', di ? code.i : wrong(code.i));
    if (!first) {
      this.lock('m', 'intercept', xm ? code.i : wrong(code.i));
      this.lock('i', 'intercept', xi ? code.m : wrong(code.m));
    }
    assert.equal(this.state.phase, 'reveal');
    return this;
  }
  next() { return this.do(this.state.hostId!, { type: 'next' }); }
}

// ---------- rooms ----------

test('ROOM-01 the first player is host, and players fill the teams evenly', () => {
  const t = new Table(['a', 'b', 'c', 'd', 'e']);
  assert.equal(t.state.hostId, 'a');
  assert.deepEqual([t.team('m').length, t.team('i').length], [3, 2]);
});

test('ROOM-06 players choose a team, and only the host moves others or shuffles', () => {
  const t = new Table(['a', 'b', 'c', 'd', 'e', 'f']);
  t.do('b', { type: 'setTeam', team: 'm' });
  assert.ok(t.team('m').includes('b'));
  t.fails('b', { type: 'setTeam', team: 'm', target: 'd' }, /Only the host/);
  t.fails('b', { type: 'shuffle' }, /Only the host/);
  t.fails('d', { type: 'setTeam', team: 'm' }, /Marigold is full/);
  t.do('a', { type: 'shuffle' });
  assert.deepEqual([t.team('m').length, t.team('i').length], [3, 3]);
});

test('ROOM-07 needs two connected players on each team, and says what is missing', () => {
  const t = new Table(['a', 'b', 'c']);
  assert.equal(startProblem(t.state), 'Indigo needs 1 more player.');
  t.fails('a', { type: 'start' }, /Indigo needs 1 more player/);
  t.join('d').fails('b', { type: 'start' }, /Only the host/);
  t.do('d', { type: 'disconnect' }).fails('a', { type: 'start' }, /Indigo needs/);
  t.join('d').do('a', { type: 'start' });
  assert.equal(t.state.phase, 'words');
});

test('ROOM-08 a ninth player is refused, unless someone left the lobby a while ago', () => {
  const t = new Table([...'abcdefgh']);
  t.fails('z', { type: 'join', name: 'Z', photo: null }, /room is full/);
  t.do('c', { type: 'disconnect' }).wait(30_000);
  t.fails('z', { type: 'join', name: 'Z', photo: null }, /room is full/);
  t.wait(MIN).join('z');
  assert.equal(t.state.players.length, 8);
  assert.ok(!t.state.players.some(p => p.id === 'c'));
});

test('ROOM-09 a late arrival waits and sees only the round and the score', () => {
  const t = new Table().begin().clues().join('z');
  const seen = t.see('z');
  assert.equal(seen.waiting, true);
  assert.equal(seen.game, null);
  assert.equal(seen.round, 1);
  t.fails('z', { type: 'draft', kind: 'decode', digits: [1, 2, 3] }, /waiting for the next game/);
  t.do('a', { type: 'stop' }).do('a', { type: 'again' });
  assert.ok(t.state.players.find(p => p.id === 'z')!.team);
});

test('ROOM-10 and PUB-05 a removed player cannot return, in the lobby or in a game', () => {
  const t = new Table([...'abcdef']).do('a', { type: 'remove', target: 'f' });
  t.fails('f', { type: 'join', name: 'F', photo: null }, /removed you/);
  t.fails('b', { type: 'remove', target: 'c' }, /Only the host/);
  t.begin().do('a', { type: 'remove', target: 'e' });
  assert.ok(!t.game.teams.m.order.includes('e'));
  t.fails('e', { type: 'join', name: 'E', photo: null }, /removed you/);
});

test('PUB-05 removing the clue-giver passes the role on with a new code', () => {
  const t = new Table([...'abcdef']).begin();
  const old = t.giver('i');
  const code = t.round.halves.i.code;
  t.do('a', { type: 'remove', target: old });
  assert.notEqual(t.giver('i'), old);
  assert.notDeepEqual(t.round.halves.i.code, code);
});

test('ROOM-11 the host role moves after a minute in a game, or five in the lobby', () => {
  const lobby = new Table().do('a', { type: 'disconnect' }).wait(4 * MIN);
  assert.equal(lobby.state.hostId, 'a');
  assert.equal(nextTick(lobby.state, lobby.now), lobby.now + MIN);
  assert.equal(lobby.wait(MIN).state.hostId, 'b');
  const game = new Table([...'abcdef']).begin().do('a', { type: 'disconnect' }).wait(MIN - 1);
  assert.equal(game.state.hostId, 'a');
  assert.equal(game.wait(1).state.hostId, 'b');
});

test('ROOM-12 playing again keeps the teams and deals new words', () => {
  const t = new Table().begin();
  const teams = [t.team('m'), t.team('i')];
  const words = [...t.game.teams.m.words, ...t.game.teams.i.words];
  t.do('a', { type: 'stop' }).do('a', { type: 'again' }).do('a', { type: 'start' });
  assert.deepEqual([t.team('m'), t.team('i')], teams);
  for (const w of [...t.game.teams.m.words, ...t.game.teams.i.words]) assert.ok(!words.includes(w));
});

// ---------- setup ----------

test('SET-01 eight different words are dealt', () => {
  for (let seed = 0; seed < 50; seed++) {
    const g = new Table(undefined, seed).begin().game;
    assert.equal(new Set([...g.teams.m.words, ...g.teams.i.words]).size, 8);
  }
});

test('SET-03 words repeat only when the list has run out', () => {
  const t = new Table();
  t.words = WORDS.slice(0, 20);
  const dealt: string[] = [];
  for (let k = 0; k < 3; k++) {
    t.do('a', { type: 'start' });
    dealt.push(...t.game.teams.m.words, ...t.game.teams.i.words);
    t.do('a', { type: 'stop' }).do('a', { type: 'again' });
  }
  assert.equal(new Set(dealt.slice(0, 16)).size, 16);
  assert.equal(new Set(dealt.slice(16)).size, 8);
});

test('SET-04 a team can change its words once, if a teammate agrees', () => {
  const t = new Table().do('a', { type: 'start' });
  const [one, two] = t.team('m') as [string, string];
  const before = t.game.teams.m.words;
  const theirs = t.game.teams.i.words;
  t.do(one, { type: 'swapWords' }).do(one, { type: 'swapWords' });
  assert.deepEqual(t.game.teams.m.words, before, 'asking twice is not agreement');
  t.do(two, { type: 'swapWords' });
  assert.ok(t.game.teams.m.words.every(w => !before.includes(w) && !theirs.includes(w)));
  assert.deepEqual(t.game.teams.i.words, theirs);
  t.fails(one, { type: 'swapWords' }, /already changed/);
});

test('SET-05 the first round starts when everyone is ready', () => {
  const t = new Table().do('a', { type: 'start' });
  for (const id of 'abc') t.do(id, { type: 'ready' });
  assert.equal(t.state.phase, 'words');
  t.do('d', { type: 'ready' });
  assert.equal(t.state.phase, 'clues');
  const early = new Table().do('a', { type: 'start' });
  early.fails('b', { type: 'begin' }, /Only the host/);
  assert.equal(early.do('a', { type: 'begin' }).state.phase, 'clues');
});

// ---------- a round ----------

test('RND-01 clue-giving rotates in a fixed order', () => {
  const t = new Table([...'abcdef']).begin();
  const seen: string[] = [];
  for (let k = 0; k < 6; k++) { seen.push(t.giver('m')); t.play().next(); }
  assert.deepEqual(seen.slice(0, 3), t.game.teams.m.order);
  assert.deepEqual(seen.slice(3), seen.slice(0, 3));
});

test('RND-02 codes have three different digits and never repeat for a team', () => {
  for (let seed = 0; seed < 30; seed++) {
    const t = new Table(undefined, seed).begin();
    for (let k = 0; k < 7; k++) t.play().next();
    for (const team of ['m', 'i'] as const) {
      const codes = t.game.rounds.map(r => r.halves[team].code);
      for (const c of codes) { assert.equal(new Set(c).size, 3); assert.ok(c.every(d => d >= 1 && d <= 4)); }
      assert.equal(new Set(codes.map(c => c.join(''))).size, codes.length);
    }
  }
});

test('RND-05 and RND-06 clue checks', () => {
  const own = ['Moon', 'Mango', 'Railway', 'Café'];
  const bad = (clue: string, used: string[] = []) => clueError(clue, own, used);
  assert.equal(bad('night'), null);
  assert.equal(bad('band baaja baraat'), null);
  assert.equal(bad('चाँद'), null);
  assert.equal(bad('R2D2'), null);
  assert.match(bad('')!, /Write a clue/);
  assert.match(bad('one two three four')!, /three words/);
  assert.match(bad('x'.repeat(41))!, /40 characters/);
  assert.match(bad('party \u{1F389}')!, /emojis/);
  assert.match(bad('...')!, /letter/);
  assert.match(bad('MOONlight')!, /your word Moon/);
  assert.match(bad('cafe')!, /your word Café/);
  assert.match(bad(' Night  Sky ', ['night sky'])!, /already used/);
  assert.equal(bad('काला', ['कल']), null, 'Hindi vowel signs make a different word');
});

test('RND-06 a repeated clue is refused within a round and across rounds, with its box', () => {
  const t = new Table().begin();
  const giver = t.giver('m');
  assert.throws(() => t.do(giver, { type: 'sendClues', clues: ['one', 'two', 'ONE'] }), { field: 2 });
  t.do(giver, { type: 'sendClues', clues: ['one', 'two', 'six'] });
  t.do(t.giver('i'), { type: 'sendClues', clues: ['one', 'two', 'six'] }); // the other team may use the same
  t.lock('m', 'decode', t.round.halves.m.code).lock('i', 'decode', t.round.halves.i.code).next();
  t.fails(t.giver('m'), { type: 'sendClues', clues: ['ten', 'Two', 'nine'] }, /already used/);
});

test('RND-08 clues stay hidden until both teams have sent them, and cannot be changed', () => {
  const t = new Table().begin();
  const giver = t.giver('m');
  t.fails(t.guesser('m'), { type: 'sendClues', clues: ['a1', 'b1', 'c1'] }, /not giving clues/);
  t.do(giver, { type: 'sendClues', clues: ['a1', 'b1', 'c1'] });
  assert.equal(t.see(t.giver('i')).game!.live!.clues, null);
  assert.deepEqual(t.see(t.giver('i')).game!.live!.cluesSent, { m: true, i: false });
  t.fails(giver, { type: 'sendClues', clues: ['a2', 'b2', 'c2'] }, /already sent/);
});

test('RND-09 the clue-giver cannot decode, and RND-10 can help intercept from round 2', () => {
  const t = new Table().begin().clues();
  t.fails(t.giver('m'), { type: 'lock', kind: 'decode', digits: [1, 2, 3] }, /without you/);
  t.fails(t.giver('m'), { type: 'lock', kind: 'intercept', digits: [1, 2, 3] }, /no intercepting in round 1/);
  t.lock('m', 'decode', [1, 2, 3]).lock('i', 'decode', [1, 2, 3]).next().clues();
  t.do(t.giver('m'), { type: 'draft', kind: 'intercept', digits: [1, 0, 0] });
  assert.deepEqual(t.see(t.guesser('m')).game!.live!.intercept!.digits, [1, 0, 0]);
});

test('RND-11 teammates see a draft, and the other team never does', () => {
  const t = new Table([...'abcdef']).begin().clues();
  const [one, two] = t.team('m').filter(id => id !== t.giver('m')) as [string, string];
  t.do(one, { type: 'draft', kind: 'decode', digits: [4, 0, 1] });
  assert.deepEqual(t.see(two).game!.live!.decode!.digits, [4, 0, 1]);
  assert.deepEqual(t.see(t.team('i')[0]!).game!.live!.decode!.digits, [0, 0, 0]);
});

test('RND-12 one player suggests, another confirms, and a change starts again', () => {
  const t = new Table([...'abcdef']).begin().clues();
  const [one, two] = t.team('m').filter(id => id !== t.giver('m')) as [string, string];
  const guess = () => t.round.halves.m.decode;
  t.do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] }).do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  assert.equal(guess().locked, false, 'nobody confirms their own guess');
  t.do(two, { type: 'draft', kind: 'decode', digits: [1, 2, 4] });
  assert.equal(guess().proposedBy, null);
  t.do(two, { type: 'lock', kind: 'decode', digits: [1, 2, 4] });
  t.do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  assert.equal(guess().locked, false, 'confirming different numbers is a new suggestion');
  t.do(two, { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  assert.equal(guess().locked, true);
  t.fails(one, { type: 'draft', kind: 'decode', digits: [4, 3, 2] }, /already locked/);
});

test('RND-13 a lone guesser locks alone', () => {
  const two = new Table().begin().clues();
  two.do(two.guesser('m'), { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  assert.equal(two.round.halves.m.decode.locked, true);
  const three = new Table([...'abcdef']).begin().clues();
  const [one, gone] = three.team('m').filter(id => id !== three.giver('m')) as [string, string];
  three.do(gone, { type: 'disconnect' }).do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  assert.equal(three.round.halves.m.decode.locked, true);
});

test('RND-14 a guess is three different digits from 1 to 4', () => {
  const t = new Table().begin().clues();
  const id = t.guesser('m');
  for (const digits of [[1, 1, 2], [1, 2, 5], [1, 2], [1, 2, 0], [1.5, 2, 3], 'abc' as never, null as never]) {
    assert.throws(() => t.do(id, { type: 'lock', kind: 'decode', digits }), { name: 'RuleError' });
  }
});

test('RND-16 and RND-17 the reveal opens both codes to everyone but no secret words', () => {
  const t = new Table().begin().play();
  const seen = t.see('a').game!;
  assert.deepEqual(seen.past[0]!.i.code, t.round.halves.i.code);
  assert.deepEqual(seen.past[0]!.i.clues, t.round.halves.i.clues);
  assert.equal(seen.theirWords, null);
});

// ---------- time ----------

test('TIME-02 to TIME-04 when the host may skip', () => {
  const t = new Table().begin();
  assert.equal(endsAt(t.state), t.now + 2 * MIN);
  assert.equal(skipAt(t.state), t.now + 3 * MIN);
  t.wait(3 * MIN - 1).fails('a', { type: 'skip' }, /little longer/);
  t.wait(1).fails('b', { type: 'skip' }, /Only the host/);
  const off = new Table().do('a', { type: 'setMinutes', minutes: 0 }).begin();
  assert.equal(endsAt(off.state), null);
  assert.equal(skipAt(off.state), off.now + 3 * MIN);
});

test('TIME-03 missing clues are a misread, and nobody can intercept them', () => {
  const t = new Table().begin().play().next();
  t.do(t.giver('m'), { type: 'sendClues', clues: ['x1', 'x2', 'x3'] }).wait(3 * MIN).do('a', { type: 'skip' });
  assert.equal(t.state.phase, 'guess');
  t.lock('m', 'decode', t.round.halves.m.code).lock('i', 'intercept', [1, 2, 3]);
  assert.equal(t.state.phase, 'reveal');
  assert.equal(t.game.teams.i.misreads, 1);
  assert.equal(t.game.teams.m.misreads, 0);
});

test('TIME-03 a missing decode is a misread, and a missing intercept is only a miss', () => {
  const t = new Table().begin().play().next().clues();
  t.lock('m', 'decode', t.round.halves.m.code).wait(3 * MIN).do('a', { type: 'skip' });
  assert.equal(t.state.phase, 'reveal');
  assert.deepEqual([t.game.teams.m.misreads, t.game.teams.i.misreads], [0, 1]);
  assert.deepEqual([t.game.teams.m.interceptions, t.game.teams.i.interceptions], [0, 0]);
});

// ---------- the end ----------

test('END-01 to END-03 one code can be misread and intercepted at once', () => {
  const t = new Table().begin().play().next().play({ dm: false, xi: true });
  assert.deepEqual([t.game.teams.m.misreads, t.game.teams.i.interceptions], [1, 1]);
  assert.deepEqual([t.game.teams.i.misreads, t.game.teams.m.interceptions], [0, 0]);
});

test('END-05 to END-07 the worked examples in the spec', () => {
  const s = (interceptions: number, misreads: number) => ({ interceptions, misreads });
  assert.deepEqual(judge(s(2, 0), s(1, 1), 4), { winner: 'm', reason: 'interceptions' });
  assert.deepEqual(judge(s(0, 2), s(0, 0), 4), { winner: 'i', reason: 'misreads' });
  assert.deepEqual(judge(s(2, 1), s(2, 0), 4), { winner: 'i', reason: 'score' });
  assert.deepEqual(judge(s(2, 2), s(0, 1), 4), { winner: 'm', reason: 'score' });
  assert.equal(judge(s(1, 1), s(1, 1), 8), 'level');
  assert.equal(judge(s(1, 1), s(1, 1), 7), null);
  assert.equal(judge(s(2, 0), s(2, 0), 4), 'level');
  assert.deepEqual(judge(s(1, 0), s(0, 0), 8), { winner: 'm', reason: 'score' });
});

test('END-04 to END-09 a game won by interceptions, ending with everything open', () => {
  const t = new Table().begin().play().next().play({ xm: true }).next().play({ xm: true });
  assert.equal(t.see('b').game!.theirWords, null, 'words stay hidden until the result');
  t.next();
  assert.deepEqual(t.game.result, { winner: 'm', reason: 'interceptions' });
  assert.deepEqual(t.see(t.team('i')[0]!).game!.theirWords, t.game.teams.m.words);
  assert.equal(t.see('b').game!.past.length, 3);
});

test('END-06 and END-08 a level game after round 8 is settled by naming words', () => {
  const t = new Table().begin();
  for (let k = 0; k < 8; k++) t.play().next();
  assert.equal(t.state.phase, 'naming');
  const [m, i] = [t.team('m')[0]!, t.team('i')[0]!];
  const { m: tm, i: ti } = t.game.teams;
  t.do(m, { type: 'nameWords', words: [ti.words[0]!, 'nope', '', 'close'] });
  assert.equal(t.see(i).game!.tieBreak!.theirs, null, 'answers stay hidden until both are in');
  assert.equal(t.see(i).game!.theirWords, null);
  t.fails(m, { type: 'nameWords', words: ['a', 'b', 'c', 'd'] }, /already answered/);
  t.do(i, { type: 'nameWords', words: [tm.words[0]!, '', '', ''] });
  assert.equal(t.state.phase, 'marking');
  t.do(i, { type: 'mark', marks: [true, false, true, true] }); // the empty answer cannot count
  t.do(m, { type: 'mark', marks: [true, false, false, false] });
  assert.deepEqual(t.game.result, { winner: 'm', reason: 'naming' });
});

test('END-08 still level is a draw, and skipping uses exact matches', () => {
  const t = new Table().begin();
  for (let k = 0; k < 8; k++) t.play().next();
  t.do(t.team('m')[0]!, { type: 'nameWords', words: [t.game.teams.i.words[0]!.toUpperCase(), '', '', ''] });
  t.wait(3 * MIN).do('a', { type: 'skip' }).wait(3 * MIN).do('a', { type: 'skip' });
  assert.deepEqual(t.game.result, { winner: 'm', reason: 'naming' });
  const d = new Table().begin();
  for (let k = 0; k < 8; k++) d.play().next();
  d.wait(3 * MIN).do('a', { type: 'skip' }).wait(3 * MIN).do('a', { type: 'skip' });
  assert.deepEqual(d.game.result, { winner: null, reason: 'draw' });
});

// ---------- dropping out ----------

test('NET-01 a returning player keeps their seat', () => {
  const t = new Table().begin();
  const giver = t.giver('m');
  t.do(giver, { type: 'disconnect' }).wait(5000).join(giver);
  assert.equal(t.giver('m'), giver);
  assert.deepEqual(t.see(giver).game!.live!.code, t.round.halves.m.code);
});

test('NET-04 the host passes on an absent clue-giver after a minute, with a new code', () => {
  const t = new Table([...'abcdef']).begin();
  const old = t.giver('i');
  const code = t.round.halves.i.code;
  t.do(old, { type: 'disconnect' }).wait(MIN - 1);
  t.fails('a', { type: 'replaceGiver', team: 'i' }, /little longer/);
  t.wait(1).do('a', { type: 'replaceGiver', team: 'i' });
  assert.notEqual(t.giver('i'), old);
  assert.notDeepEqual(t.round.halves.i.code, code);
});

test('NET-05 a short team pauses the game and its timer after 30 seconds', () => {
  const t = new Table().begin();
  const end = endsAt(t.state)!;
  t.do('d', { type: 'disconnect' });
  assert.equal(nextTick(t.state, t.now), t.now + 30_000);
  t.wait(29_999);
  assert.equal(t.state.pausedAt, null, 'a locked phone does not pause at once');
  t.wait(1);
  assert.notEqual(t.state.pausedAt, null);
  t.fails(t.giver('m'), { type: 'sendClues', clues: ['a1', 'b1', 'c1'] }, /paused/);
  t.wait(10 * MIN).join('d');
  assert.equal(t.state.pausedAt, null);
  assert.ok(Math.abs(endsAt(t.state)! - (end + 10 * MIN)) < 10);
  t.do('c', { type: 'disconnect' }).do('b', { type: 'disconnect' }).wait(MIN).do('a', { type: 'stop' });
  assert.deepEqual(t.game.result, { winner: null, reason: 'stopped' });
});

test('NET-06 leaving during a game keeps the seat', () => {
  const t = new Table().begin().do('d', { type: 'leave' });
  assert.ok(t.state.players.some(p => p.id === 'd'));
  t.join('d');
  assert.equal(t.see('d').waiting, false);
});

// ---------- secrecy ----------

test('TECH-04 whole games of random play never send a phone something secret', () => {
  for (let seed = 0; seed < 60; seed++) {
    const t = new Table([...'abcdefg'].slice(0, 4 + (seed % 4)), seed);
    const check = () => {
      const g = t.state.game;
      for (const p of t.state.players) {
        const text = JSON.stringify(t.see(p.id));
        if (!g || !p.team) continue;
        const them: Team = p.team === 'm' ? 'i' : 'm';
        if (!['marking', 'over'].includes(t.state.phase)) {
          for (const w of g.teams[them].words) assert.ok(!text.includes(`"${w}"`), `${p.id} saw ${w}`);
        }
        const live = t.see(p.id).game!.live;
        const r = g.rounds.at(-1);
        if (live && r) {
          assert.deepEqual(live.code, r.halves[p.team].giver === p.id ? r.halves[p.team].code : null);
          assert.ok(!text.includes('usedCodes'));
          if (t.state.phase === 'clues') {
            for (const c of [...(r.halves.m.clues ?? []), ...(r.halves.i.clues ?? [])]) assert.ok(!text.includes(`"${c}"`));
          }
        }
      }
    };
    t.do('a', { type: 'start' }); check();
    for (const p of t.state.players) { t.do(p.id, { type: 'ready' }); check(); }
    while (['clues', 'guess', 'reveal'].includes(t.state.phase)) {
      t.do(t.giver('m'), { type: 'sendClues', clues: [1, 2, 3].map(() => `z${t.n++}`) }); check();
      t.do(t.giver('i'), { type: 'sendClues', clues: [1, 2, 3].map(() => `z${t.n++}`) }); check();
      for (const team of ['m', 'i'] as const) for (const kind of ['decode', 'intercept'] as const) {
        if (kind === 'intercept' && t.round.number === 1) continue;
        const target = kind === 'decode' ? team : team === 'm' ? 'i' : 'm';
        const right = t.random() < (kind === 'decode' ? 0.8 : 0.2);
        const code = t.round.halves[target].code;
        t.lock(team, kind, right ? code : [code[2]!, code[0]!, code[1]!]); check();
      }
      assert.equal(t.state.phase, 'reveal');
      t.next(); check();
    }
    assert.ok(['over', 'naming'].includes(t.state.phase));
    assert.ok(t.game.rounds.length <= 8);
  }
});

test('TECH-05 repeated taps and unknown actions have no effect', () => {
  const t = new Table().begin().play().next();
  t.fails('a', { type: 'next' }, /step is over/);
  t.fails('a', { type: 'start' }, /step is over/);
  t.fails('a', { type: 'nonsense' } as never, /Unknown action/);
  t.fails('stranger', { type: 'next' }, /not in this room/);
});

test('Word list: at least 200 single words, with none inside another', () => {
  const low = WORDS.map(w => w.toLowerCase());
  assert.ok(low.length >= 200);
  assert.equal(new Set(low).size, low.length);
  for (const w of WORDS) assert.match(w, /^[A-Z][a-z]{2,12}$/);
  assert.deepEqual(low.filter(a => low.some(b => a !== b && b.includes(a))), []);
});
