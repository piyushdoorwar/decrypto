import { useMove } from './hooks.ts';
import { Coin, list, nameOf, Problem, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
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
  const { TEAM } = useTeams();
  const { view, game, team, room } = play;
  const { move, busy, problem } = useMove(room);
  const ready = game.ready.includes(view.you);
  const slow = view.players.filter(p => p.team && p.connected && !game.ready.includes(p.id));
  const { askedBy, done } = game.swap;
  const title = `${TEAM[team]}, these are your words`;
  return (
    <Shell {...play} table={team} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      {ready && <p>Waiting for {list(slow.map(p => p.name)) || 'the others'}.</p>}
      <button className="go" disabled={busy || ready} onClick={() => void move({ type: 'ready' })}>{ready ? "You're ready" : 'Ready'}</button>
      {ready && view.hostId === view.you && <button className="link" disabled={busy} onClick={() => void move({ type: 'begin' })}>Start without waiting</button>}
    </>}>
      <div className="row"><h1>{title}</h1><HideWords {...play} /></div>
      <WordTicket {...play} />
      <p>Keep them secret from {TEAM[team === 'm' ? 'i' : 'm']}. You'll use the same four words all game.</p>
      {!done && (askedBy === view.you
        ? <p>A teammate has to agree to new words.</p>
        : <div>
            {askedBy && <p>{nameOf(view, askedBy)} would like four different words.</p>}
            <button className="link" disabled={busy} onClick={() => void move({ type: 'swapWords' })}>{askedBy ? 'Agree to new words' : 'Ask for different words'}</button>
          </div>)}
    </Shell>
  );
}
