import { useEffect, useRef, useState } from 'react';
import { codeProblem, type GuessKind } from '../rules.ts';
import { cluesFor } from './GiveClues.tsx';
import { useCoinDrag } from './drag.tsx';
import { useMove, useSettled } from './hooks.ts';
import { Coin, Fit, list, nameOf, rival, spaced, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { play as sound } from './sound.ts';
import { Shell } from './Shell.tsx';
import { WaitList } from './WaitList.tsx';
import { HideWords } from './YourWords.tsx';
import { ownerOf, useTeams } from './teams.tsx';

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
  return <Choose key={kind} {...play} kind={kind} onSwitch={alsoOpen ? () => { setWanted(alsoOpen); } : null} />;
}

function Choose({ kind, onSwitch, ...play }: PlayProps & { kind: GuessKind; onSwitch: (() => void) | null }) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room, hidden } = play;
  const live = game.live!;
  const decode = kind === 'decode';
  const side = decode ? team : rival(team);
  const guess = live[kind]!;
  const clues = live.clues![side]!;
  const { move, busy, problem, clear } = useMove(room);
  // Shown at once on this phone, until the room has answered.
  const [mine, setMine] = useState<number[] | null>(null);
  const latest = useRef(0);
  const digits = mine ?? guess.digits;
  const full = digits.every(Boolean);
  const must = live.must[side];
  const impossible = full ? codeProblem(digits, must) : null; // RND-14
  const eligible = view.players.filter(p => p.team === team && p.id !== view.you && (!decode || p.id !== live.givers[team]));
  const helpers = eligible.filter(p => p.connected).map(p => p.name);
  const away = eligible.filter(p => !p.connected).map(p => p.name);
  const proposed = guess.proposedBy;
  const confirming = !!proposed && proposed !== view.you;
  const waiting = proposed === view.you && helpers.length > 0;
  const stopped = view.pausedAt !== null;
  const editable = !stopped && !proposed;
  const otherKind = decode ? 'intercept' : 'decode';
  // A suggestion can arrive under a finger that is about to press something else.
  const settled = useSettled(confirming ? 'confirm' : 'own', !confirming);

  // A refused move is explained for a while, and not once it no longer matters.
  useEffect(() => { if (!problem) return; const timer = setTimeout(clear, 6000); return () => clearTimeout(timer); }, [problem, clear]);

  const change = async (next: number[]) => {
    const n = ++latest.current;
    setMine(next);
    await move({ type: 'draft', kind, digits: next, previous: digits });
    if (latest.current === n) setMine(null);
  };
  const spent = (d: number) => digits.filter(x => x === d).length >= 2;
  /** Drops a coin on a space. Whatever was there moves to where the coin came from, or back to the bottom. */
  const place = (d: number, to: number, from: number | null) => {
    if (from === to || digits[to] === d) return;
    if (from === null && spent(d)) return;
    sound('place');
    void change(digits.map((x, k) => (k === to ? d : k === from ? digits[to]! : x)));
  };
  const { ghost, over, held, spaces, grip } = useCoinDrag(place, side, editable);
  const put = (d: number) => {
    const space = digits.indexOf(0);
    if (space < 0 || spent(d)) return;
    sound('place');
    void change(digits.map((x, k) => (k === space ? d : x)));
  };
  const take = (k: number) => { sound('clear'); void change(digits.map((x, j) => (j === k ? 0 : x))); };

  // UI-33: number keys, for people at a computer.
  const keys = useRef((_: string) => {});
  keys.current = key => {
    if (!editable) return;
    if (/^[1-4]$/.test(key)) put(Number(key));
    else if (key === 'Backspace' && digits.some(Boolean)) take(digits.findLastIndex(Boolean));
  };
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('dialog[open]') || (e.target as Element).closest?.('input')) return;
      keys.current(e.key);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);

  const title = decode ? `Which numbers did ${nameOf(view, live.givers[team])} mean?` : `Crack ${OWN[side]} code`;
  const partners = list(helpers).replace(' and ', ' or ');
  const whose = (id: string) => (id === view.you ? 'your' : ownerOf(nameOf(view, id)));
  const { reopened } = guess;
  const notice = waiting ? <p>You suggest <b>{spaced(guess.digits)}</b>. Waiting for {partners} to confirm.</p>
    : confirming ? <p><b>{nameOf(view, proposed)}</b> {`suggests ${spaced(guess.digits)}. ${helpers.length > 1 ? 'One of you must confirm.' : 'Waiting for you.'}`}</p>
      : reopened ? <p><b>{nameOf(view, reopened.by)}</b> {reopened.by === view.you ? 'are' : 'is'} changing {whose(reopened.from)} suggestion, {spaced(reopened.digits)}.</p>
        : guess.editedBy && guess.editedBy !== view.you && digits.some(Boolean) ? <p><b>{nameOf(view, guess.editedBy)}</b> is choosing numbers too. You share this board.</p>
          : helpers.length ? <p>{partners} will be asked to confirm.</p>
            : away.length ? <p>{list(away)} {away.length === 1 ? 'is' : 'are'} away, so you decide alone.</p>
              : <p>You decide alone, because your teammate wrote the clues.</p>;
  const reopen = <button className="second" disabled={busy || stopped} onClick={() => void move({ type: 'reviseGuess', kind, digits: guess.digits, proposedBy: proposed! })}>Change it</button>;
  const lock = (label: string) => (
    <button key={label} className={confirming ? 'go nudge' : 'go'} disabled={busy || !!mine || stopped || !full || !!impossible || !settled}
      onClick={() => void move({ type: 'lock', kind, digits, previous: guess.digits, confirm: !!proposed })}>{label}</button>
  );

  return (
    <Shell {...play} table={side} title={title} problem={problem?.message ?? (stopped || proposed ? null : impossible)} notice={stopped ? null : <>
      {notice}
      {!decode && onSwitch && <button className="link" onClick={onSwitch}>You have not locked your own team’s clues yet. Do it now</button>}
    </>} action={waiting ? reopen
      : proposed ? <div className="pair">{reopen}{lock(confirming ? 'Confirm' : 'Lock guess')}</div>
        : lock(helpers.length ? 'Suggest this' : 'Lock guess')}
    foot={decode && onSwitch && <button className="link" onClick={onSwitch}>Crack {OWN[rival(team)]} code first</button>}>
      <div>
        <div className="row"><h1>{title}</h1>{decode && <HideWords {...play} />}</div>
        <p className="sub">{decode ? `Match each clue to one of your words. If this is wrong, ${TEAM[rival(team)]} gets 1 point.` : 'Their older clues are a hint. Right is 1 point. Wrong costs nothing.'}</p>
        {must.length > 0 && <p className="sub must">This code has {list(must.map(String))} in it.</p>}
      </div>
      <div className="part pinned">
        <Ticket className="slots">
          {clues.map((clue, k) => (
            <div key={k} ref={el => { spaces.current[k] = el; }} className={over === k ? 'over' : ''}>
              <Fit>{clue}</Fit>
              <button {...grip(digits[k]!, () => take(k), k)} className={held?.from === k ? 'held' : ''} disabled={!digits[k] || !editable} aria-label={digits[k] ? `Clear ${digits[k]} from ${clue}` : `${clue}, empty`}>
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
            <button key={d} {...grip(d, () => put(d))} disabled={!editable || spent(d)} className={spent(d) ? 'used' : held?.from === null && held.digit === d ? 'held' : ''}>
              <Coin digit={d} />
              {decode ? <span className="word">{hidden ? 'Hidden' : game.words[d - 1]}</span>
                : <span className="word">{past.length ? past.map(c => <span key={c}>{c}</span>) : <span className="none-yet">No clues yet</span>}</span>}
            </button>
          );
        })}
      </div>
      {editable && <p className="lab">Tap a number to place it, or drag it. A number can be used twice. Tap a placed one to take it back.</p>}
      {live[otherKind]?.locked && <p>{decode ? `Your team’s guess for ${OWN[rival(team)]} code is locked:` : 'Your own team’s clues are locked:'} <strong>{spaced(live[otherKind]!.digits)}</strong></p>}
      {ghost}
    </Shell>
  );
}

