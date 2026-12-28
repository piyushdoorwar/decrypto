import { useState } from 'react';
import { HowToPlay } from './HowToPlay.tsx';
import { useMove } from './hooks.ts';
import { Ask, Problem, Sheet, SoundSwitch, Symbol, type Player } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
import { useTeams } from './teams.tsx';

type Question = { is: 'room' } | { is: 'leave' } | { is: 'stop' } | { is: 'remove'; player: Player };

export function Menu(play: PlayProps) {
  const { TEAM } = useTeams();
  const { view, room, onLeave, code } = play;
  const { move, problem } = useMove(room);
  const [question, setQuestion] = useState<Question | null>(null);
  const host = view.hostId === view.you;
  const seated = view.players.filter(p => p.team).sort((a, b) => (a.team === b.team ? 0 : a.team === 'm' ? -1 : 1));
  return (
    <Shell {...play} table={null} title="Help">
      <div className="row"><h1>How to play</h1><button className="link" onClick={() => setQuestion({ is: 'room' })}>Room controls</button></div>
      <SoundSwitch />
      <HowToPlay />
      <section className="part">
        <h2 className="small">Room {code}</h2>
        <ul className="people">
          {seated.map(p => (
            <li key={p.id}>
              <Symbol team={p.team!} /><span className="hush">{TEAM[p.team!]}</span>
              <span className="word">{p.name}</span>
              <span className="soft">{[p.id === view.you && 'You', p.id === view.hostId && 'Host', p.bot && 'Bot', !p.connected && 'Away'].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
        <Problem>{problem?.message}</Problem>
      </section>
      {question?.is === 'room' && <Sheet title="Room controls" onClose={() => setQuestion(null)}>
        <button className="second" onClick={() => setQuestion({ is: 'leave' })}>{view.phase === 'over' ? 'Leave the room' : 'Leave the game'}</button>
        {host && view.phase !== 'over' && <button className="second" onClick={() => setQuestion({ is: 'stop' })}>End the game for everyone</button>}
        {host && seated.filter(p => p.id !== view.you).map(p => <button className="link" key={p.id} onClick={() => setQuestion({ is: 'remove', player: p })}>Remove {p.name}</button>)}
        <button className="link" onClick={() => setQuestion(null)}>Close</button>
      </Sheet>}
      {question?.is === 'leave' && <Ask title="Leave the game?" text="Your seat stays open, so you can come back with the same link." yes="Leave" onClose={() => setQuestion(null)}
        onYes={() => void room.send({ type: 'leave' }).catch(() => {}).then(onLeave)} />}
      {question?.is === 'stop' && <Ask title="End the game?" text="Nobody wins, and everyone sees both teams' words." yes="End the game" onClose={() => setQuestion(null)}
        onYes={async () => { if (await move({ type: 'stop' })) play.setTab('play'); }} />}
      {question?.is === 'remove' && <Ask title={`Remove ${question.player.name}?`} text={question.player.bot ? 'You can add a bot again in the lobby.' : "They can't come back to this room."} yes="Remove" onClose={() => setQuestion(null)}
        onYes={() => void move({ type: 'remove', target: question.player.id })} />}
    </Shell>
  );
}
