import { useCallback, useEffect, useRef, useState } from 'react';
import type { Person } from '../session.ts';
import { api, ApiError } from './api.ts';
import { Home, Join } from './Home.tsx';
import { Intro, introDue } from './Intro.tsx';
import { forgetRoom, lastRoom, stepOut } from './lastRoom.ts';
import { RoomScreen } from './RoomScreen.tsx';
import { Welcome } from './Welcome.tsx';

type Status = { at: 'loading' } | { at: 'problem'; message: string } | { at: 'ready'; you: Person | null };

const roomIn = (path: string) => /^\/r\/([^/]+)\/?$/.exec(path)?.[1]?.toUpperCase() ?? null;

/** Rooms this browser has already joined, so a reload goes straight back in (NET-01). */
const joined = {
  has: (code: string) => { try { return sessionStorage.getItem(`joined:${code}`) === 'yes'; } catch { return false; } },
  set: (code: string, on: boolean) => {
    try { if (on) sessionStorage.setItem(`joined:${code}`, 'yes'); else sessionStorage.removeItem(`joined:${code}`); } catch { /* storage may be off */ }
  },
};

/** Why Google sign-in did not finish. Read once, then removed from the address. */
function takeProblem(): string | null {
  const problem = new URLSearchParams(location.search).get('sign-in');
  if (problem) history.replaceState(null, '', location.pathname);
  return problem;
}
const arrivedWith = takeProblem();

export function App() {
  const [status, setStatus] = useState<Status>({ at: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState(() => roomIn(location.pathname));
  const [inside, setInside] = useState(() => code !== null && joined.has(code));
  const backGuard = useRef<(() => void) | null>(null);
  const guardBack = useCallback((guard: (() => void) | null) => { backGuard.current = guard; }, []);

  useEffect(() => {
    let current = true;
    api.me().then(
      ({ you }) => { if (current) setStatus({ at: 'ready', you }); },
      (error: unknown) => {
        if (current) setStatus({ at: 'problem', message: error instanceof ApiError ? error.message : 'That did not work.' });
      },
    );
    return () => { current = false; };
  }, [attempt]);

  useEffect(() => {
    const back = () => {
      if (backGuard.current) { backGuard.current(); return; }
      const next = roomIn(location.pathname);
      setCode(next);
      setInside(next !== null && joined.has(next));
    };
    addEventListener('popstate', back);
    return () => removeEventListener('popstate', back);
  }, []);

  const goHome = useCallback(() => {
    if (history.state?.gameBack) history.replaceState(null, '', '/');
    else history.pushState(null, '', '/');
    setCode(null);
    setInside(false);
  }, []);
  const enter = useCallback((next: string) => {
    joined.set(next, true);
    if (roomIn(location.pathname) !== next) history.pushState(null, '', `/r/${next}`);
    setCode(next);
    setInside(true);
  }, []);
  const signedOut = useCallback(() => setStatus({ at: 'ready', you: null }), []);

  if (status.at === 'loading') return <div className="screen" aria-busy="true" />;
  if (status.at === 'problem') {
    return (
      <div className="screen">
        <main><h1>Can't reach the game</h1><p role="alert">{status.message}</p></main>
        <div className="foot">
          <button className="go" onClick={() => { setStatus({ at: 'loading' }); setAttempt(n => n + 1); }}>Try again</button>
        </div>
      </div>
    );
  }
  const { you } = status;
  const setYou = (next: Person) => setStatus({ at: 'ready', you: next });

  // AUTH-03: the address keeps the room while someone signs in.
  if (!you) return <Arrival code={code} onSignIn={setYou} />;
  const last = lastRoom(you.id);
  if (code && (inside || (last?.code === code && !last.left))) { // NET-07
    return <RoomScreen key={code} code={code} onSignedOut={signedOut} guardBack={guardBack} onLeave={() => { joined.set(code, false); stepOut(you.id); goHome(); }} />;
  }
  if (code) return <Join key={code} code={code} you={you} onYou={setYou} onJoin={() => enter(code)} onHome={goHome} />;
  return <Home you={you} onYou={setYou} onEnter={enter} onSignOut={() => { forgetRoom(); signedOut(); }} />;
}

/** The welcome screen, after the opening if it is due (LOOK-22). */
function Arrival({ code, onSignIn }: { code: string | null; onSignIn: (you: Person) => void }) {
  const [intro, setIntro] = useState(() => arrivedWith === null && introDue());
  return (
    <>
      {intro && <Intro onDone={() => setIntro(false)} />}
      <div inert={intro}><Welcome code={code} problem={arrivedWith} onSignIn={onSignIn} /></div>
    </>
  );
}