/** Nothing left for this player to guess. A clue-giver can watch, but not react (RND-15). */
function Watch({ giver, ...play }: PlayProps & { giver: boolean }) {
  const { TEAM, OWN } = useTeams();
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
  const title = watching ? 'Your team is guessing. Do not give hints' : 'Your guesses are locked';
  const own = live.clues![team];
  const theirs = live.clues![them];
  const alone = (guess: typeof live.decode) => guess?.locked && guess.away.length > 0 && guess.lockedBy
    && <p className="lab">{nameOf(view, guess.lockedBy)} locked this alone while {list(guess.away.map(id => (id === view.you ? 'you' : nameOf(view, id))))} {guess.away.length === 1 && guess.away[0] !== view.you ? 'was' : 'were'} away.</p>;
  return (
    <Shell {...play} table={team} title={title} notice={watching ? <p>Waiting for your team to guess.</p> : undefined}>
      <h1>{title}</h1>
      {own ? (
        <section className="part">
          <h2 className="small">{live.decode?.locked ? 'Your team’s clues, locked' : 'Your team’s clues'}</h2>
          {watching && live.decode?.editedBy && <p>{nameOf(view, live.decode.proposedBy ?? live.decode.editedBy)} {live.decode.proposedBy ? 'suggested these numbers.' : 'is choosing the numbers.'}</p>}
          <Ticket className="slots">
            {own.map((clue, k) => <div key={k}><Fit>{clue}</Fit><Coin digit={live.decode!.digits[k]!} team={team} big /></div>)}
          </Ticket>
          {alone(live.decode)}
        </section>
      ) : <p>Your team sent no clues this round.</p>}
      {theirs && <section className="part">
        <h2 className="small">{live.intercept?.locked ? `Your guess for ${OWN[them]} code, locked` : `${OWN[them]} clues`}</h2>
        <Ticket className="slots">{theirs.map((clue, k) => <div key={k}><Fit>{clue}</Fit>{live.intercept && <Coin digit={live.intercept.digits[k]!} team={them} big />}</div>)}</Ticket>
        {alone(live.intercept)}
        {!live.intercept && <p>You can try to crack their code from round 2.</p>}
      </section>}
      <WaitList label="Who is still guessing" items={steps.map(({ team: t, kind, done }) => {
        const guess = t === team ? kind === 'decode' ? live.decode : live.intercept : null;
        const eligible = view.players.filter(p => p.team === t && (kind === 'intercept' || p.id !== live.givers[t]));
        const others = eligible.filter(p => p.connected && p.id !== guess?.proposedBy);
        const waiting = others.length ? others : eligible.filter(p => p.connected);
        return {
          key: `${t}-${kind}`, team: t, who: done ? TEAM[t] : list((waiting.length ? waiting : eligible).map(p => p.name)) || TEAM[t],
          done, doing: guess?.proposedBy ? 'To confirm' : kind === 'decode' ? 'Own clues' : 'Cracking',
          did: guess?.missed ? 'Skipped' : kind === 'decode' ? 'Own clues done' : 'Cracking done', away: !waiting.length,
        };
      })} />
    </Shell>
  );
}
