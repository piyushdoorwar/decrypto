import { useCallback, useEffect, useRef, useState } from 'react';
import type { Reaction } from '../reactions.ts';
import type { Action, View } from '../rules.ts';
import { api, ApiError } from './api.ts';
import { play as sound } from './sound.ts';

export type Link =
  | { at: 'joining' }
  | { at: 'live' }
  | { at: 'lost' }
  | { at: 'closed'; code: number; reason: string };

export interface Room {
  view: View | null;
  link: Link;
  /** Server time minus this phone's time. */
  offset: number;
  /** Resolves once the room has accepted the move. Throws ApiError, with the reason, if it has not. */
  send: (action: Action) => Promise<void>;
  /** What players have sent in the last couple of seconds (UI-24). */
  reactions: { key: number; from: string; emoji: Reaction }[];
  react: (emoji: Reaction) => Promise<void>;
  /** Opens the room again, for example after moving to another device and back. */
  reopen: () => void;
}

export class MoveError extends ApiError {
  readonly field: number | null;
  constructor(message: string, field: number | null) { super(message); this.field = field; }
}

const PING = 20_000;
const PONG_WAIT = 6_000;
const REPLY_WAIT = 10_000;
const REACTION_TIME = 2200;
/** Closes after which the phone should not come back by itself: moved, refused, ended, flood, left. */
const FINAL = new Set([1000, 4000, 4003, 4004, 4008]);

export function useRoom(code: string, onSignedOut: () => void): Room {
  const [view, setView] = useState<View | null>(null);
  const [link, setLink] = useState<Link>({ at: 'joining' });
  const [offset, setOffset] = useState(0);
  const [reactions, setReactions] = useState<Room['reactions']>([]);
  const [session, setSession] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const waiting = useRef(new Map<number, { done: () => void; fail: (e: Error) => void }>());
  const counter = useRef(0);
  const signedOut = useRef(onSignedOut);
  signedOut.current = onSignedOut;

  useEffect(() => {
    let stopped = false;
    let tries = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pongBy: ReturnType<typeof setTimeout> | undefined;

    const dropWaiting = () => {
      for (const w of waiting.current.values()) w.fail(new MoveError('The connection dropped. Try that again.', null));
      waiting.current.clear();
    };

    const finish = (closed: number, reason: string) => {
      stopped = true;
      setLink({ at: 'closed', code: closed, reason });
    };

    const lost = () => {
      clearTimeout(pongBy);
      dropWaiting();
      socket.current = null;
      if (stopped) return;
      setLink(l => (l.at === 'joining' ? l : { at: 'lost' }));
      tries++;
      if (tries % 3 === 0) {
        void api.me().then(({ you }) => { if (!you && !stopped) { stopped = true; signedOut.current(); } }, () => {});
      }
      clearTimeout(retry);
      retry = setTimeout(connect, Math.min(500 * 2 ** (tries - 1), 5000));
    };

    const connect = () => {
      clearTimeout(retry);
      if (stopped) return;
      const ws = new WebSocket(`${location.origin.replace('http', 'ws')}/api/rooms/${encodeURIComponent(code)}/live`);
      socket.current = ws;
      ws.onmessage = event => {
        if (socket.current !== ws) return;
        if (event.data === 'pong') { clearTimeout(pongBy); return; }
        const message = JSON.parse(event.data as string);
        switch (message.type) {
          case 'view':
            tries = 0;
            setView(message.view);
            setOffset(message.view.now - Date.now());
            setLink(l => (l.at === 'live' ? l : { at: 'live' }));
            break;
          case 'reaction': {
            const key = ++counter.current;
            setReactions(now => [...now.slice(-11), { key, from: message.from, emoji: message.emoji }]);
            setTimeout(() => setReactions(now => now.filter(x => x.key !== key)), REACTION_TIME);
            sound('react');
            break;
          }
          case 'done':
            waiting.current.get(message.n)?.done();
            waiting.current.delete(message.n);
            break;
          case 'refused':
            waiting.current.get(message.n)?.fail(new MoveError(message.message, message.field));
            waiting.current.delete(message.n);
            break;
          case 'closed':
            if (FINAL.has(message.code)) finish(message.code, message.reason);
            break;
        }
      };
      ws.onclose = () => { if (socket.current === ws) lost(); };
    };

    const ping = () => {
      const ws = socket.current;
      if (ws?.readyState !== WebSocket.OPEN) return;
      ws.send('ping');
      clearTimeout(pongBy);
      pongBy = setTimeout(() => { if (socket.current === ws) { ws.close(); lost(); } }, PONG_WAIT);
    };

    /** A phone that was locked may hold a dead connection, so check as soon as it is back. */
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      if (socket.current?.readyState === WebSocket.OPEN) ping();
      else if (!stopped && socket.current?.readyState !== WebSocket.CONNECTING) connect();
    };

    setLink({ at: 'joining' });
    connect();
    const pings = setInterval(ping, PING);
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
    return () => {
      stopped = true;
      clearInterval(pings);
      clearTimeout(retry);
      clearTimeout(pongBy);
      document.removeEventListener('visibilitychange', wake);
      removeEventListener('online', wake);
      const ws = socket.current;
      socket.current = null;
      ws?.close();
      dropWaiting();
    };
  }, [code, session]);

  const send = useCallback((action: Action | { type: 'react'; emoji: Reaction }) => new Promise<void>((resolve, reject) => {
    const ws = socket.current;
    if (ws?.readyState !== WebSocket.OPEN) return reject(new MoveError('You are offline for a moment. Try again when you are back.', null));
    const n = ++counter.current;
    const timer = setTimeout(() => {
      waiting.current.delete(n);
      reject(new MoveError('No answer from the room. Try that again.', null));
    }, REPLY_WAIT);
    waiting.current.set(n, {
      done: () => { clearTimeout(timer); resolve(); },
      fail: error => { clearTimeout(timer); reject(error); },
    });
    ws.send(JSON.stringify({ n, action }));
  }), []);

  const react = useCallback((emoji: Reaction) => send({ type: 'react', emoji }).catch(() => {}), [send]); // too late is no problem
  return { view, link, offset, send, reactions, react, reopen: useCallback(() => setSession(n => n + 1), []) };
}
