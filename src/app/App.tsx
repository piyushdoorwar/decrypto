import { useEffect, useState } from 'react';
import type { Person } from '../session.ts';
import { api, ApiError } from './api.ts';
import { Welcome } from './Welcome.tsx';

type Status = { at: 'loading' } | { at: 'problem'; message: string } | { at: 'ready'; you: Person | null };

export function App() {
  const [status, setStatus] = useState<Status>({ at: 'loading' });
  const [attempt, setAttempt] = useState(0);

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
  if (!status.you) return <Welcome onSignIn={you => setStatus({ at: 'ready', you })} />;

  // Home, the lobby and the game screens are built next.
  return (
    <div className="screen">
      <main><h1>Hello, {status.you.name}</h1><p>You are signed in. Creating and joining rooms comes next.</p></main>
      <div className="foot">
        <button className="link" onClick={() => void api.signOut().then(() => setStatus({ at: 'ready', you: null }))}>Sign out</button>
      </div>
    </div>
  );
}
