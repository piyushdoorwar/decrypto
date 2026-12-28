import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GIVER_GRACE, type Phase, type Team } from '../rules.ts';
import { useMove, useNow } from './hooks.ts';
import { mustAct, waitingFor } from './moments.ts';
import { Ask, list, nameOf, Problem, rival, Symbol } from './pieces.tsx';
import { ReactionLog } from './Reactions.tsx';
import type { PlayProps, Tab } from './RoomScreen.tsx';
import { Clock, clock, TimeLine } from './Timer.tsx';
import { useTeams } from './teams.tsx';

type Points = Record<Team, number>;

export function ScoreBar({ view, right, points }: Pick<PlayProps, 'view'> & { right: ReactNode; points?: Points }) {
  const { TEAM } = useTeams();
  const score = points ?? (view.score && { m: view.score.m.points, i: view.score.i.points });
  const phase = view.phase === 'over' ? 'Game over' : ['naming', 'marking', 'named'].includes(view.phase) ? 'The final'
    : view.round ? `Round ${view.round} of ${view.rounds}` : 'Before round 1';
  return (
    <header className="bar">
      <span>{phase}</span>
      {score && (
        <span className="score" role="img" aria-label={`Points: ${TEAM.m} ${score.m}, ${TEAM.i} ${score.i}`}>
          <Symbol team="m" /><b className="bump" key={`m${score.m}`}>{score.m}</b>:<b className="bump" key={`i${score.i}`}>{score.i}</b><Symbol team="i" />
        </span>
      )}
      <span>{right}</span>
    </header>
  );
}

const STEPS: readonly [string, readonly Phase[]][] = [['Writing clues', ['clues']], ['Guessing codes', ['guess']], ['Round result', ['reveal']]];

/** UI-29: where the game is. The first three repeat every round. */
function Where({ phase }: { phase: Phase }) {
  const step = STEPS.find(([, phases]) => phases.includes(phase));
  return step ? <p className="where">{step[0]}</p> : null;
}

/** The frame around every step of a game: score, tabs, pauses, and the colour of the table. */
export function Shell({ table, title, children, action, notice, problem, foot, right, extra, points, onSkipAnimation, ...play }: PlayProps & {
  table: Team | null; title: string; children: ReactNode; action?: ReactNode; foot?: ReactNode; right?: string; extra?: ReactNode; onSkipAnimation?: () => void;
  /** What a player must know now, always in view above the main button (UI-30). Without one, it says who the game is waiting for. */
  notice?: ReactNode; problem?: string | null | undefined;
}) {
  const { TEAM } = useTeams();
  const { view, tab, setTab, team } = play;
  const tabs: [Tab, string][] = [['play', 'Play'], ['clues', 'Clues'], ['help', 'Help']];
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [tab]);
  const more = useMore(scroll);
  const paused = view.pausedAt !== null;
  const turn = !paused && mustAct(view);
  const reading = play.game.reading;
  const resultStatus = reading && (view.hostId === view.you ? (reading.waiting.length ? 'Waiting' : 'Go on')
    : reading.read.includes(view.you) ? 'Waiting' : 'Result to read');
  const ready = view.phase === 'words' && !play.game.ready.includes(view.you);
  const prompt = paused ? 'Paused' : turn ? 'Your turn' : resultStatus ? resultStatus
    : view.phase === 'words' && play.game.swap.askedBy ? 'Word request'
      : ready ? play.game.swap.done ? 'Words changed' : 'Read your words' : view.phase === 'over' && tab !== 'play' ? 'Game result'
        : tab !== 'play' && ['words', 'clues', 'guess', 'naming', 'marking'].includes(view.phase) ? 'Waiting' : '';
  const onPlay = tab === 'play';
  const waiting = onPlay && !paused && !turn && !ready && notice === undefined ? waitingFor(view) : null;
  const said = onSkipAnimation ? null : notice ?? (waiting && `Waiting for ${waitingNames(waiting, TEAM)} ${waiting.todo}.`);
  return (
    <div className={`screen game ${table ?? ''} ${onSkipAnimation ? 'play' : ''}`}>
      {extra}
      <ScoreBar view={view} points={points} right={right ?? <Clock {...play} />} />
      <TimeLine {...play} />
      {onPlay && (paused ? <Paused {...play} /> : <Late {...play} />)}
      <div className="game-scroll" ref={scroll} onClick={onSkipAnimation}>
        {onPlay && <Where phase={view.phase} />}
        <main className={!onPlay || right || view.phase === 'over' ? 'still' : undefined} aria-label={title}>{children}</main>
        {foot && <div className="foot">{foot}</div>}
      </div>
      {onPlay && more && ['words', 'reveal', 'named', 'over'].includes(view.phase) && !onSkipAnimation && <p className="more-below" aria-hidden="true"><span>More below</span></p>}
      {onPlay && (reading || view.phase === 'over') && <ReactionLog {...play} />}
      {(onSkipAnimation || action || said || problem) && <div className="primary-action">
        {said && <div className="notice" role="status">{said}</div>}
        <Problem>{problem}</Problem>
        {onSkipAnimation ? <button key="skip" className="second" onClick={onSkipAnimation}>Skip animation</button> : action}
      </div>}
      <p id="play-status" className="hush" role="status">{prompt}</p>
      <nav className="tabs" aria-label={`Game, you are on ${TEAM[team]}`}>
        {tabs.map(([key, label]) => <button key={key} aria-label={label} aria-describedby={key === 'play' ? 'play-status' : undefined}
          aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
          {label}{key === 'play' && <small aria-hidden="true">{prompt}</small>}
        </button>)}
      </nav>
    </div>
  );
}

