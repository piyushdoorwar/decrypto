import { useCallback, useEffect, useState } from 'react';
import type { Action, View } from '../rules.ts';
import { play } from './sound.ts';
import { MoveError, type Room } from './useRoom.ts';

/** State kept in this browser, so a reload does not lose what someone typed (NET-02). */
export function useKept<T>(key: string, initial: T): [T, (value: T) => boolean] {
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
    try { localStorage.setItem(key, JSON.stringify(next)); return true; } catch { return false; }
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

/** False for a moment after `key` changes, so a button that has just changed its meaning cannot be tapped by accident (UI-31). */
export function useSettled(key: string, atOnce: boolean): boolean {
  const [known, setKnown] = useState(atOnce ? key : null);
  useEffect(() => {
    if (known === key) return;
    const timer = setTimeout(() => setKnown(key), 1000);
    return () => clearTimeout(timer);
  }, [key, known]);
  return known === key;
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
  const clear = useCallback(() => setProblem(null), []);
  return { move, busy, problem, clear };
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
