import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOLD_TIME,
  act, clueError, codeProblem, decide, endsAt, newRoom, sameWord, nextTick, skipAt, startProblem, tick, tooClose, upgrade, view,
  type Action, type GuessKind, type State, type Team,
} from '../src/rules.ts';
import { awards } from '../src/awards.ts';
import { COLOURS } from '../src/colours.ts';
import { PACKS, WORDS } from '../src/words.ts';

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
  join(id: string) { this.now += 1; return this.do(id, { type: 'join', name: id.toUpperCase() }); }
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
  next() {
    const { hostId, phase, players } = this.state;
    assert.ok(phase === 'reveal' || phase === 'named');
    for (const p of players) if (p.team && p.id !== hostId && p.goneAt === null) {
      this.do(p.id, { type: 'readResult', phase, round: this.round.number, turn: this.game.final?.turn ?? null });
    }
    return this.do(hostId!, { type: 'next' });
  }
  /** Plays every round, with Marigold cracking `m` codes and Indigo `i`, and starts the final. */
  toFinal(m = 0, i = 0) {
    this.begin();
    for (let k = 0; k < this.state.rounds; k++) this.play({ xm: k > 0 && k <= m, xi: k > 0 && k <= i }).next();
    assert.equal(this.state.phase, 'naming');
    return this;
  }
  /** The team whose turn it is names the first `right` words, and gets the rest wrong. */
  name(right: number) {
    const t = this.game.final!.turn;
    const words = this.game.teams[t === 'm' ? 'i' : 'm'].words.map((w, k) => (k < right ? w : ''));
    for (const id of this.team(t)) if (this.state.phase === 'naming') this.do(id, { type: 'nameWords', words });
    assert.equal(this.state.phase, 'named');
    return this.next();
  }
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
  assert.equal(startProblem(new Table(['a']).state), 'Marigold needs 1 more player. Indigo needs 2 more players.');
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
  t.fails('z', { type: 'join', name: 'Z' }, /room is full/);
  t.do('c', { type: 'disconnect' }).wait(30_000);
  t.fails('z', { type: 'join', name: 'Z' }, /room is full/);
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
  t.fails('f', { type: 'join', name: 'F' }, /removed you/);
  t.fails('b', { type: 'remove', target: 'c' }, /Only the host/);
  t.begin().do('a', { type: 'remove', target: 'e' });
  assert.ok(!t.game.teams.m.order.includes('e'));
  t.fails('e', { type: 'join', name: 'E' }, /removed you/);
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

test('a word request can be declined or withdrawn, and Ready checks the set that was displayed', () => {
  const t = new Table().do('a', { type: 'start' }).do('a', { type: 'ready', wordsChanged: false });
  t.do('c', { type: 'swapWords', request: null });
  t.fails('c', { type: 'ready', wordsChanged: false }, /Decide on the new words/);
  t.do('a', { type: 'swapWords', request: 'c', decision: 'decline' });
  assert.ok(t.game.ready.includes('a'));
  t.do('c', { type: 'swapWords', request: null }).do('c', { type: 'swapWords', request: 'c', decision: 'withdraw' });
  t.fails('a', { type: 'swapWords', request: 'c' }, /request changed/);
  t.do('c', { type: 'swapWords', request: null }).do('a', { type: 'swapWords', request: 'c' });
  assert.deepEqual(t.see('a').game!.swap.decision, { askedBy: 'c', by: 'a', outcome: 'accepted' });
  assert.equal(t.see('b').game!.swap.decision, undefined);
  assert.ok(!t.game.ready.includes('a'));
  t.fails('a', { type: 'ready', wordsChanged: false }, /words changed/);
  t.do('a', { type: 'ready', wordsChanged: true });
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
  const asked = new Table().do('a', { type: 'start' }).do('b', { type: 'swapWords', request: null });
  const words = asked.game.teams.i.words;
  assert.equal(asked.do('a', { type: 'begin' }).state.phase, 'clues', 'an unanswered request on the other team does not hold the host up');
  assert.equal(asked.game.teams.i.swapAskedBy, null);
  assert.deepEqual(asked.game.teams.i.words, words);
});

