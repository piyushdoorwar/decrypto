import { useState } from 'react';
import { HowToPlay } from './HowToPlay.tsx';
import { useMove } from './hooks.ts';
import { Ask, Problem, SoundSwitch, Symbol, type Player } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
import { useTeams } from './teams.tsx';

type Question = { is: 'leave' } | { is: 'stop' } | { is: 'remove'; player: Player };

export function Menu(play: PlayProps) {
  const { TEAM } = useTeams();
  const { view, room, onLeave, code } = play;
  const { move, problem } = useMove(room);
  const [question, setQuestion] = useState<Question | null>(null);
  const host = view.hostId === view.you;
  const seated = view.players.filter(p => p.team).sort((a, b) => (a.team === b.team ? 0 : a.team === 'm' ? -1 : 1));
  return (
    <Shell {...play} table={null} title="Help">
      <SoundSwitch />
      <h1>How to play</h1>
      <HowToPlay />
      <section className="part">
        <h2 className="small">Room {code}</h2>
        <ul className="people">
          {seated.map(p => (
            <li key={p.id}>
              <Symbol team={p.team!} /><span className="hush">{TEAM[p.team!]}</span>
              <span className="word">{p.name}</span>
              <span className="soft">{[p.id === view.you && 'You', p.id === view.hostId && 'Host', p.bot && 'Bot', !p.connected && 'Away'].filter(Boolean).join(', ')}</span>
              {host && p.id !== view.you && <button className="link" onClick={() => setQuestion({ is: 'remove', player: p })}>Remove</button>}
            </li>
          ))}
        </ul>
        <Problem>{problem?.message}</Problem>
        <div className="row">
          <button className="link" onClick={() => setQuestion({ is: 'leave' })}>Leave the game</button>
          {host && <button className="link" onClick={() => setQuestion({ is: 'stop' })}>End the game for everyone</button>}
        </div>
      </section>
      {question?.is === 'leave' && <Ask title="Leave the game?" text="Your seat stays open, so you can come back with the same link." yes="Leave" onClose={() => setQuestion(null)}
        onYes={() => { void room.send({ type: 'leave' }).catch(() => {}); onLeave(); }} />}
      {question?.is === 'stop' && <Ask title="End the game?" text="Nobody wins, and everyone sees both teams' words." yes="End the game" onClose={() => setQuestion(null)} onYes={() => void move({ type: 'stop' })} />}
      {question?.is === 'remove' && <Ask title={`Remove ${question.player.name}?`} text={question.player.bot ? 'You can add a bot again in the lobby.' : "They can't come back to this room."} yes="Remove" onClose={() => setQuestion(null)}
        onYes={() => void move({ type: 'remove', target: question.player.id })} />}
    </Shell>
  );
}
