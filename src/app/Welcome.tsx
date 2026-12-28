import { useState, type FormEvent } from 'react';
import type { Person } from '../session.ts';
import { ApiError, testSignIn } from './api.ts';
import { Seats } from './Seats.tsx';
import { Coin, Problem, SiteLinks, Ticket } from './pieces.tsx';

const EXAMPLE = [['band', 4], ['juice', 1], ['night', 3]] as const;

const PROBLEMS: Record<string, string> = {
  cancelled: 'You closed the Google page before signing in. Try again when you are ready.',
  expired: 'That sign-in took too long, or came back to a different browser. Try again.',
  failed: "Google sign-in didn't work this time. Try again in a moment.",
};

/** Browsers built into other apps, where Google refuses to sign people in (AUTH-04). */
export const insideAnApp = (agent: string) =>
  /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|Snapchat|LinkedInApp|MicroMessenger|WhatsApp|TikTok|musical_ly|; wv\)/i.test(agent)
  || (/iPhone|iPad|iPod/.test(agent) && /AppleWebKit/.test(agent) && !/Safari\//.test(agent));

export function Welcome({ code, problem, onSignIn }: { code: string | null; problem: string | null; onSignIn: (you: Person) => void }) {
  const stuck = insideAnApp(navigator.userAgent);
  const [help, setHelp] = useState(false);
  return (
    <div className="screen m front">
      <main>
        <h1>{code ? "You're invited to play Decrypto" : 'Decrypto'}</h1>
        <p>Two teams, secret words and a three-number code. Give clues your team will understand and the other team won't.</p>
        {code && <div className="part"><Seats /><p><strong>Sign in to see how many players are in the room.</strong></p></div>}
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
        <Problem>{problem && (PROBLEMS[problem] ?? PROBLEMS.failed)}</Problem>
        {stuck ? <OpenElsewhere code={code} /> : (
          <>
            <a className="google" href={`/auth/start${code ? `?room=${encodeURIComponent(code)}` : ''}`}><GoogleMark />Sign in with Google</a>
            {help ? <OpenElsewhere code={code} /> : <button className="link" onClick={() => setHelp(true)}>Google won't let me sign in</button>}
          </>
        )}
        <SiteLinks />
        {import.meta.env.DEV && <TestSignIn onSignIn={onSignIn} />}
      </div>
    </div>
  );
}

function OpenElsewhere({ code }: { code: string | null }) {
  const link = `${location.origin}${code ? `/r/${code}` : '/'}`;
  const [copied, setCopied] = useState(false);
  return (
    <div className="stack">
      <p>Google sign-in doesn't work inside some apps. Open this page in Chrome or Safari: use the menu in the corner, or copy the link and paste it there.</p>
      <button className="go" onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true), () => {})}>{copied ? 'Link copied' : 'Copy the link'}</button>
      <p className="lab address">{link}</p>
    </div>
  );
}

/** Google's own mark, in Google's colours, as its rules require. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
      <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
      <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z" />
      <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
    </svg>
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