// ---------- a round ----------

test('RND-01 clue-giving rotates in a fixed order', () => {
  const t = new Table([...'abcdef']).do('a', { type: 'setRounds', rounds: 6 }).begin();
  const seen: string[] = [];
  for (let k = 0; k < 6; k++) { seen.push(t.giver('m')); t.play().next(); }
  assert.deepEqual(seen.slice(0, 3), t.game.teams.m.order);
  assert.deepEqual(seen.slice(3), seen.slice(0, 3));
});

test('RND-02 the game suggests a code of three different digits that has what was left out', () => {
  for (let seed = 0; seed < 30; seed++) {
    const t = new Table(undefined, seed).do('a', { type: 'setRounds', rounds: 6 }).begin();
    for (let k = 0; k < 6; k++) t.play().next();
    for (const team of ['m', 'i'] as const) {
      const codes = t.game.rounds.map(r => r.halves[team].code);
      codes.forEach((c, k) => {
        assert.equal(new Set(c).size, 3);
        assert.equal(codeProblem(c, k ? [1, 2, 3, 4].filter(d => !codes[k - 1]!.includes(d)) : []), null);
      });
    }
  }
});

test('RND-02 and RND-02a the clue-giver chooses, a digit counts twice at most, and left-out digits come next', () => {
  const t = new Table().begin();
  const clues = (n: number) => [`tide${n}`, `cloud${n}`, `brick${n}`];
  const send = (team: 'm' | 'i', code: number[], n: number) => ({ type: 'sendClues' as const, clues: clues(n), code });
  assert.deepEqual(t.see('a').game!.live!.must, { m: [], i: [] });
  t.fails(t.giver('m'), send('m', [1, 1, 1], 1), /at most twice/);
  t.fails(t.giver('m'), send('m', [1, 2, 0], 1), /three numbers/);
  t.do(t.giver('m'), send('m', [1, 1, 2], 1)).do(t.giver('i'), send('i', [4, 1, 3], 1));
  assert.deepEqual(t.round.halves.m.code, [1, 1, 2]);
  assert.equal(t.see(t.guesser('m')).game!.live!.code, null, 'RND-03 teammates still do not see it');
  t.lock('m', 'decode', [1, 1, 2]).lock('i', 'decode', [4, 1, 3]).next();
  assert.equal(t.game.teams.m.misreads, 0, 'a repeated digit can be guessed');
  for (const id of ['a', 'b']) assert.deepEqual(t.see(id).game!.live!.must, { m: [3, 4], i: [2] }, 'both teams are told');
  t.fails(t.giver('m'), send('m', [1, 2, 3], 2), /must have 3 and 4 in it, because they were left out/);
  t.fails(t.giver('i'), send('i', [4, 1, 3], 2), /must have 2 in it, because it was left out/);
  t.do(t.giver('m'), send('m', [3, 4, 4], 2));
  t.wait(3 * MIN).do('a', { type: 'skip' }); // Indigo sends nothing
  t.lock('m', 'decode', [3, 4, 4]).lock('i', 'intercept', [3, 4, 4]).next();
  assert.deepEqual(t.see('a').game!.live!.must, { m: [1, 2], i: [2] }, 'a round without clues does not count');
});

test('RND-06 a clue may not be close to a secret word', () => {
  for (const [clue, word] of [['marine', 'Submarine'], ['sub', 'Submarine'], ['marina', 'Submarine'], ['Sub-Marine', 'Submarine'], ['cream', 'Dream'], ['dreams', 'Dream'], ['dram', 'Dream'], ['photocopy', 'Photograph'], ['neck', 'Necklace'], ['café', 'Cafes']] as const) assert.ok(tooClose(clue, word), `${clue} for ${word}`);
  for (const [clue, word] of [['water', 'Submarine'], ['subway', 'Submarine'], ['sleep', 'Dream'], ['rat', 'Cat'], ['Oreo', 'Choreographer'], ['jewellery', 'Necklace'], ['mug', 'Smuggler'], ['पानी', 'Submarine']] as const) assert.ok(!tooClose(clue, word), `${clue} for ${word}`);
  assert.match(clueError('marine', ['Dream', 'Submarine'], [])!, /too close to your word Submarine/);
});

