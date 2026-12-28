import { useState } from 'react';
import { sameWord, type Team } from '../rules.ts';
import { cluesFor, SentClues } from './GiveClues.tsx';
import { useKept, type Game } from './hooks.ts';
import { Coin, Fit, Mark, rival, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
import { Story } from './story.tsx';
import { useTeams } from './teams.tsx';

/** This player's private guesses at the other team's words (UI-04). Kept on this phone, for this game only. */
export const useNotes = (code: string, game: Game) =>
  useKept<string[]>(`notes:${code}:${game.startedAt ?? game.words.join('-')}`, ['', '', '', '']);

export function ClueGrid({ game, side, onRound }: Pick<PlayProps, 'game'> & { side: Team; onRound?: (round: number) => void }) {
  return (
    <Ticket className="hist">
      {[1, 2, 3, 4].map(d => (
        <div key={d}>
          <Coin digit={d} team={side} />
          <ul>{cluesFor(game, side, d).map(({ clue, round }) => (
            <li key={clue}>{onRound
              ? <button onClick={() => onRound(round)} aria-label={`${clue}, round ${round}. Show the code`}><span className="word">{clue}</span><small>R{round}</small></button>
              : <><span className="word">{clue}</span><small>R{round}</small></>}</li>
          ))}</ul>
        </div>
      ))}
    </Ticket>
  );
}

export function ClueSheet(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, code } = play;
  const them = rival(team);
  const [side, setSide] = useState<Team>(them);
  const [round, setRound] = useState<number | null>(null);
  const [notes, setNotes] = useNotes(code, game);
  const [saved, setSaved] = useState<boolean | null>(null);
  const shown = game.past.find(r => r.number === round);
  const title = `${OWN[side]} clues`;
  return (
    <Shell {...play} table={side} title={title}>
      <div className="row"><h1>{title}</h1><button className="link" onClick={() => { setSide(rival(side)); setRound(null); }}>See {OWN[rival(side)]}</button></div>
      {side === team && <SentClues {...play} />}
      {side === them && game.theirWords && (
        <section className="part">
          <h2 className="small">Their words, and your guesses</h2>
          <Ticket className="waits"><ul>{game.theirWords.map((word, k) => (
            <li key={word}><Coin digit={k + 1} team={them} /><Fit>{word}</Fit>
              {notes[k]?.trim() ? <span className={sameWord(notes[k], word) ? 'right' : ''}>{sameWord(notes[k], word) && <Mark right />}You wrote {notes[k]}</span> : <span className="soft">No guess</span>}</li>
          ))}</ul></Ticket>
        </section>
      )}
      {side === them && !game.theirWords && (
        <section className="part">
          <h2 className="small">My guesses. Only you can see them</h2>
          <div className="notes">
            {notes.map((note, k) => (
              <label key={k}><Coin digit={k + 1} /><input className="field" value={note} maxLength={40} autoComplete="off" aria-label={`My guess for word ${k + 1}`}
                onChange={e => setSaved(setNotes(notes.map((n, j) => (j === k ? e.target.value : n))))} /></label>
            ))}
          </div>
          <p className="lab notes-status" role="status">{saved === true ? 'Saved' : saved === false ? 'Could not be saved' : 'Notes save as you type'}</p>
        </section>
      )}
      <p>{!game.past.length ? 'Clues appear here after the first reveal, sorted by number.' : side === them ? (game.theirWords ? 'Tap a clue to see the whole round.' : 'Use these clues to guess their words. Tap a clue to see the whole round.') : `${TEAM[them]} can see these clues, but not your words.`}</p>
      {game.past.length > 0 && <ClueGrid game={game} side={side} onRound={setRound} />}
      {shown && (
        <section className="part" aria-live="polite">
          <h2 className="small">Round {shown.number}</h2>
          <div className="trio">
            {shown[side].code.map((d, k) => <Coin key={k} digit={d} />)}
            {shown[side].clues?.map(c => <span className="word" key={c}>{c}</span>)}
          </div>
          <p className="told"><Story round={shown} team={side} view={view} /></p>
        </section>
      )}
    </Shell>
  );
}
