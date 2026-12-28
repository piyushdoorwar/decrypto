import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { Team } from '../rules.ts';
import { useMove, useNow } from './hooks.ts';
import { Ask, Coin, list, Mark, nameOf, Problem, rival, Symbol } from './pieces.tsx';
import { ReactionBar } from './Reactions.tsx';
import type { PlayProps, ResultPresentation } from './RoomScreen.tsx';
import { crew, earned, outcome, Totals, useHeadline } from './story.tsx';
import { Shell } from './Shell.tsx';
import { buzz, play, type Sound } from './sound.ts';
import { useTeams } from './teams.tsx';

const at = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;
const TOTAL = 5600;
const STEP = 0.42;
const VERDICT = 1.5;
const STARTS: readonly [Team, number][] = [['m', 0.2], ['i', 2.6]];

/** The one big moment: coins turn over one by one, then the result (UI-20). Tap to skip. */
export function Reveal({ presentation: { done, settle }, ...playProps }: PlayProps & { presentation: ResultPresentation }) {
  const { view, game } = playProps;
  const round = game.past[game.past.length - 1]!;
  useEffect(() => {
    if (done) return;
    buzz([40, 60, 40]);
    const cues: [number, Sound][] = [];
    for (const [team, start] of STARTS) {
      const { decoded, intercepted } = outcome(round[team]);
      for (let k = 0; k < 3; k++) cues.push([start + k * STEP + 0.17, 'turnCoin']);
      cues.push([start + VERDICT, decoded ? 'decoded' : 'misread']);
      if (intercepted) cues.push([start + VERDICT + 0.45, 'intercepted']);
    }
    const timers = cues.map(([seconds, sound]) => setTimeout(() => { play(sound); if (sound === 'intercepted') buzz(120); }, seconds * 1000));
    timers.push(setTimeout(settle, TOTAL));
    return () => timers.forEach(clearTimeout);
  }, [done, settle]);
  const headline = useHeadline(round);
  const next = view.round < view.rounds ? 'Next round' : 'Go to the final';
  const points = done ? undefined : { m: view.score!.m.points - earned(round, 'm'), i: view.score!.i.points - earned(round, 'i') };
  return (
    <ResultShell {...playProps} title="Round result" right="Codes revealed" points={points} next={next} onSkipAnimation={done ? undefined : settle}>
        <h1 className="headline late" style={at(4.7)}>{headline}</h1>
        {STARTS.map(([t, start]) => <Half key={t} team={t} round={round} start={start} view={view} />)}
        <div className="late" style={at(4.8)}><Totals view={view} round={round} /></div>
    </ResultShell>
  );
}

export function ResultShell({ next, title, right, points, onSkipAnimation, children, ...playProps }: PlayProps & {
  next: string; title: string; right: string; points?: Record<Team, number>; onSkipAnimation?: () => void; children: ReactNode;
}) {
  const { view, game, room } = playProps;
  const { move, busy, problem } = useMove(room);
  const [ask, setAsk] = useState(false);
  const now = useNow(room.offset);
  const reading = game.reading!;
  const host = view.hostId === view.you;
  const read = reading.read.includes(view.you);
  const waiting = list(reading.waiting.map(id => nameOf(view, id)));
  const action = host ? <button className="go" disabled={busy || !!waiting} onClick={() => void move({ type: 'next' })}>{next}</button>
    : <button className="go" disabled={busy || read} onClick={() => void move({
      type: 'readResult', phase: view.phase === 'named' ? 'named' : 'reveal', round: view.round, turn: game.final?.turn ?? null,
    })}>{read ? 'Ready to continue' : 'Done reading'}</button>;
  return (
    <Shell {...playProps} table={null} title={title} right={right} points={points} action={action} onSkipAnimation={onSkipAnimation}
      foot={!onSkipAnimation && <>
        <Problem>{problem?.message}</Problem>
        {host ? <>
          <p role="status">{waiting ? `Waiting for ${waiting} to finish reading.` : 'Everyone here is ready to continue.'}</p>
          {waiting && now >= reading.forceAt && <button className="link" onClick={() => setAsk(true)}>Continue without everyone</button>}
          {ask && waiting && <Ask title="Continue before everyone is ready?" text={`${waiting} may still be reading the result.`} yes={next}
            onClose={() => setAsk(false)} onYes={() => void move({ type: 'next', force: true })} />}
        </> : read && <p role="status">Waiting for {nameOf(view, view.hostId)} to continue.</p>}
        <ReactionBar room={room} />
      </>}>
      {children}
    </Shell>
  );
}

function Half({ team, round, start, view }: Pick<PlayProps, 'view'> & { team: Team; round: PlayProps['game']['past'][number]; start: number }) {
  const { TEAM, OWN } = useTeams();
  const half = round[team];
  const { decoded, intercepted } = outcome(half);
  return (
    <section className="rev">
      <div className="row"><h2 className="who"><Symbol team={team} />{OWN[team]} code</h2>
        {half.clues && <span>Clues by {half.giver === view.you ? 'you' : nameOf(view, half.giver)}</span>}</div>
      <div className="trio">
        {half.code.map((d, k) => <div key={d} style={at(start + k * STEP)}><Coin digit={d} team={team} big /></div>)}
        {half.clues?.map((c, k) => <span className="word" key={k}>{c}</span>)}
      </div>
      <ul className="verdicts">
        <Verdict team={team} code={half.code} guess={half.clues && half.decode} right={decoded} word={decoded ? 'Decoded' : 'Misread'}
          people={crew(view, half.decode)} effect={decoded ? 'No points, as it should be' : `1 point to ${TEAM[rival(team)]}`}
          none={half.clues ? 'No guess in time' : 'No clues were sent'} className="late" delay={start + VERDICT} />
        {half.intercept && half.clues && <Verdict team={rival(team)} code={half.code} guess={half.intercept} right={intercepted}
          people={crew(view, half.intercept)} effect={intercepted ? `1 point to ${TEAM[rival(team)]}` : 'No points'}
          word={intercepted ? 'Cracked' : 'Not cracked'} none="No guess in time" className={intercepted ? 'stamp' : 'late'} delay={start + VERDICT + 0.45} />}
      </ul>
    </section>
  );
}

/** One team's guess: right or wrong in a word, and which numbers missed (UI-23). */
function Verdict({ team, code, guess, right, word, people, effect, none, className, delay }: {
  team: Team; code: readonly number[]; guess: { digits: number[]; missed: boolean } | null; right: boolean; word: string; people: string; effect: string; none: string; className: string; delay: number;
}) {
  const { TEAM } = useTeams();
  return (
    <li className={className} style={at(delay)}>
      <div>
        <p className="lab">{people ? <><b>{people}</b> for {TEAM[team]}</> : TEAM[team]}</p>
        <p className={`word ${right ? 'right' : 'wrong'}`}>
          <Mark right={right} />
          {word}
        </p>
        <p className="lab effect">{effect}</p>
      </div>
      {!guess || guess.missed ? <p>{none}</p> : (
        <p className="digits"><span className="hush">Guessed </span>{guess.digits.map((d, k) => (
          <span key={k} className={d === code[k] ? 'hit' : 'miss'}>{d}<span className="hush">{d === code[k] ? ' right, ' : ' wrong, '}</span></span>
        ))}</p>
      )}
    </li>
  );
}
