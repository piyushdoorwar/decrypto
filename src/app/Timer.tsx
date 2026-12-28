import { useEffect } from 'react';
import type { View } from '../rules.ts';
import { useNow } from './hooks.ts';
import { mustAct } from './moments.ts';
import { buzz, play } from './sound.ts';
import type { Room } from './useRoom.ts';

const SOON = 30;
const NOW = 10;
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Time running out, in three stages (LOOK-19). `line` is the shrinking line; otherwise it is the clock. */
function useLeft(view: View, room: Room) {
  const now = useNow(room.offset);
  if (view.endsAt === null) return null;
  const left = view.endsAt - (view.pausedAt ?? now);
  const seconds = Math.ceil(left / 1000);
  return { left, seconds, stage: seconds <= NOW ? 'now' : seconds <= SOON ? 'soon' : '' };
}

export function Clock({ view, room }: { view: View; room: Room }) {
  const time = useLeft(view, room);
  const seconds = time?.seconds ?? null;
  const urgent = seconds !== null && view.pausedAt === null && mustAct(view);

  useEffect(() => {
    if (!urgent || seconds === null || seconds > NOW || seconds < 0) return;
    if (seconds <= 0) { play('timeUp'); buzz(250); return; }
    play('tick');
    if (seconds === NOW || seconds <= 3) buzz(50);
    if (seconds > 5) return;
    const again = setTimeout(() => play('tick'), 500);
    return () => clearTimeout(again);
  }, [seconds, urgent]);

  if (!time || seconds === null) return null;
  return (
    <>
      {/* A new key each second starts the shake again. */}
      <span key={time.stage === 'now' && seconds > 0 ? seconds : time.stage} className={`time ${time.stage}`}>
        {seconds > 0 ? `${clock(seconds)} left` : "Time's up"}
      </span>
      <span className="hush" role="status">{time.stage === 'now' ? (seconds > 0 ? 'Ten seconds left' : "Time's up") : ''}</span>
    </>
  );
}

export function TimeLine({ view, room }: { view: View; room: Room }) {
  const time = useLeft(view, room);
  if (!time) return null;
  const share = Math.max(0, Math.min(1, time.left / (view.minutes * 60_000)));
  return <div className={`timeline ${time.stage}`} aria-hidden="true"><div style={{ transform: `scaleX(${share})` }} /></div>;
}
