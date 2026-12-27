import { useEffect, useState, type FormEvent } from 'react';
import type { Person } from '../session.ts';
import { api, ApiError } from './api.ts';
import { HowToPlay } from './HowToPlay.tsx';
import { useInstall } from './install.ts';
import { forgetRoom, lastRoom } from './lastRoom.ts';
import { Problem, Sheet, SiteLinks } from './pieces.tsx';

/** Runs a request, showing its reason if it fails. */
function useRequest() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run };
}

function NameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  return (
    <div>
      <label htmlFor="name">Your name in the game</label>
      <input id="name" className="field" value={value} maxLength={20} autoComplete="nickname" onChange={e => onChange(e.target.value)} />
    </div>
  );
}

async function saveName(you: Person, name: string, onYou: (you: Person) => void) {
  const next = name.trim();
  if (next && next !== you.name) onYou((await api.rename(next)).you);
}

/** The room this player was last in, once the server says it is still there (NET-07). */
function useWayBack(id: string): string | null {
  const [back, setBack] = useState<string | null>(null);
  useEffect(() => {
    const code = lastRoom(id)?.code;
    if (!code) return;
    let current = true;
    api.findRoom(code).then(
      () => { if (current) setBack(code); },
      (error: unknown) => { if (error instanceof ApiError && error.status === 404) forgetRoom(); },
    );
    return () => { current = false; };
  }, [id]);
  return back;
}

/** Not a photo (AUTH-05), and not round like a coin (LOOK-03). */
function PersonMark() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="7.5" r="4.5" /><path d="M3 21c0-5 4-7 9-7s9 2 9 7z" />
    </svg>
  );
}

export function Home({ you, onYou, onEnter, onSignOut }: {
  you: Person; onYou: (you: Person) => void; onEnter: (code: string) => void; onSignOut: () => void;
}) {
  const [name, setName] = useState(you.name);
  const [code, setCode] = useState('');
  const [help, setHelp] = useState(false);
  const [steps, setSteps] = useState(false);
  const [account, setAccount] = useState(false);
  const back = useWayBack(you.id);
  const install = useInstall();
  const { busy, problem, run } = useRequest();

  const create = () => run(async () => {
    await saveName(you, name, onYou);
    onEnter((await api.createRoom()).code);
  });
  const join = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const found = await api.findRoom(code);
      await saveName(you, name, onYou);
      onEnter(found.code);
    });
  };

  const signOut = () => run(async () => { await api.signOut(); onSignOut(); });

  return (
    <div className="screen front">
      <main>
        <div className="row head">
          <h1 className="brand"><img src="/favicon.svg" alt="" width="40" height="40" />Decrypto</h1>
          <button className="account" onClick={() => setAccount(true)}><PersonMark /><span className="hush">Your account: </span><span>{you.name}</span></button>
        </div>
        <NameField value={name} onChange={setName} />
        <form className="join" onSubmit={join}>
          <div>
            <label htmlFor="code">Have a room code?</label>
            <input id="code" className="field code-field" value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              placeholder="Six characters" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          </div>
          <button className="second" disabled={busy || code.length !== 6 || !name.trim()}>Join</button>
        </form>
        <Problem>{problem}</Problem>
      </main>
      <div className="foot">
        {back && <button className="go" disabled={busy} onClick={() => onEnter(back)}>Go back to room {back}</button>}
        <button className={back ? 'second' : 'go'} disabled={busy || !name.trim()} onClick={() => void create()}>Create a room</button>
        <div className="row">
          <button className="link" onClick={() => setHelp(true)}>How to play</button>
          {install.how && <button className="link" onClick={() => (install.how === 'ask' ? install.ask() : setSteps(true))}>Install the app</button>}
        </div>
        <SiteLinks />
      </div>
      {account && <Sheet title="Your account" onClose={() => setAccount(false)}>
        <p>You're signed in with Google as <strong>{you.name}</strong>. This lasts 7 days on this browser.</p>
        <Problem>{problem}</Problem>
        <button className="go" disabled={busy} onClick={() => void signOut()}>Sign out</button>
        <button className="link" onClick={() => setAccount(false)}>Close</button>
      </Sheet>}
      {help && <Sheet title="How to play" onClose={() => setHelp(false)}><HowToPlay /><button className="go" onClick={() => setHelp(false)}>Got it</button></Sheet>}
      {steps && <Sheet title="Install the app" onClose={() => setSteps(false)}>
        <ol className="steps">
          <li>Open this page in Safari.</li>
          <li>Tap the Share button, the square with an arrow pointing up. If you can't see it, look in the menu first.</li>
          <li>Tap "Add to Home Screen", then "Add".</li>
        </ol>
        <p>Open Decrypto from its new icon. You may need to sign in again.</p>
        <button className="go" onClick={() => setSteps(false)}>Got it</button>
      </Sheet>}
    </div>
  );
}

/** Someone opened an invite link (AUTH-03, AUTH-05). */
export function Join({ code, you, onYou, onJoin, onHome }: {
  code: string; you: Person; onYou: (you: Person) => void; onJoin: () => void; onHome: () => void;
}) {
  const [name, setName] = useState(you.name);
  const { busy, problem, run } = useRequest();
  const join = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.findRoom(code);
      await saveName(you, name, onYou);
      onJoin();
    });
  };
  return (
    <form className="screen front" onSubmit={join}>
      <main>
        <h1>You're invited to play Decrypto</h1>
        <div><p className="lab">Room code</p><p className="code">{code}</p></div>
        <NameField value={name} onChange={setName} />
        <Problem>{problem}</Problem>
      </main>
      <div className="foot">
        <button className="go" disabled={busy || !name.trim()}>Join the room</button>
        <button type="button" className="link" onClick={onHome}>Go to the start page</button>
      </div>
    </form>
  );
}