test('RND-05 and RND-06 clue checks', () => {
  const own = ['Moon', 'Mango', 'Railway', 'Café'];
  const bad = (clue: string, used: string[] = []) => clueError(clue, own, used);
  assert.equal(bad('night'), null);
  assert.match(bad('band baaja baraat')!, /Only one word/);
  assert.equal(bad('चाँद'), null);
  assert.equal(bad('R2D2'), null);
  assert.match(bad('123')!, /letter/);
  assert.match(bad('')!, /Write a clue/);
  for (const two of ['full tide', 'full/tide', 'full_tide', 'full.tide', 'full,tide']) assert.match(bad(two)!, /Only one word/, two);
  for (const one of ['T-shirt', "rock'n'roll", 'चाँदनी', ' tide ', 'tide!']) assert.equal(bad(one), null, one);
  assert.match(bad('x'.repeat(41))!, /40 characters/);
  assert.match(bad('party \u{1F389}')!, /emojis/);
  assert.match(bad('...')!, /letter/);
  assert.match(bad('MOONlight')!, /your word Moon/);
  assert.match(bad('cafe')!, /your word Café/);
  assert.match(bad(' NIGHT ', ['night'])!, /already used/);
  assert.match(bad('winters', ['Winter!'])!, /already used/);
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

test('RND-12 a suggestion needs a second player and can only be changed by explicitly revising it', () => {
  const t = new Table([...'abcdef']).begin().clues();
  const [one, two] = t.team('m').filter(id => id !== t.giver('m')) as [string, string];
  const guess = () => t.round.halves.m.decode;
  t.do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] }).do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  assert.equal(guess().locked, false, 'nobody confirms their own guess');
  t.fails(two, { type: 'draft', kind: 'decode', digits: [1, 2, 4] }, /already suggested/);
  t.fails(two, { type: 'lock', kind: 'decode', digits: [1, 2, 4], confirm: true }, /already suggested/);
  t.do(two, { type: 'reviseGuess', kind: 'decode', digits: [1, 2, 3], proposedBy: one });
  assert.deepEqual(t.see(one).game!.live!.decode!.reopened, { by: two, from: one, digits: [1, 2, 3] }, 'the team is told what was suggested, and who reopened it');
  t.fails(two, { type: 'lock', kind: 'decode', digits: [1, 2, 3], confirm: true }, /suggestion changed/);
  t.do(two, { type: 'draft', kind: 'decode', digits: [1, 2, 4], previous: [1, 2, 3] });
  t.fails(one, { type: 'draft', kind: 'decode', digits: [1, 3, 2], previous: [1, 2, 3] }, /changed the numbers/);
  t.do(two, { type: 'lock', kind: 'decode', digits: [1, 2, 4] });
  t.fails(one, { type: 'lock', kind: 'decode', digits: [1, 2, 4], confirm: false }, /already suggested/);
  t.do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 4], confirm: true });
  assert.equal(guess().locked, true);
  t.fails(one, { type: 'draft', kind: 'decode', digits: [4, 3, 2] }, /already locked/);
});

