import { useCallback, useEffect, useState } from 'react';
import type { Action, View } from '../rules.ts';
import { play } from './sound.ts';
import { MoveError, type Room } from './useRoom.ts';

/** State kept in this browser, so a reload does not lose what someone typed (NET-02). */
export function useKept<T>(key: string, initial: T): [T, (value: T) => void] {
  const read = () => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initial : JSON.parse(saved) as T;
    } catch { return initial; }
  };
  const [state, setState] = useState(() => ({ key, value: read() }));
  const value = state.key === key ? state.value : read();
  const set = useCallback((next: T) => {
    setState({ key, value: next });
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage may be off or full */ }
  }, [key]);
  return [value, set];
}

/** The current time on the server, updated about once a second. */
export function useNow(offset: number): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    const update = () => setNow(Date.now() + offset);
    update();
    const timer = setInterval(update, 500);
    return () => clearInterval(timer);
  }, [offset]);
  return now;
}

/** Sends a move, blocks repeated taps, and keeps the reason if it was refused. */
export function useMove(room: Room) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; field: number | null } | null>(null);
  const move = useCallback(async (action: Action): Promise<boolean> => {
    setBusy(true);
    setProblem(null);
    try {
      await room.send(action);
      return true;
    } catch (error) {
      if (!(error instanceof MoveError)) throw error;
      play('refuse');
      setProblem({ message: error.message, field: error.field });
      return false;
    } finally {
      setBusy(false);
    }
  }, [room.send]);
  return { move, busy, problem };
}

/** Keeps the screen on during a game, where the browser allows it (UI-09). */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(l => { if (over) void l.release(); else lock = l; }, () => {});
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { over = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); };
  }, [on]);
}

export type Game = NonNullable<View['game']>;
export type Live = NonNullable<Game['live']>;
