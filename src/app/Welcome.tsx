import { useState, type FormEvent } from 'react';
import type { Person } from '../session.ts';
import { ApiError, testSignIn } from './api.ts';
import { Coin, Ticket } from './pieces.tsx';

const EXAMPLE = [['band', 4], ['juice', 1], ['night', 3]] as const;

export function Welcome({ invited, onSignIn }: { invited: boolean; onSignIn: (you: Person) => void }) {
  return (
    <div className="screen m">
      <main>
        <h1>{invited ? "You're invited to play Decrypto" : 'Decrypto'}</h1>
        <p>Two teams, secret words and a three-number code. Give clues your team will understand and the other team won't.</p>
        <div className="example">
          <Ticket className="slots">
            {EXAMPLE.map(([clue, digit]) => (
              <div key={clue}><span className="word">{clue}</span><Coin digit={digit} team="m" big /></div>
            ))}
          </Ticket>
          <p>If your words are 1&nbsp;Mango, 3&nbsp;Moon and 4&nbsp;Wedding, these clues mean 4&nbsp;1&nbsp;3.</p>
        </div>
      </main>
      <div className="foot">
        {import.meta.env.DEV ? <TestSignIn onSignIn={onSignIn} /> : <p>Google sign-in is being set up.</p>}
      </div>
    </div>
  );
}

/** Lets one person play as several (TECH-08). Left out of the live build. */
function TestSignIn({ onSignIn }: { onSignIn: (you: Person) => void }) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      onSignIn((await testSignIn(name)).you);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setProblem(error.message);
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <label htmlFor="test-name">Test player's name</label>
      <input id="test-name" className="field" value={name} maxLength={20} autoComplete="off" onChange={e => setName(e.target.value)} />
      {problem && <p role="alert">{problem}</p>}
      <button className="go" disabled={busy || !name.trim()}>Sign in as a test player</button>
    </form>
  );
}