/** Whether there is a good deal more to see further down (UI-32). */
function useMore(scroll: { current: HTMLDivElement | null }): boolean {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const box = scroll.current!;
    const look = () => setMore(box.scrollHeight - box.clientHeight - box.scrollTop > 40);
    look();
    const sizes = new ResizeObserver(look);
    for (const e of [box, ...box.children]) sizes.observe(e);
    box.addEventListener('scroll', look, { passive: true });
    return () => { sizes.disconnect(); box.removeEventListener('scroll', look); };
  });
  return more;
}

/** One name, or up to three, or the team when it is all of theirs. */
const waitingNames = ({ who, team }: { who: string[]; team: Team | null }, TEAM: Record<Team, string>) => (team && who.length > 1 ? TEAM[team] : list(who));

function Paused({ view }: PlayProps) {
  const away = view.players.filter(p => p.team && !p.connected).map(p => p.name);
  return (
    <p className="banner" role="status">
      Game paused{away.length > 0 && ` until ${list(away)} ${away.length === 1 ? 'is' : 'are'} back`}. Each team needs two players.
      {view.minutes > 0 && ' The clock has stopped.'} {view.hostId === view.you ? 'You can end the game in Help.' : `${nameOf(view, view.hostId)} can end the game.`}
    </p>
  );
}

/** Time is up, or someone has gone: what that means, and how the host moves things along (TIME-02, TIME-03, NET-04). */
function Late({ view, room, game, team }: PlayProps) {
  const { TEAM } = useTeams();
  const now = useNow(room.offset);
  const { move, busy, problem } = useMove(room);
  const [ask, setAsk] = useState(false);
  const host = view.hostId === view.you;
  const gone = host && view.phase === 'clues' && game.live
    ? (['m', 'i'] as const).filter(t => {
      const giver = view.players.find(p => p.id === game.live!.givers[t]);
      return !game.live!.cluesSent[t] && (!giver || (giver.goneAt !== null && now >= giver.goneAt + GIVER_GRACE));
    })
    : [];
  const canSkip = host && view.skipAt !== null && now >= view.skipAt;
  const timeUp = view.endsAt !== null && now >= view.endsAt;
  if (!gone.length && !canSkip && !timeUp) return null;

  const cost = view.phase === 'clues' ? `${TEAM[rival(team)]} gets 1 point`
    : view.phase === 'guess' ? (game.live?.decode && !game.live.decode.locked && game.live.givers[team] !== view.you ? `${TEAM[rival(team)]} gets 1 point` : 'your guess does not count')
      : view.phase === 'naming' ? 'the words in the boxes are sent as they are' : 'only the answers the game accepted count';
  const waiting = waitingFor(view);
  const soon = Math.ceil(((view.skipAt ?? 0) - now) / 1000);
  return <>
    <div className="banner" role="status">
      {timeUp && <p>Time’s up. {mustAct(view)
        ? `You can still finish.${host ? '' : ` If ${nameOf(view, view.hostId)} moves on first, ${cost}.`}`
        : waiting && `Still waiting for ${waitingNames(waiting, TEAM)}.`}
        {host && !canSkip && !mustAct(view) && <> You can move on in <span className="count">{clock(soon)}</span>.</>}</p>}
      <Problem>{problem?.message}</Problem>
      {gone.map(t => (
        <button key={t} className="link" disabled={busy} onClick={() => void move({ type: 'replaceGiver', team: t })}>
          {nameOf(view, game.live!.givers[t])} is away. Let someone else on {TEAM[t]} give clues
        </button>
      ))}
      {canSkip && <button className="link" disabled={busy} onClick={() => setAsk(true)}>Stop waiting and move on</button>}
    </div>
    {canSkip && ask && <Ask title="Stop waiting?" yes="Move on" onClose={() => setAsk(false)} onYes={() => void move({ type: 'skip' })}
        text={view.phase === 'clues' ? 'If a team has not sent its clues, the other team gets 1 point.'
          : view.phase === 'guess' ? 'If a team has not locked the numbers for its own clues, the other team gets 1 point. Other open guesses score nothing.'
            : view.phase === 'naming' ? 'The words in the boxes are sent as they are now. Empty boxes score nothing.'
              : 'Only the answers the game has already accepted will count.'} />}
  </>;
}
