// The eight places in a room, for someone who has not joined yet (ROOM-14). Never names.
import { useEffect, useRef } from 'react';
import { MAX_PLAYERS, type Peek } from '../rules.ts';
import { PersonMark } from './pieces.tsx';
import { play } from './sound.ts';
import { ownerOf } from './teams.tsx';

const COUNT = ['Nobody', 'One person', 'Two people', 'Three people', 'Four people', 'Five people', 'Six people', 'Seven people', 'Eight people'];

/** Without `seen`, a light runs along the empty seats: there is nothing to tell yet. */
export function Seats({ seen }: { seen?: Peek | null }) {
  const people = seen?.people ?? 0;
  const last = useRef(people);
  useEffect(() => {
    if (seen && last.current < people) play('join');
    last.current = people;
  }, [people]);
  return (
    <div className={`seats ${seen ? '' : 'searching'}`} aria-hidden="true">
      {Array.from({ length: MAX_PLAYERS }, (_, k) => (
        <span key={k} className={k < people ? 'taken' : ''} style={{ animationDelay: `${k * .12}s` }}>{k < people && <PersonMark />}</span>
      ))}
    </div>
  );
}

export function whoIsThere({ host, people, bots, playing, full, seated }: Peek): string {
  const others = seated && people ? ' else' : '';
  const said = [
    ...(host ? [`This is ${ownerOf(host)} room.`] : []),
    people ? `${COUNT[people]}${others} ${people === 1 ? 'is' : 'are'} in the room${bots ? `, with ${bots === 1 ? 'a practice bot' : `${bots} practice bots`}` : ''}.`
      : seated ? 'No other players are connected right now.' : 'No players are connected right now.',
  ];
  if (seated) said.push(playing ? 'Your game is still going, and your seat is waiting.' : 'Your seat is waiting.');
  else if (full) said.push('Every seat is taken, so you may not get in.');
  else if (playing) said.push('A game is on, so you join the next one.');
  return said.join(' ');
}