test('the host waits for connected players to read results, with a delayed override for idle players', () => {
  const t = new Table().begin().play();
  t.fails('a', { type: 'next', force: true }, /Give everyone time/);
  t.fails('b', { type: 'readResult', phase: 'reveal', round: 2, turn: null }, /new result/);
  t.do('b', { type: 'readResult', phase: 'reveal', round: 1, turn: null });
  t.do('c', { type: 'disconnect' });
  assert.deepEqual(t.see('a').game!.reading!.waiting, ['d']);
  t.fails('a', { type: 'next' }, /Give everyone time/);
  t.wait(MIN).do('a', { type: 'next', force: true });
  assert.equal(t.state.phase, 'clues');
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

test('RND-14 a guess is three digits from 1 to 4, each at most twice', () => {
  const t = new Table().begin().clues();
  const id = t.guesser('m');
  for (const digits of [[1, 1, 1], [1, 2, 5], [1, 2], [1, 2, 0], [1.5, 2, 3], 'abc' as never, null as never]) {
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

test('END-01 to END-03 one code can be cracked and misread at once, for two points', () => {
  const t = new Table().begin().play().next().play({ dm: false, xi: true });
  assert.deepEqual([t.see('a').score!.m.points, t.see('a').score!.i.points], [0, 2]);
});

test('END-04 the host chooses the rounds, and all of them are played', () => {
  const t = new Table();
  assert.equal(t.see('b').rounds, 4);
  t.fails('b', { type: 'setRounds', rounds: 3 }, /Only the host/);
  t.fails('a', { type: 'setRounds', rounds: 7 as never }, /3, 4, 5 or 6/);
  t.do('a', { type: 'setRounds', rounds: 5 }).begin();
  t.fails('a', { type: 'setRounds', rounds: 3 }, /over/);
  for (let k = 1; k <= 5; k++) {
    assert.equal(t.round.number, k);
    t.play({ dm: false, di: true, xi: k > 1 }).next(); // far past the old ending
  }
  assert.equal(t.state.phase, 'naming');
});

test('END-05 the team ahead goes first, and a level score is settled by chance', () => {
  assert.equal(new Table().toFinal(0, 1).game.final!.first, 'i');
  assert.equal(new Table().toFinal(2, 1).game.final!.first, 'm');
  const firsts = new Set(Array.from({ length: 20 }, (_, seed) => new Table(undefined, seed).toFinal().game.final!.first));
  assert.equal(firsts.size, 2);
});

test('END-06 a team fills in the words together, and the other team never sees them', () => {
  const t = new Table([...'abcdef']).toFinal(1);
  const [a, b, c] = t.team('m') as [string, string, string];
  const [x] = t.team('i') as [string];
  t.do(a, { type: 'draftWord', index: 0, text: ' Moon ' }).do(b, { type: 'draftWord', index: 2, text: 'Kite' });
  assert.deepEqual(t.see(c).game!.final!.draft, { words: ['Moon', '', 'Kite', ''], proposedBy: null, by: [a, null, b, null], holds: {} });
  assert.equal(t.see(x).game!.final!.draft, null);
  assert.ok(!JSON.stringify(t.see(x)).includes('Kite'));
  t.fails(x, { type: 'draftWord', index: 0, text: 'no' }, /other team's turn/);
  t.fails(a, { type: 'draftWord', index: 4, text: 'no' }, /four words/);
  const words = ['Moon', '', 'Kite', ''];
  t.fails(a, { type: 'nameWords', words: ['Moon', '', '', ''], previous: ['', '', '', ''] }, /teammate changed the answers/);
  t.do(a, { type: 'nameWords', words }).do(a, { type: 'nameWords', words });
  assert.equal(t.state.phase, 'naming', 'asking twice is not agreement');
  t.fails(b, { type: 'draftWord', index: 1, text: 'Drum' }, /already suggested/);
  t.do(b, { type: 'reviseWords', words, proposedBy: a }).do(b, { type: 'draftWord', index: 1, text: 'Drum' });
  assert.equal(t.see(a).game!.final!.draft!.proposedBy, null, 'explicit revision reopens the draft');
  t.do(b, { type: 'nameWords', words: ['Moon', 'Drum', 'Kite', ''] }).do(c, { type: 'nameWords', words: ['Moon', 'Drum', 'Kite', ''] });
  assert.notEqual(t.state.phase, 'naming');
  const lone = new Table().toFinal(1);
  lone.do('c', { type: 'disconnect' }).do('a', { type: 'nameWords', words });
  assert.notEqual(lone.state.phase, 'naming', 'a player alone sends alone');
});

test('END-06 one player writes in a box at a time, so nobody loses a word', () => {
  const t = new Table([...'abcdef']).toFinal(1);
  const [a, b, c] = t.team('m') as [string, string, string];
  t.do(a, { type: 'holdWord', index: 0 }).do(a, { type: 'draftWord', index: 0, text: 'necklace' });
  t.fails(b, { type: 'holdWord', index: 0 }, /is writing in that box/);
  t.fails(b, { type: 'draftWord', index: 0, text: 'chain' }, /is writing in that box/);
  assert.equal(t.see(b).game!.final!.draft!.words[0], 'necklace');
  t.do(b, { type: 'holdWord', index: 1 }).do(b, { type: 'draftWord', index: 1, text: 'Drum' }); // another box is free
  t.do(a, { type: 'holdWord', index: null }).do(b, { type: 'holdWord', index: 0 });
  t.fails(a, { type: 'draftWord', index: 0, text: 'chain' }, /is writing in that box/);
  t.wait(5000).do(b, { type: 'draftWord', index: 0, text: 'Bead' }).wait(5000);
  t.fails(a, { type: 'holdWord', index: 0 }, /is writing in that box/); // writing keeps it
  t.wait(HOLD_TIME).do(a, { type: 'holdWord', index: 0 }); // but stopping frees it
  t.do(a, { type: 'disconnect' }).do(c, { type: 'holdWord', index: 0 }); // and so does dropping out
  t.do(c, { type: 'draftWord', index: 0, text: 'mine', onlyIfEmpty: true }).do(c, { type: 'draftWord', index: 3, text: 'note', onlyIfEmpty: true });
  assert.deepEqual(t.see(c).game!.final!.draft!.words, ['Bead', 'Drum', '', 'note'], 'notes fill only empty boxes');
  assert.deepEqual(t.see(c).game!.final!.draft!.by, [b, b, null, c]);
  t.fails(t.team('i')[0]!, { type: 'holdWord', index: 0 }, /other team's turn/);
});

test('END-07 the game accepts near spellings, and the owners can only add to that', () => {
  for (const [answer, word] of [['MANGO', 'Mango'], ['mangos', 'Mango'], ['light house', 'Lighthouse'], ['Helicoptor', 'Helicopter'], ['Umbrela', 'Umbrella'], ['Trumpett', 'Trumpet']] as const) assert.ok(sameWord(answer, word), answer);
  for (const [answer, word] of [['', 'Mango'], ['Track', 'Truck'], ['Bat', 'Cat'], ['Hellicoptor', 'Helicopter'], ['Umbrellla stand', 'Umbrella']] as const) assert.ok(!sameWord(answer, word), answer);
  const t = new Table().toFinal(1);
  const [w1, , w3] = t.game.teams.i.words as [string, string, string, string];
  for (const id of t.team('m')) t.do(id, { type: 'nameWords', words: [w1.toLowerCase(), 'nearly', `${w3}s`, ''] });
  assert.equal(t.state.phase, 'marking');
  const [owner] = t.team('i') as [string];
  assert.deepEqual(t.see(owner).game!.final!.m, { words: [w1.toLowerCase(), 'nearly', `${w3}s`, ''], marks: null, sure: [true, false, true, false] });
  t.fails('a', { type: 'mark', marks: [true, true, true, true] }, /other team checks/);
  t.do(owner, { type: 'mark', marks: [false, true, false, true] });
  assert.deepEqual(t.game.teams.m.marks, [true, true, true, false], 'accepted ones stay, and an empty box never counts');
  assert.equal(t.see(owner).score!.m.points, 16);
  assert.equal(t.see('a').game!.theirWords, null, 'END-08a the real words wait for the end');
});

test('END-08 the worked examples in the spec', () => {
  const all = new Table().toFinal(2, 1).name(4);
  assert.deepEqual([all.state.phase, all.game.final!.turn], ['naming', 'i'], 'four words do not end the game');
  all.name(4);
  assert.deepEqual([all.game.result, all.see('a').score!.m.points, all.see('a').score!.i.points], [{ winner: 'm', reason: 'points' }, 22, 21]);
  assert.deepEqual(all.see('b').game!.theirWords, all.game.teams.m.words);
  const f = new Table().toFinal(1, 2).name(4).name(0);
  assert.deepEqual([f.game.result, f.see('a').score!.m.points, f.see('a').score!.i.points], [{ winner: 'i', reason: 'points' }, 1, 22]);
  const b = new Table().toFinal(2, 1).name(1);
  assert.equal(b.game.final!.turn, 'i');
  b.name(2);
  assert.deepEqual([b.game.result, b.see('a').score!.m.points, b.see('a').score!.i.points], [{ winner: 'i', reason: 'points' }, 7, 11]);
  const c = new Table().toFinal(3, 0).name(2).name(2);
  assert.deepEqual([c.game.result, c.see('a').score!.m.points, c.see('a').score!.i.points], [{ winner: 'm', reason: 'points' }, 13, 10]);
  assert.deepEqual(decide({ points: 5, words: 1 }, { points: 5, words: 0 }), { winner: 'm', reason: 'words' });
  assert.deepEqual(decide({ points: 6, words: 1 }, { points: 6, words: 1 }), { winner: null, reason: 'draw' });
  const second = new Table().toFinal(1).name(3).name(4);
  assert.deepEqual(second.game.result, { winner: 'i', reason: 'points' });
});

test('END-08a skipping sends what is in the boxes, and counts only what the game accepts', () => {
  const t = new Table().toFinal(1);
  t.do('a', { type: 'draftWord', index: 0, text: t.game.teams.i.words[0]! }).do('a', { type: 'draftWord', index: 1, text: 'something' });
  t.wait(3 * MIN).do('a', { type: 'skip' });
  assert.equal(t.state.phase, 'marking');
  t.wait(3 * MIN).do('a', { type: 'skip' });
  assert.deepEqual(t.game.teams.m.marks, [true, false, false, false]);
  t.fails('b', { type: 'next' }, /Only the host/);
  t.next().wait(3 * MIN).do('a', { type: 'skip' });
  assert.deepEqual([t.state.phase, t.game.teams.i.marks], ['named', [false, false, false, false]], 'nothing to check, so no check');
  t.next();
  assert.deepEqual(t.game.result, { winner: 'm', reason: 'points' });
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
        if (t.state.phase !== 'over') { // END-08a. A right answer in the final is this team's own text.
          if (!g.teams[p.team].answers && !g.teams[p.team].draft.words.some(Boolean)) for (const w of g.teams[them].words) assert.ok(!text.includes(`"${w}"`), `${p.id} saw ${w}`);
        }
        const live = t.see(p.id).game!.live;
        const r = g.rounds.at(-1);
        if (live && r) {
          assert.deepEqual(live.code, r.halves[p.team].giver === p.id ? r.halves[p.team].code : null);
          assert.ok(!text.includes('"interceptions"'));
          if (t.state.phase === 'clues') {
            assert.equal(live.clues, null);
            for (const t of ['m', 'i'] as const) {
              if (r.halves[t].giver === p.id && p.team === t) assert.deepEqual(live.sentClues, r.halves[t].clues);
              else for (const c of r.halves[t].clues ?? []) assert.ok(!text.includes(`"${c}"`));
            }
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
    assert.equal(t.state.phase, 'naming');
    assert.equal(t.game.rounds.length, 4);
    while (t.state.phase === 'naming') {
      const { turn } = t.game.final!;
      for (const [k, id] of t.team(turn).entries()) if (t.state.phase === 'naming') {
        t.do(id, { type: 'draftWord', index: k % 4, text: `secret${k}` }); check();
        for (const p of t.state.players) if (p.team && p.team !== turn) assert.ok(!JSON.stringify(t.see(p.id)).includes('secret'));
      }
      for (const id of t.team(turn)) if (t.state.phase === 'naming') t.do(id, { type: 'nameWords', words: ['wrong', '', '', ''] });
      check();
      t.do(t.team(turn === 'm' ? 'i' : 'm')[0]!, { type: 'mark', marks: [false, false, false, false] }); check();
      t.next(); check();
    }
    assert.equal(t.state.phase, 'over');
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

test('SET-06 every themed set is long enough, and follows the rules of the main list', () => {
  for (const [key, { words }] of Object.entries(PACKS)) {
    const low = words.map(w => w.toLowerCase());
    assert.ok(low.length >= 48, `${key} has ${low.length}`);
    assert.deepEqual(low.filter((w, k) => low.indexOf(w) !== k), [], `${key} repeats a word`);
    for (const w of words) assert.match(w, /^[A-Z][a-z]{2,12}$/);
    assert.deepEqual(low.filter(a => low.some(b => a !== b && b.includes(a))), [], `${key} has a word inside another`);
  }
  const t = new Table();
  t.fails('b', { type: 'setPack', pack: 'food' }, /Only the host/);
  t.fails('a', { type: 'setPack', pack: 'toString' as never }, /word sets/);
  t.do('a', { type: 'setPack', pack: 'food' });
  assert.equal(t.see('b').pack, 'food');
  t.begin();
  t.fails('a', { type: 'setPack', pack: 'mixed' }, /over/);
});

test('TEAM-01 to TEAM-03 names and colours', () => {
  const t = new Table(['a', 'b', 'c', 'd', 'e', 'f']);
  const [i1] = t.team('i') as [string];
  assert.deepEqual(t.see('a').teams, { m: { name: 'Marigold', colour: 'marigold' }, i: { name: 'Indigo', colour: 'indigo' } });
  t.fails(i1, { type: 'setLook', team: 'm', name: 'Mine', colour: 'pink' }, /Only that team or the host/);
  t.fails(i1, { type: 'setLook', team: 'i', name: '', colour: 'marigold' }, /has that colour/);
  t.fails(i1, { type: 'setLook', team: 'i', name: ' marigold ', colour: 'plum' }, /has that name/);
  t.fails(i1, { type: 'setLook', team: 'i', name: '!!!', colour: 'plum' }, /letter/);
  t.fails(i1, { type: 'setLook', team: 'i', name: '', colour: 'constructor' as never }, /one of the colours/);
  t.do(i1, { type: 'setLook', team: 'i', name: 'Plum', colour: 'plum' });
  assert.equal(t.see('a').teams.i.name, 'Plum');
  t.do(i1, { type: 'setLook', team: 'i', name: '', colour: 'sky' });
  assert.equal(t.see('a').teams.i.name, 'Sky', 'without a name of its own, the name follows the colour');
  t.do('a', { type: 'setLook', team: 'i', name: 'The Chai Biscuits Club', colour: 'sky' });
  assert.equal(t.see(i1).teams.i.name, 'The Chai Biscu', '14 characters');
  t.fails('a', { type: 'setLook', team: 'm', name: 'the  chai biscu', colour: 'pink' }, /has that name/);
  t.do('a', { type: 'setTeam', team: 'i', target: 'e' }).fails('a', { type: 'setTeam', team: 'i', target: 'c' }, /The Chai Biscu is full/);
  t.do('a', { type: 'setTeam', team: 'm', target: 'e' }).begin();
  t.fails('a', { type: 'setLook', team: 'm', name: 'Late', colour: 'pink' }, /over/);
  t.do('a', { type: 'stop' }).do('a', { type: 'again' });
  assert.equal(t.see('a').teams.i.name, 'The Chai Biscu', 'kept for the next game');
});

test('LOOK-21 text can be read on every team colour', () => {
  const light = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const { name, fill, text } of Object.values(COLOURS)) {
    const [a, b] = [light(fill), light(text)].sort((x, y) => y - x) as [number, number];
    assert.ok((a + 0.05) / (b + 0.05) >= 5.9, `${name}: ${((a + 0.05) / (b + 0.05)).toFixed(1)}`);
  }
});

test('A room saved by an earlier version still opens, and an old game goes back to the lobby', () => {
  const t = new Table().begin();
  const { looks: _, pack: __, rounds: ___, ...old } = structuredClone(t.state);
  delete (old.game as { final?: unknown }).final;
  const s = upgrade(old as State);
  assert.deepEqual([s.phase, s.game, s.rounds, view(s, 'a', 0).teams.m.name], ['lobby', null, 4, 'Marigold']);
  assert.equal(s.players.length, 4);
  assert.equal(upgrade(t.state).phase, 'clues', 'a current game carries on');
});

test('END-10 awards come from what happened, and ties of more than two are left out', () => {
  const guess = (digits: number[], by = 'x', missed = false) => ({ digits, by, missed, confirmedBy: null, away: [] });
  const half = (giver: string, clues: string[] | null, decode: ReturnType<typeof guess>, intercept: ReturnType<typeof guess> | null) => ({ giver, code: [1, 2, 3], clues, decode, intercept });
  const ok = [1, 2, 3];
  const past = [
    { number: 1, m: half('a', ['p', 'q', 'r'], guess(ok), null), i: half('b', ['s', 't', 'u'], guess([1, 3, 2]), null) },
    { number: 2, m: half('c', ['v', 'w', 'x'], guess([4, 2, 3]), guess([4, 2, 3], 'd')), i: half('d', ['y', 'z', 'o'], guess(ok), guess(ok, 'a')) },
    { number: 3, m: half('a', ['h', 'j', 'k'], guess(ok), guess([1, 3, 2], 'b')), i: half('b', null, guess([0, 0, 0], 'x', true), guess([0, 0, 0], 'x', true)) },
  ];
  assert.deepEqual(awards(past), [
    { title: 'Code-cracker', who: ['a'], about: { count: 1 } },
    { title: 'Clearest clues', who: ['a'], about: { count: 1 } }, // round 1 does not count
    { title: 'Most confusing clue', who: ['c'], about: { clue: 'v' } }, // both teams got it wrong
    { title: 'Most often cracked', who: ['d'], about: { count: 1 } },
  ]);
  assert.deepEqual(awards([]), []);
  const tie = ['a', 'b', 'c'].map((id, k) => ({ number: k, m: half(id, ['1', '2', '3'], guess(ok), null), i: half('z', null, guess(ok, 'x', true), null) }));
  assert.deepEqual(awards(tie), []);
});

test('UI-27 the reveal knows who chose each guess and who confirmed it', () => {
  const t = new Table(['a', 'b', 'c', 'd', 'e', 'f']).begin();
  t.clues();
  const [one, two] = t.team('m').filter(id => id !== t.giver('m')) as [string, string];
  t.do(one, { type: 'lock', kind: 'decode', digits: [1, 2, 3] }).do(two, { type: 'lock', kind: 'decode', digits: [1, 2, 3] });
  t.lock('i', 'decode', [1, 2, 3]);
  const { decode } = t.see('b').game!.past[0]!.m;
  assert.deepEqual([decode!.by, decode!.confirmedBy], [one, two]);
  const pair = new Table().begin().clues();
  for (const x of ['m', 'i'] as const) pair.lock(x, 'decode', [1, 2, 3]);
  assert.deepEqual([pair.see('a').game!.past[0]!.m.decode!.by, pair.see('a').game!.past[0]!.m.decode!.confirmedBy], [pair.guesser('m'), null], 'alone, nobody confirms');
});

test('RND-12 a guess locked alone says who was away', () => {
  const t = new Table().begin().play().next().clues();
  t.do('c', { type: 'disconnect' }).do('a', { type: 'lock', kind: 'intercept', digits: [1, 2, 3] });
  assert.deepEqual([t.see('a').game!.live!.intercept!.lockedBy, t.see('a').game!.live!.intercept!.away], ['a', ['c']]);
});

test('RND-11 two taps at the same moment are not blamed on the numbers', () => {
  const t = new Table([...'abcdef']).begin().clues();
  const [one, two] = t.team('m').filter(id => id !== t.giver('m')) as [string, string];
  t.do(one, { type: 'draft', kind: 'decode', digits: [1, 0, 0], previous: [0, 0, 0] });
  t.fails(two, { type: 'draft', kind: 'decode', digits: [1, 1, 0], previous: [0, 0, 0] }, /at the same time/);
});
