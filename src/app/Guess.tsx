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
  const proposed = mine === null ? guess.proposedBy : null;
  const stopped = view.pausedAt !== null;

  const change = async (next: number[]) => {
    const n = ++latest.current;
    setMine(next);
    await move({ type: 'draft', kind, digits: next });
    if (latest.current === n) setMine(null);
  };
  /** Drops a coin on a space. Whatever was there moves to where the coin came from, or back to the bottom. */
  const place = (d: number, to: number) => {
    const from = digits.indexOf(d);
    if (from === to) return;
    sound('place');
    void change(digits.map((x, k) => (k === to ? d : k === from ? digits[to]! : x)));
  };
  const { ghost, over, held, spaces, grip } = useCoinDrag(place, side, !stopped);
  const put = (d: number) => {
    const space = digits.indexOf(0);
    if (space < 0) return;
    sound('place');
    void change(digits.map((x, k) => (k === space ? d : x)));
  };

  const title = decode ? `Which numbers did ${nameOf(view, live.givers[team])} mean?` : `Crack ${OWN[side]} code`;
  const message = proposed === view.you ? `Waiting for ${list(helpers).replace(' and ', ' or ')} to confirm.`
    : proposed ? `${nameOf(view, proposed)} suggests ${spaced(guess.digits)}.`
    : guess.editedBy && guess.editedBy !== view.you && !mine && digits.some(Boolean) ? `${nameOf(view, guess.editedBy)} is choosing.`
    : full && helpers.length ? `${list(helpers).replace(' and ', ' or ')} will be asked to confirm.`
    : decode ? 'Tap the numbers in order, or drag them.' : 'Tap or drag three numbers.';
  const label = proposed && proposed !== view.you ? 'Confirm' : proposed ? 'Suggested' : helpers.length ? 'Suggest this' : 'Lock guess';

  return (
    <Shell {...play} table={side} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      <p aria-live="polite">{message}</p>
      <button key={proposed && proposed !== view.you ? 'confirm' : 'own'} className={proposed && proposed !== view.you ? 'go nudge' : 'go'} disabled={busy || stopped || !full || proposed === view.you} onClick={() => void move({ type: 'lock', kind, digits })}>{label}</button>
      {onSwitch && proposed === view.you && <button className="link" onClick={onSwitch}>{decode ? `Meanwhile, crack ${OWN[rival(team)]} code` : 'Meanwhile, decode your own'}</button>}
      <HostHelp {...play} />
    </>}>
      <div><div className="row"><h1>{title}</h1>{decode && <HideWords {...play} />}</div>
        <p className="sub">{decode ? `Match each clue to one of your words. If you get it wrong, ${TEAM[rival(team)]} gets a point.` : 'Which number is each clue about? Their older clues are a hint. Right is 1 point, and wrong costs nothing.'}</p></div>
      <Ticket className="slots">
        {clues.map((clue, k) => (
          <div key={k} ref={el => { spaces.current[k] = el; }} className={over === k ? 'over' : ''}>
            <span className="word">{clue}</span>
            <button {...grip(digits[k]!, () => { sound('clear'); void change(digits.map((x, j) => (j === k ? 0 : x))); })} className={held && held === digits[k] ? 'held' : ''} disabled={!digits[k] || stopped} aria-label={digits[k] ? `Clear ${digits[k]} from ${clue}` : `${clue}, empty`}>
              <Coin key={digits[k]} digit={digits[k]!} team={side} big />
            </button>
          </div>
        ))}
      </Ticket>
      <div className={decode ? 'pick' : 'pick past'}>
        {[1, 2, 3, 4].map(d => {
          const past = cluesFor(game, side, d).map(c => c.clue);
          return (
            <button key={d} {...grip(d, () => put(d))} disabled={stopped || digits.includes(d)} className={digits.includes(d) ? 'used' : held === d ? 'held' : ''}>
              <Coin digit={d} />
              {decode ? <span className="word">{hidden ? 'Hidden' : game.words[d - 1]}</span>
                : <span className="word">{past.length ? past.map(c => <span key={c}>{c}</span>) : <span className="none-yet">No clues yet</span>}</span>}
            </button>
          );
        })}
      </div>
      {ghost}
    </Shell>
  );
}

/** Nothing left for this player to guess. A clue-giver can watch, but not react (RND-15). */
function Watch({ giver, ...play }: PlayProps & { giver: boolean }) {
  const { TEAM } = useTeams();
  const { game, team } = play;
  const live = game.live!;
  const watching = giver && !settled(live.decode);
  const them = rival(team);
  const steps = [
    { team, kind: 'decode', done: settled(live.decode) },
    ...(live.intercept ? [{ team, kind: 'intercept', done: settled(live.intercept) }] : []),
    { team: them, kind: 'decode', done: live.theyLocked.decode },
    ...(live.intercept ? [{ team: them, kind: 'intercept', done: live.theyLocked.intercept }] : []),
  ];
  const title = watching ? 'Your team is guessing. Keep a straight face' : 'Your guesses are locked';
  const own = live.clues![team];
  return (
    <Shell {...play} table={team} title={title} foot={<HostHelp {...play} />}>
      <h1>{title}</h1>
      {own && (
        <Ticket className="slots">
          {own.map((clue, k) => <div key={k}><span className="word">{clue}</span><Coin digit={live.decode!.digits[k]!} team={team} big /></div>)}
        </Ticket>
      )}
      {!own && <p>Your team sent no clues this round.</p>}
      <WaitList items={steps.map(({ team: t, kind, done }) => ({
        key: `${t}-${kind}`, team: t, who: TEAM[t], done, doing: kind === 'decode' ? 'Decoding' : 'Cracking', did: kind === 'decode' ? 'Decode locked' : 'Crack locked',
      }))} />
    </Shell>
  );
}
