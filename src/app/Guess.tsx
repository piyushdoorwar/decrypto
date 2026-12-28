import { useRef, useState } from 'react';
import type { GuessKind } from '../rules.ts';
import { cluesFor } from './GiveClues.tsx';
import { useCoinDrag } from './drag.tsx';
import { useMove } from './hooks.ts';
import { Coin, list, nameOf, Problem, rival, spaced, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { play as sound } from './sound.ts';
import { HostHelp, Shell } from './Shell.tsx';
import { WaitList } from './WaitList.tsx';
import { HideWords } from './YourWords.tsx';
import { useTeams } from './teams.tsx';

const settled = (g: { locked: boolean; missed: boolean } | null) => g === null || g.locked || g.missed;

export function Guess(play: PlayProps) {
  const { view, game, team } = play;
  const live = game.live!;
  const giver = live.givers[team] === view.you;
  const open: GuessKind[] = [];
  if (!giver && !settled(live.decode)) open.push('decode');
  if (!settled(live.intercept)) open.push('intercept');
  const [wanted, setWanted] = useState<GuessKind | null>(null);
  const kind = wanted && open.includes(wanted) ? wanted : open[0];
  const alsoOpen = open.find(k => k !== kind);

  if (!kind) return <Watch {...play} giver={giver} />;
  return <Choose key={kind} {...play} kind={kind} onSwitch={alsoOpen ? () => { setWanted(alsoOpen); scrollTo(0, 0); } : null} />;
}

function Choose({ kind, onSwitch, ...play }: PlayProps & { kind: GuessKind; onSwitch: (() => void) | null }) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room, hidden } = play;
  const live = game.live!;
  const decode = kind === 'decode';
  const side = decode ? team : rival(team);
  const guess = live[kind]!;
  const clues = live.clues![side]!;
  const { move, busy, problem } = useMove(room);
  // Shown at once on this phone, until the room has answered.
  const [mine, setMine] = useState<number[] | null>(null);
  const latest = useRef(0);
  const digits = mine ?? guess.digits;
  const full = digits.every(Boolean);
  const helpers = view.players.filter(p => p.team === team && p.connected && p.id !== view.you && (!decode || p.id !== live.givers[team])).map(p => p.name);
  const proposed = guess.proposedBy;
  const confirming = !!proposed && proposed !== view.you;
  const stopped = view.pausedAt !== null;
  const editable = !stopped && !proposed;
  const otherKind = decode ? 'intercept' : 'decode';
  const otherSide = decode ? rival(team) : team;

  const change = async (next: number[]) => {
    const n = ++latest.current;
    setMine(next);
    await move({ type: 'draft', kind, digits: next, previous: digits });
    if (latest.current === n) setMine(null);
  };
  /** Drops a coin on a space. Whatever was there moves to where the coin came from, or back to the bottom. */
  const place = (d: number, to: number) => {
    const from = digits.indexOf(d);
    if (from === to) return;
    sound('place');
    void change(digits.map((x, k) => (k === to ? d : k === from ? digits[to]! : x)));
  };
  const { ghost, over, held, spaces, grip } = useCoinDrag(place, side, editable);
  const put = (d: number) => {
    const space = digits.indexOf(0);
    if (space < 0) return;
    sound('place');
    void change(digits.map((x, k) => (k === space ? d : x)));
  };

  const title = decode ? `Which numbers did ${nameOf(view, live.givers[team])} mean?` : `Crack ${OWN[side]} code`;
  const partners = list(helpers).replace(' and ', ' or ');
  const message = proposed === view.you && helpers.length ? `Waiting for ${partners} to confirm.`
    : confirming ? `${nameOf(view, proposed)} suggests ${spaced(guess.digits)}.`
      : helpers.length ? `${partners} can confirm your suggestion.`
        : decode && view.players.filter(p => p.team === team && p.id !== live.givers[team]).length === 1
          ? 'You decode on your own because your teammate gave the clues.'
          : 'You can lock this yourself while the other guessers are away.';
  const label = confirming ? 'Confirm' : proposed && helpers.length ? 'Suggested' : helpers.length ? 'Suggest this' : 'Lock guess';

  return (
    <Shell {...play} table={side} title={title} action={
      <button key={confirming ? 'confirm' : 'own'} className={confirming ? 'go nudge' : 'go'} disabled={busy || !!mine || stopped || !full || (proposed === view.you && !!helpers.length)}
        onClick={() => void move({ type: 'lock', kind, digits, previous: guess.digits, confirm: !!proposed })}>{label}</button>
    } foot={<>
      {proposed && <button className="link" disabled={busy || stopped} onClick={() => void move({ type: 'reviseGuess', kind, digits: guess.digits, proposedBy: proposed })}>Revise suggested guess</button>}
      {onSwitch && <button className="link" onClick={onSwitch}>{decode ? `Crack ${OWN[rival(team)]} code` : 'Decode your own'}</button>}
      <HostHelp {...play} />
    </>}>
      <div><p className="task">{confirming ? 'Your teammate needs confirmation' : proposed === view.you && helpers.length ? 'Waiting for confirmation' : 'Your turn'}</p>
        <div className="row"><h1>{title}</h1>{decode && <HideWords {...play} />}</div>
        <p className="sub">{decode ? `Match each clue to one of your words. If you get it wrong, ${TEAM[rival(team)]} gets a point.` : 'Use their older clues to match numbers. A crack earns 1 point. A miss costs nothing.'}</p>
        {proposed && <p className="sub" role="status">{message}</p>}
      </div>
      {!live.intercept && view.round === 1 && <p>Cracking the other team’s code starts in round 2.</p>}
      <div className="part">
        {editable && <p className="lab">Choose three different numbers. Tap to fill the slots from left to right, or drag to a slot.</p>}
        <Ticket className="slots">
          {clues.map((clue, k) => (
            <div key={k} ref={el => { spaces.current[k] = el; }} className={over === k ? 'over' : ''}>
              <span className="word">{clue}</span>
              <button {...grip(digits[k]!, () => { sound('clear'); void change(digits.map((x, j) => (j === k ? 0 : x))); })} className={held && held === digits[k] ? 'held' : ''} disabled={!digits[k] || !editable} aria-label={digits[k] ? `Clear ${digits[k]} from ${clue}` : `${clue}, empty`}>
                <Coin key={digits[k]} digit={digits[k]!} team={side} big />
              </button>
            </div>
          ))}
        </Ticket>
      </div>
      <div className={decode ? 'pick' : 'pick past'}>
        {[1, 2, 3, 4].map(d => {
          const past = cluesFor(game, side, d).map(c => c.clue);
          return (
            <button key={d} {...grip(d, () => put(d))} disabled={!editable || digits.includes(d)} className={digits.includes(d) ? 'used' : held === d ? 'held' : ''}>
              <Coin digit={d} />
              {decode ? <span className="word">{hidden ? 'Hidden' : game.words[d - 1]}</span>
                : <span className="word">{past.length ? past.map(c => <span key={c}>{c}</span>) : <span className="none-yet">No clues yet</span>}</span>}
            </button>
          );
        })}
      </div>
      <Problem>{problem?.message}</Problem>
      {live[otherKind]?.locked && <p>{decode ? `Locked crack against ${TEAM[otherSide]}` : 'Your team’s decode is locked'} <strong>{spaced(live[otherKind]!.digits)}</strong></p>}
      {!proposed && <section className="guess-status" aria-live="polite">
        <p>{message}</p>
        {guess.revisedBy && <p>{nameOf(view, guess.revisedBy)} reopened the suggested guess.</p>}
        {guess.editedBy && <p>{nameOf(view, guess.editedBy)} last edited the numbers.</p>}
      </section>}
      {ghost}
    </Shell>
  );
}

