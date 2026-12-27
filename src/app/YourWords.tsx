import { WORD_POINTS } from '../rules.ts';
import { useMove } from './hooks.ts';
import { Coin, nameOf, Problem, Ticket } from './pieces.tsx';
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
      {game.words.map((w, k) => <div key={k}><Coin digit={k + 1} team={team} /><span className="word">{hidden ? 'Hidden' : w}</span></div>)}
    </Ticket>
  );
}

export function YourWords(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room } = play;
  const { move, busy, problem } = useMove(room);
  const ready = game.ready.includes(view.you);
  const { askedBy, done } = game.swap;
  const title = `${TEAM[team]}, these are your words`;
  return (
    <Shell {...play} table={team} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      <button className="go" disabled={busy || ready} onClick={() => void move({ type: 'ready' })}>{ready ? "You're ready" : 'Ready'}</button>
      {ready && view.hostId === view.you && <button className="link" disabled={busy} onClick={() => void move({ type: 'begin' })}>Start without waiting</button>}
    </>}>
      <div className="row"><h1>{title}</h1><HideWords {...play} /></div>
      <WordTicket {...play} />
      {!ready && (
        <ol className="steps">
          <li>Each round, one of you gives clues to a secret code made from these numbers.</li>
          <li>Crack {OWN[team === 'm' ? 'i' : 'm']} code for 1 point. Misread your own, and they get 1.</li>
          <li>After {view.rounds} rounds, name {OWN[team === 'm' ? 'i' : 'm']} four words for {WORD_POINTS} points each. Most points wins.</li>
        </ol>
      )}
      <p>Keep them secret from {TEAM[team === 'm' ? 'i' : 'm']}. You'll use the same four words all game.</p>
      {ready && <WaitList items={view.players.filter(p => p.team).sort((a, b) => (a.team === b.team ? 0 : a.team === 'm' ? -1 : 1)).map(p => ({
        key: p.id, team: p.team!, who: nameOf(view, p.id), done: game.ready.includes(p.id), doing: 'Reading', did: 'Ready', away: !p.connected,
      }))} />}
      {!done && (askedBy === view.you
        ? <p>A teammate has to agree to new words.</p>
        : <div>
            {askedBy && <p>{nameOf(view, askedBy)} would like four different words.</p>}
            <button className="link" disabled={busy} onClick={() => void move({ type: 'swapWords' })}>{askedBy ? 'Agree to new words' : 'Ask for different words'}</button>
          </div>)}
    </Shell>
  );
}
