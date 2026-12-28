import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { GIVER_GRACE, type Phase, type Team } from '../rules.ts';
import { useMove, useNow } from './hooks.ts';
import { mustAct } from './moments.ts';
import { Ask, list, nameOf, Problem, Symbol } from './pieces.tsx';
import { ReactionLog } from './Reactions.tsx';
import type { PlayProps, Tab } from './RoomScreen.tsx';
import { Clock, TimeLine } from './Timer.tsx';
import { useTeams } from './teams.tsx';

type Points = Record<Team, number>;

export function ScoreBar({ view, right, points }: Pick<PlayProps, 'view'> & { right: ReactNode; points?: Points }) {
  const { TEAM } = useTeams();
  const score = points ?? (view.score && { m: view.score.m.points, i: view.score.i.points });
  const phase = view.phase === 'over' ? 'Game over' : ['naming', 'marking', 'named'].includes(view.phase) ? 'The final'
    : view.round ? `Round ${view.round} of ${view.rounds}` : 'New game';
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
export function Shell({ table, title, children, action, foot, right, extra, points, onSkipAnimation, ...play }: PlayProps & {
  table: Team | null; title: string; children: ReactNode; action?: ReactNode; foot?: ReactNode; right?: string; extra?: ReactNode; points?: Points; onSkipAnimation?: () => void;
}) {
  const { TEAM } = useTeams();
  const { view, tab, setTab, team } = play;
  const tabs: [Tab, string][] = [['play', 'Play'], ['clues', 'Clues'], ['help', 'Help']];
  const scroll = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (scroll.current) scroll.current.scrollTop = 0; }, [tab]);
  const turn = view.pausedAt === null && mustAct(view);
  const reading = play.game.reading;
  const resultStatus = reading && (view.hostId === view.you ? (reading.waiting.length ? 'Waiting for readers' : 'Ready to continue')
    : reading.read.includes(view.you) ? 'Waiting for host' : 'Result to read');
  const ready = view.phase === 'words' && !play.game.ready.includes(view.you);
  const prompt = view.pausedAt !== null ? 'Paused' : turn ? 'Your turn' : resultStatus ? resultStatus
    : view.phase === 'words' && play.game.swap.askedBy ? 'Word request'
      : ready ? play.game.swap.done ? 'Words changed' : 'Read your words' : view.phase === 'over' && tab !== 'play' ? 'Game result'
        : tab !== 'play' && ['words', 'clues', 'guess', 'naming', 'marking'].includes(view.phase) ? 'Waiting' : '';
  return (
    <div className={`screen game ${table ?? ''} ${onSkipAnimation ? 'play' : ''}`}>
      {extra}
      <ScoreBar view={view} points={points} right={right ?? <Clock {...play} />} />
      <TimeLine {...play} />
      <div className="game-scroll" ref={scroll} onClick={onSkipAnimation}>
        {tab === 'play' && <Where phase={view.phase} />}
        {tab === 'play' && view.pausedAt !== null && <Paused {...play} />}
        <main className={tab !== 'play' || right || view.phase === 'over' ? 'still' : undefined} aria-label={title}>{children}</main>
        {foot && <div className="foot">{foot}</div>}
      </div>
      {tab === 'play' && (reading || view.phase === 'over') && <ReactionLog {...play} />}
      {(onSkipAnimation || action) && <div className="primary-action">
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

function Paused({ view }: PlayProps) {
  const { TEAM } = useTeams();
  const short = (['m', 'i'] as const).filter(t => view.players.filter(p => p.team === t && p.connected).length < 2).map(t => TEAM[t]);
  const away = view.players.filter(p => p.team && !p.connected).map(p => p.name);
  return (
    <p className="banner" role="status">
      Game paused. {short.length > 0 && `Each team needs two players. Short: ${list(short)}. `}
      {away.length > 0 && `Away: ${list(away)}. `}The timer resumes when both teams have two players. The host can end the game in Help if they don't return.
    </p>
  );
}

/** Lets the host move things along when someone is taking too long or has gone (TIME-03, NET-04). */
export function HostHelp({ view, room, game }: PlayProps) {
  const { TEAM } = useTeams();
  const now = useNow(room.offset);
  const { move, busy, problem } = useMove(room);
  const [ask, setAsk] = useState(false);
  if (view.hostId !== view.you || view.pausedAt !== null) return null;
  const gone = view.phase === 'clues' && game.live
    ? (['m', 'i'] as const).filter(t => {
      const giver = view.players.find(p => p.id === game.live!.givers[t]);
      return !game.live!.cluesSent[t] && (!giver || (giver.goneAt !== null && now >= giver.goneAt + GIVER_GRACE));
    })
    : [];
  const canSkip = view.skipAt !== null && now >= view.skipAt;
  if (!gone.length && !canSkip) return null;
  return (
    <>
      <Problem>{problem?.message}</Problem>
      {gone.map(t => (
        <button key={t} className="link" disabled={busy} onClick={() => void move({ type: 'replaceGiver', team: t })}>
          {nameOf(view, game.live!.givers[t])} is away. Let someone else on {TEAM[t]} give clues
        </button>
      ))}
      {canSkip && <button className="link" disabled={busy} onClick={() => setAsk(true)}>Stop waiting and move on</button>}
      {canSkip && ask && <Ask title="Stop waiting?" yes="Move on" onClose={() => setAsk(false)} onYes={() => void move({ type: 'skip' })}
        text={view.phase === 'clues' ? 'Any team that has not sent clues gets a misread. The other team earns a point for it.'
          : view.phase === 'guess' ? 'Unlocked decodes count as misreads and give the other team a point. Unlocked cracks score zero.'
            : view.phase === 'naming' ? 'The words currently in the shared boxes will be submitted. Empty boxes count as unanswered.'
              : 'Only answers already accepted by the game will count.'} />}
    </>
  );
}