/** Nothing left for this player to guess. A clue-giver can watch, but not react (RND-15). */
function Watch({ giver, ...play }: PlayProps & { giver: boolean }) {
  const { TEAM } = useTeams();
  const { view, game, team } = play;
  const live = game.live!;
  const watching = giver && !settled(live.decode);
  const them = rival(team);
  const steps = [
    { team, kind: 'decode', done: settled(live.decode) },
    ...(live.intercept ? [{ team, kind: 'intercept', done: settled(live.intercept) }] : []),
    { team: them, kind: 'decode', done: live.theyLocked.decode },
    ...(live.intercept ? [{ team: them, kind: 'intercept', done: live.theyLocked.intercept }] : []),
  ];
  const title = watching ? 'Your team is guessing. Keep a straight face' : 'Waiting for the round result';
  const own = live.clues![team];
  const guessed = live.intercept?.locked && live.clues![them];
  return (
    <Shell {...play} table={team} title={title} foot={<HostHelp {...play} />}>
      <h1>{title}</h1>
      {view.round === 1 && <p>Cracking the other team’s code starts in round 2.</p>}
      {own && (
        <section className="part">
          <h2 className="small">{live.decode?.locked ? 'Your locked decode' : 'Your team’s decode'}</h2>
          {watching && live.decode?.editedBy && <p>{nameOf(view, live.decode.proposedBy ?? live.decode.editedBy)} {live.decode.proposedBy ? 'suggested this guess.' : 'last edited the numbers.'}</p>}
          <Ticket className="slots">
            {own.map((clue, k) => <div key={k}><span className="word">{clue}</span><Coin digit={live.decode!.digits[k]!} team={team} big /></div>)}
          </Ticket>
        </section>
      )}
      {!own && <p>Your team sent no clues this round.</p>}
      {guessed && <section className="part">
        <h2 className="small">Your locked crack against {TEAM[them]}</h2>
        <Ticket className="slots">{guessed.map((clue, k) => <div key={k}><span className="word">{clue}</span><Coin digit={live.intercept!.digits[k]!} team={them} big /></div>)}</Ticket>
      </section>}
      <WaitList label="Guess progress for both teams" items={steps.map(({ team: t, kind, done }) => {
        const guess = t === team ? kind === 'decode' ? live.decode : live.intercept : null;
        const eligible = view.players.filter(p => p.team === t && (kind === 'intercept' || p.id !== live.givers[t]));
        const others = eligible.filter(p => p.connected && p.id !== guess?.proposedBy);
        const waiting = others.length ? others : eligible.filter(p => p.connected);
        return {
          key: `${t}-${kind}`, team: t, who: done ? TEAM[t] : list((waiting.length ? waiting : eligible).map(p => p.name)) || TEAM[t],
          done, doing: guess?.proposedBy ? 'To confirm' : kind === 'decode' ? 'Decoding' : 'Cracking',
          did: guess?.missed ? 'Skipped' : kind === 'decode' ? 'Decode finished' : 'Crack finished', away: !waiting.length,
        };
      })} />
    </Shell>
  );
}
