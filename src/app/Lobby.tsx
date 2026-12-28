import { useState, type FormEvent } from 'react';
import { COLOUR_KEYS, COLOURS } from '../colours.ts';
import { MAX_TEAM_NAME, type Minutes, type Rounds, type Team } from '../rules.ts';
import { PACK_KEYS, PACKS } from '../words.ts';
import { HowToPlay } from './HowToPlay.tsx';
import { useMove } from './hooks.ts';
import { forgetRoom } from './lastRoom.ts';
import { Problem, Sheet, SoundSwitch, Symbol, Ticket, rival, type Player } from './pieces.tsx';
import type { ScreenProps } from './RoomScreen.tsx';
import { useTeams } from './teams.tsx';

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

export function Lobby({ code, room, view, onLeave }: ScreenProps) {
  const { TEAM } = useTeams();
  const { move, busy, problem } = useMove(room);
  const [chosen, setChosen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Team | null>(null);
  const [copied, setCopied] = useState(false);
  const [rules, setRules] = useState(false);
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
    return <li key={p.id}>{host || p.id === view.you ? <button onClick={() => setChosen(p.id)} aria-label={`Team options for ${p.name}`}>{inside}<span className="more" aria-hidden="true">Team options</span></button> : inside}</li>;
  };

  const myTeam = view.players.find(p => p.id === view.you)?.team;
  const team = (t: Team) => (
    <Ticket className="team">
      {host || myTeam === t
        ? <button className={`stub ${t}`} onClick={() => setEditing(t)} aria-label={`Edit name or colour for ${TEAM[t]}`}><Symbol team={t} /><b>{TEAM[t]}</b><span className="more" aria-hidden="true">Name & colour</span></button>
        : <div className={`stub ${t}`}><Symbol team={t} /><b>{TEAM[t]}</b></div>}
      <ul>
        {view.players.filter(p => p.team === t).map(seat)}
        {!view.players.some(p => p.team === t) && <li><span className="soft">Nobody yet</span></li>}
      </ul>
    </Ticket>
  );
  return (
    <div className="screen lobby">
      <div className="lobby-scroll">
      <main>
        <div className="row">
          <div><p className="lab">Room code</p><h1 className="code">{code}</h1></div>
          <button className="link" onClick={() => void copy()}>{copied ? 'Link copied' : 'Copy link'}</button>
        </div>
        {view.startProblem && <p>{view.startProblem}</p>}
        {!host && !view.startProblem && <p>Waiting for {hostName} to start the game.</p>}
        {team('m')}
        {team('i')}
        <div aria-live="polite" className="part lobby-changes">
          {Object.entries(view.lookChanges).map(([t, change]) => <p key={t}>
            {change.before === change.name ? `${change.by} changed ${change.name}’s colour.` : `${change.by} changed ${change.before} to ${change.name}.`}
          </p>)}
        </div>
        <button className="link" onClick={() => setRules(true)}>How to play</button>
        <div>
          <p className="lab">{COUNT[view.players.length]} {view.players.length === 1 ? 'player' : 'players'}</p>
          {host && (
            <div className="pair">
              {view.bots && view.players.length < 8 && <button className="second" disabled={busy} onClick={() => void move({ type: 'addBot' })}>Add a practice bot</button>}
              {view.players.length > 2 && <button className="second" disabled={busy} onClick={() => void move({ type: 'shuffle' })}>Shuffle teams</button>}
            </div>
          )}
        </div>
        <div>
          <p className="lab" id="rounds">Rounds before the final</p>
          {host ? (
            <div className="seg" role="group" aria-labelledby="rounds">
              {([3, 4, 5, 6] as Rounds[]).map(n => <button key={n} aria-pressed={view.rounds === n} aria-label={`${n} rounds`} onClick={() => void move({ type: 'setRounds', rounds: n })}>{n}</button>)}
            </div>
          ) : <p>{view.rounds}</p>}
          <p className="lab">In the final, each team tries to name the other team’s secret words.</p>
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
          <p className="lab">The timer runs during clues, code guesses and final answers or checks. When it runs out, the game shows who’s still working.</p>
        </div>
        <div>
          <p className="lab" id="pack">Words</p>
          {host ? (
            <div className="seg packs" role="group" aria-labelledby="pack">
              {PACK_KEYS.map(k => <button key={k} aria-pressed={view.pack === k} onClick={() => void move({ type: 'setPack', pack: k })}>{PACKS[k].name}</button>)}
            </div>
          ) : <p>{PACKS[view.pack].name}</p>}
          <p className="lab">Mixed draws from the full word list. Choose a theme to use its words.</p>
        </div>
        <SoundSwitch />
        <Problem>{problem?.message}</Problem>
      </main>
      <div className="foot">
        {host && !view.startProblem && view.players.length < 8 && <button className="second" onClick={() => void invite()}>Invite more players</button>}
        <button className="link" onClick={() => { void room.send({ type: 'leave' }).catch(() => {}); forgetRoom(); onLeave(); }}>Leave the room</button>
      </div>
      </div>
      <div className="primary-action">
        {host && !view.startProblem ? <button className="go" disabled={busy} onClick={() => void move({ type: 'start' })}>Start the game</button>
          : <button className="go" onClick={() => void invite()}>{view.startProblem ? 'Invite players' : 'Invite more players'}</button>}
      </div>
      {rules && <Sheet title="How to play" onClose={() => setRules(false)}><HowToPlay /><button className="go" onClick={() => setRules(false)}>Back to the lobby</button></Sheet>}
      {editing && <EditTeam key={editing} team={editing} view={view} room={room} onClose={() => setEditing(null)} />}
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

/** TEAM-01 to TEAM-03 */
function EditTeam({ team, view, room, onClose }: Pick<ScreenProps, 'view' | 'room'> & { team: Team; onClose: () => void }) {
  const now = view.teams[team];
  const taken = view.teams[rival(team)].colour;
  const [colour, setColour] = useState(now.colour);
  const [name, setName] = useState(now.name === COLOURS[now.colour].name ? '' : now.name);
  const { move, busy, problem } = useMove(room);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (await move({ type: 'setLook', team, name, colour })) onClose();
  };
  return (
    <Sheet title="Name and colour" onClose={onClose}>
      <form className="sheet-form" onSubmit={save}>
        <div>
          <label htmlFor="team-name">Team name</label>
          <input id="team-name" className="field" value={name} maxLength={MAX_TEAM_NAME} autoComplete="off" placeholder={COLOURS[colour].name} onChange={e => setName(e.target.value)} />
        </div>
        <div className="swatches" role="group" aria-label="Colour">
          {COLOUR_KEYS.map(k => (
            <button key={k} type="button" disabled={k === taken} aria-pressed={k === colour} style={{ background: COLOURS[k].fill, color: COLOURS[k].text }} onClick={() => setColour(k)}>
              {COLOURS[k].name}{k === taken && <small>Taken</small>}{k === colour && <small>Chosen</small>}
            </button>
          ))}
        </div>
        <Problem>{problem?.message}</Problem>
        <button className="go" disabled={busy}>Save</button>
      </form>
      <button className="link" onClick={onClose}>Cancel</button>
    </Sheet>
  );
}
