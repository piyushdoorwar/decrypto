import { WORD_POINTS } from '../rules.ts';
import { useMove } from './hooks.ts';
import { Coin, Fit, nameOf, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
import { WaitList } from './WaitList.tsx';
import { useTeams } from './teams.tsx';

export function HideWords({ hidden, setHidden }: Pick<PlayProps, 'hidden' | 'setHidden'>) {
  return <button className="link" onClick={() => setHidden(!hidden)}>{hidden ? 'Show words' : 'Hide words'}</button>;
}

/** The team's four words on one ticket. */
export function WordTicket({ game, team, hidden }: Pick<PlayProps, 'game' | 'team' | 'hidden'>) {
  return (
    <Ticket className="words">
      {game.words.map((w, k) => <div key={k}><Coin digit={k + 1} team={team} /><Fit>{hidden ? 'Hidden' : w}</Fit></div>)}
    </Ticket>
  );
}

export function YourWords(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room } = play;
  const { move, busy, problem } = useMove(room);
  const ready = game.ready.includes(view.you);
  const { askedBy, done, decision } = game.swap;
  const paused = view.pausedAt !== null;
  const mayBegin = ready && view.hostId === view.you;
  const swapMessage = decision?.outcome === 'accepted' ? `${nameOf(view, decision.by)} agreed to ${nameOf(view, decision.askedBy)}’s request. Your team has new words and everyone’s Ready status was reset.`
    : decision?.outcome === 'declined' ? `${nameOf(view, decision.by)} declined the request. Your words stayed the same.`
      : decision?.outcome === 'withdrawn' ? `${nameOf(view, decision.by)} withdrew the request.`
        : done ? 'Your team has new words. Check all four before tapping Ready.' : null;
  const title = `${TEAM[team]}, these are your words`;
  return (
    <Shell {...play} table={team} title={title}
      action={ready ? mayBegin && <button className="second" disabled={busy || paused || !!askedBy} onClick={() => void move({ type: 'begin' })}>Start without waiting</button> : <button className="go" disabled={busy || ready || paused || !!askedBy} onClick={() => void move({ type: 'ready', wordsChanged: done })}>Ready</button>}
      problem={problem?.message}>
      <div className="row"><h1>{title}</h1><HideWords {...play} /></div>
      {askedBy && <section className="word-request part">
        <p role="status">{askedBy === view.you ? 'You asked for different words. A teammate needs to agree.' : `${nameOf(view, askedBy)} asked for four different words.`}</p>
        {askedBy === view.you
          ? <button className="second" disabled={busy || paused} onClick={() => void move({ type: 'swapWords', request: askedBy, decision: 'withdraw' })}>Withdraw request</button>
          : <div className="pair">
            <button className="go" disabled={busy || paused} onClick={() => void move({ type: 'swapWords', request: askedBy })}>Agree to new words</button>
            <button className="second" disabled={busy || paused} onClick={() => void move({ type: 'swapWords', request: askedBy, decision: 'decline' })}>Keep these words</button>
          </div>}
      </section>}
      {swapMessage && <p className="word-request" role="status">{swapMessage}</p>}
      <WordTicket {...play} />
        <ol className="steps">
          <li>Each round, one of you gives three clues. Each clue is about one of these words, and the order is secret.</li>
          <li>From round 2, crack {OWN[team === 'm' ? 'i' : 'm']} code to win 1 point. If your team gets its own code wrong, they win 1 point.</li>
          <li>After {view.rounds} rounds, name {OWN[team === 'm' ? 'i' : 'm']} four words for {WORD_POINTS} points each. The most points wins.</li>
        </ol>
      <p>Keep them secret from {TEAM[team === 'm' ? 'i' : 'm']}. They stay the same all game.</p>
      {!done && !askedBy && <button className="link" disabled={busy || paused} onClick={() => void move({ type: 'swapWords', request: null })}>Ask your team for new words</button>}
      {ready && <WaitList items={view.players.filter(p => p.team).sort((a, b) => (a.team === b.team ? 0 : a.team === 'm' ? -1 : 1)).map(p => ({
        key: p.id, team: p.team!, who: nameOf(view, p.id), done: game.ready.includes(p.id), doing: 'Reading', did: 'Ready', away: !p.connected,
      }))} />}
    </Shell>
  );
}
