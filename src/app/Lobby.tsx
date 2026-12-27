import { useState } from 'react';
import type { Minutes, Team } from '../rules.ts';
import { useMove } from './hooks.ts';
import { forgetRoom } from './lastRoom.ts';
import { Problem, Sheet, SoundSwitch, Symbol, TEAM, Ticket, rival, type Player } from './pieces.tsx';
import type { ScreenProps } from './RoomScreen.tsx';

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

export function Lobby({ code, room, view, onLeave }: ScreenProps) {
  const { move, busy, problem } = useMove(room);
  const [chosen, setChosen] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const host = view.hostId === view.you;
  const hostName = view.players.find(p => p.id === view.hostId)?.name ?? 'the host';
  const player = view.players.find(p => p.id === chosen);
  const link = `${location.origin}/r/${code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      prompt('Copy this link', link);
    }
  };
  const invite = async () => {
    try {
      await navigator.share({ title: 'Decrypto', text: 'Join my Decrypto room', url: link });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy();
    }
  };

  const seat = (p: Player) => {
    const tag = [p.id === view.you && 'You', p.id === view.hostId && 'Host', p.bot && 'Bot', !p.connected && 'Away'].filter(Boolean).join(', ');
    const inside = <><span className="word">{p.name}</span><span className="soft">{tag}</span></>;
    return <li key={p.id}>{host || p.id === view.you ? <button onClick={() => setChosen(p.id)} aria-label={`${p.name}${tag ? `, ${tag}` : ''}. Change`}>{inside}<span className="more" aria-hidden="true">Change</span></button> : inside}</li>;
  };

  const team = (t: Team) => (
    <Ticket className="team">
      <div className={`stub ${t}`}><Symbol team={t} /><b>{TEAM[t]}</b></div>
      <ul>
        {view.players.filter(p => p.team === t).map(seat)}
        {!view.players.some(p => p.team === t) && <li><span className="soft">Nobody yet</span></li>}
      </ul>
    </Ticket>
  );
  return (
    <div className="screen">
      <main>
        <div className="row">
          <div><p className="lab">Room code</p><h1 className="code">{code}</h1></div>
          <button className="link" onClick={() => void copy()}>{copied ? 'Link copied' : 'Copy link'}</button>
        </div>
        {team('m')}
        {team('i')}
        <div className="row">
          <span>{COUNT[view.players.length]} {view.players.length === 1 ? 'player' : 'players'}</span>
          {host && view.players.length > 2 && <button className="link" disabled={busy} onClick={() => void move({ type: 'shuffle' })}>Shuffle teams</button>}
        </div>
        <div>
          <p className="lab" id="minutes">Minutes for each step</p>
          {host ? (
            <div className="seg" role="group" aria-labelledby="minutes">
              {([0, 1, 2, 3] as Minutes[]).map(m => (
                <button key={m} aria-pressed={view.minutes === m} onClick={() => void move({ type: 'setMinutes', minutes: m })}>{m || 'Off'}</button>
              ))}
            </div>
          ) : <p>{view.minutes || 'No timer'}</p>}
        </div>
        <SoundSwitch />
        {host && view.bots && view.players.length < 8 && (
          <div><button className="link" disabled={busy} onClick={() => void move({ type: 'addBot' })}>Add a practice bot</button></div>
        )}
        <Problem>{problem?.message}</Problem>
      </main>
      <div className="foot">
        {view.startProblem ? (
          <><p>{view.startProblem}</p><button className="go" onClick={() => void invite()}>Invite players</button></>
        ) : host ? (
          <>
            <button className="go" disabled={busy} onClick={() => void move({ type: 'start' })}>Start the game</button>
            {view.players.length < 8 && <button className="link" onClick={() => void invite()}>Invite more players</button>}
          </>
        ) : (
          <><p>Waiting for {hostName} to start the game.</p><button className="go" onClick={() => void invite()}>Invite more players</button></>
        )}
        <button className="link" onClick={() => { void room.send({ type: 'leave' }).catch(() => {}); forgetRoom(); onLeave(); }}>Leave the room</button>
      </div>
      {player && player.team && (
        <Sheet title={player.id === view.you ? 'Your seat' : player.name} onClose={() => setChosen(null)}>
          <button className="go" onClick={() => { setChosen(null); void move({ type: 'setTeam', team: rival(player.team!), target: player.id }); }}>Move to {TEAM[rival(player.team)]}</button>
          {player.id !== view.you && <button className="link" onClick={() => { setChosen(null); void move({ type: 'remove', target: player.id }); }}>Remove from the room</button>}
          <button className="link" onClick={() => setChosen(null)}>Cancel</button>
        </Sheet>
      )}
    </div>
  );
}
