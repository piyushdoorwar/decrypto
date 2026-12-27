import type { ReactNode } from 'react';
import type { Phase, Team } from '../rules.ts';
import { useMove, useNow } from './hooks.ts';
import { list, nameOf, Problem, Symbol } from './pieces.tsx';
import type { PlayProps, Tab } from './RoomScreen.tsx';
import { Clock, TimeLine } from './Timer.tsx';
import { useTeams } from './teams.tsx';

export function ScoreBar({ view, right, hideScore = false }: Pick<PlayProps, 'view'> & { right: ReactNode; hideScore?: boolean }) {
  const { TEAM } = useTeams();
  const { score } = view;
  return (
    <header className="bar">
      <span>{view.round ? `Round ${view.round} of ${view.rounds}` : 'New game'}</span>
      {score && !hideScore && (
        <span className="score" role="img" aria-label={`Points: ${TEAM.m} ${score.m.points}, ${TEAM.i} ${score.i.points}`}>
          <Symbol team="m" /><b className="bump" key={`m${score.m.points}`}>{score.m.points}</b>:<b className="bump" key={`i${score.i.points}`}>{score.i.points}</b><Symbol team="i" />
        </span>
      )}
      <span>{right}</span>
    </header>
  );
}

const STEPS: readonly [string, readonly Phase[]][] = [['Clues', ['clues']], ['Guess', ['guess']], ['Reveal', ['reveal']], ['The final', ['naming', 'marking', 'named']]];

/** UI-29: where the game is. The first three repeat every round. */
export function Where({ phase }: { phase: Phase }) {
  if (!STEPS.some(([, phases]) => phases.includes(phase))) return null;
  return <ol className="where" aria-label="Steps">{STEPS.map(([name, phases]) => <li key={name} aria-current={phases.includes(phase) ? 'step' : undefined}>{name}</li>)}</ol>;
}

/** The frame around every step of a game: score, tabs, pauses, and the colour of the table. */
export function Shell({ table, title, children, foot, ...play }: PlayProps & { table: Team | null; title: string; children: ReactNode; foot?: ReactNode }) {
  const { TEAM } = useTeams();
  const { view, tab, setTab, team } = play;
  const tabs: [Tab, string][] = [['play', 'Play'], ['clues', 'Clues'], ['help', 'Help']];
  return (
    <div className={`screen game ${table ?? ''}`}>
      <ScoreBar view={view} right={<Clock {...play} />} />
      <TimeLine {...play} />
      <Where phase={view.phase} />
      <p className="hush" aria-live="polite">{title}</p>
      {view.pausedAt !== null && <Paused {...play} />}
      <main>{children}</main>
      {foot && <div className="foot">{foot}</div>}
      <nav className="tabs" aria-label={`Game, you are on ${TEAM[team]}`}>
        {tabs.map(([key, label]) => <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>{label}</button>)}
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
      Paused. {short.length ? `${list(short)} needs two players.` : ''} {away.length ? `Waiting for ${list(away)} to come back.` : ''}
    </p>
  );
}

/** Lets the host move things along when someone is taking too long or has gone (TIME-03, NET-04). */
export function HostHelp({ view, room, game }: PlayProps) {
  const { TEAM } = useTeams();
  const now = useNow(room.offset);
  const { move, busy, problem } = useMove(room);
  if (view.hostId !== view.you || view.pausedAt !== null) return null;
  const gone = view.phase === 'clues' && game.live
    ? (['m', 'i'] as const).filter(t => !game.live!.cluesSent[t] && !view.players.some(p => p.id === game.live!.givers[t] && p.connected))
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
      {canSkip && <button className="link" disabled={busy} onClick={() => void move({ type: 'skip' })}>Stop waiting and move on</button>}
    </>
  );
}
