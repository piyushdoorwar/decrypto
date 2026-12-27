import { test } from 'node:test';
import assert from 'node:assert/strict';
import { botMove, writeClues } from '../src/bots.ts';
import { HINTS } from '../src/hints.ts';
import { act, clueError, newRoom, tick, type Action, type State } from '../src/rules.ts';
import { PACKS, WORDS } from '../src/words.ts';

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Room {
  now = 1000;
  state: State = newRoom(1000);
  words = WORDS;
  random: () => number;
  constructor(seed = 1, bots = 3) {
    this.random = seeded(seed);
    this.do('me', { type: 'join', name: 'Me' });
    for (let k = 0; k < bots; k++) this.do('me', { type: 'addBot' });
  }
  do(id: string, action: Action) { this.now += 10; this.state = act(this.state, id, action, this); return this; }
  /** Lets the bots act until they are waiting for the person. */
  bots() {
    for (let k = 0; k < 50; k++) {
      const move = botMove(this.state, this.random);
      if (!move) return this;
      this.do(move.id, move.action);
    }
    return assert.fail('the bots never stopped');
  }
  phase(): string { return this.state.phase; }
  get round() { return this.state.game!.rounds.at(-1)!; }
}

test('BOT-01 only the host adds bots, up to eight players, and a removed bot can return', () => {
  const r = new Room(1, 7);
  assert.equal(r.state.players.length, 8);
  assert.throws(() => r.do('me', { type: 'addBot' }), /full/);
  const bot = r.state.players.find(p => p.bot)!;
  r.do('me', { type: 'remove', target: bot.id }).do('me', { type: 'addBot' });
  assert.equal(r.state.players.length, 8);
  assert.equal(new Set(r.state.players.map(p => p.name)).size, 8);
  const two = new Room(1, 1).do('you', { type: 'join', name: 'You' });
  assert.throws(() => two.do('you', { type: 'addBot' }), /Only the host/);
});

test('BOT-02 every word has clue ideas, and bots never break the clue rules', () => {
  for (const w of new Set(Object.values(PACKS).flatMap(p => p.words))) {
    assert.equal(HINTS.get(w)?.length, 5, w);
    for (const h of HINTS.get(w)!) assert.equal(clueError(h, [w], []), null, `${w}: ${h}`);
  }
  // Every clue is checked by the rules as the game goes on, here for far more rounds than a real game has.
  const r = new Room().do('me', { type: 'start' });
  const g = r.state.game!;
  for (let k = 0; k < 20; k++) {
    const code = [[1, 2, 3], [4, 1, 2], [3, 4, 1]][k % 3]!;
    const clues = writeClues(g, 'm', code, r.random);
    const used = g.rounds.flatMap(x => x.halves.m.clues!);
    clues.forEach((c, j) => assert.equal(clueError(c, g.teams.m.words, [...used, ...clues.slice(0, j)]), null, c));
    g.rounds.push({ number: k, halves: { m: { clues } } } as never);
  }
});

test('BOT-02 to BOT-04 whole games of one person and three bots', () => {
  const ends = new Map<string, number>();
  for (let seed = 0; seed < 60; seed++) {
    const r = new Room(seed).do('me', { type: 'start' }).bots();
    assert.equal(r.phase(), 'words', 'bots do not start without the person');
    r.do('me', { type: 'swapWords' }).bots();
    assert.equal(r.state.game!.teams.m.swapped, true, 'the bot agrees to new words');
    r.do('me', { type: 'ready' }).bots();
    while (['clues', 'guess', 'reveal'].includes(r.phase())) {
      if (r.phase() === 'clues') {
        assert.equal(r.round.halves.m.giver, 'me', 'only the person is waited for');
        r.do('me', { type: 'sendClues', clues: [1, 2, 3].map(k => `q${r.round.number}${k}`) }).bots();
      }
      if (r.phase() === 'guess') {
        for (const kind of ['decode', 'intercept'] as const) {
          const half = r.round.halves[kind === 'decode' ? 'm' : 'i'];
          const guess = half[kind];
          if (!guess || guess.locked) continue;
          assert.equal(guess.proposedBy, null, 'BOT-03: the bot waits for the person');
          r.do('me', { type: 'lock', kind, digits: r.random() < 0.8 ? half.code : [half.code[1]!, half.code[0]!, half.code[2]!] }).bots();
        }
      }
      assert.equal(r.phase(), 'reveal');
      r.do('me', { type: 'next' }).bots();
    }
    assert.equal(r.state.game!.rounds.length, 4);
    for (let turn = 0; turn < 2 && r.phase() !== 'over'; turn++) {
      if (r.phase() === 'naming') {
        assert.equal(r.state.game!.final!.turn, 'm', 'bots play a turn of their own');
        r.do('me', { type: 'nameWords', words: ['a guess', '', '', ''] }).bots();
        assert.notEqual(r.phase(), 'naming', 'the bot confirms');
      }
      if (r.phase() === 'marking') r.do('me', { type: 'mark', marks: [true, true, false, false] }).bots();
      assert.equal(r.phase(), 'named');
      r.do('me', { type: 'next' }).bots();
    }
    assert.equal(r.phase(), 'over');
    const { winner } = r.state.game!.result!;
    ends.set(`${winner}`, (ends.get(`${winner}`) ?? 0) + 1);
  }
  assert.ok(ends.size >= 2, `either team can win: ${[...ends]}`);
});

test('BOT-05 a bot is never host, and bots stop when nobody is connected', () => {
  const r = new Room().do('me', { type: 'start' }).do('me', { type: 'disconnect' });
  assert.equal(botMove(r.state, r.random), null);
  r.now += 600_000;
  r.state = tick(r.state, r.now);
  assert.equal(r.state.hostId, 'me');
  r.do('me', { type: 'join', name: 'Me' });
  assert.notEqual(botMove(r.state, r.random), null);
});
