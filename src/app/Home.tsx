import { useEffect, useState, type FormEvent } from 'react';
import type { Person } from '../session.ts';
import { api, ApiError } from './api.ts';
import type { Peek } from '../rules.ts';
import { HowToPlay } from './HowToPlay.tsx';
import { Seats, whoIsThere } from './Seats.tsx';
import { useInstall } from './install.ts';
import { forgetRoom, lastRoom } from './lastRoom.ts';
import { PersonMark, Problem, Sheet, SiteLinks } from './pieces.tsx';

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
  const { seen, gone } = usePeek(code);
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
        <h1>{gone ? "This room isn't there" : !seen ? 'Opening the room' : seen.seated
          ? seen.playing ? 'Return to your game' : 'Return to your room' : "You're invited to play Decrypto"}</h1>
        <div className="part">
          <div><p className="lab">Room code</p><p className="code">{code}</p></div>
          {!gone && <><Seats seen={seen} /><p role="status">{seen ? whoIsThere(seen) : 'Looking into the room'}</p></>}
        </div>
        {!gone && <NameField value={name} onChange={setName} />}
        <Problem>{gone ?? problem}</Problem>
      </main>
      <div className="foot">
        {!gone && <button className="go" disabled={busy || !name.trim()}>{seen?.seated ? 'Take your seat' : 'Join the room'}</button>}
        <button type="button" className={gone ? 'go' : 'link'} onClick={onHome}>Go to the start page</button>
      </div>
    </form>
  );
}

/** How many are in the room, kept up to date until the player joins (ROOM-14). */
function usePeek(code: string): { seen: Peek | null; gone: string | null } {
  const [seen, setSeen] = useState<Peek | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      try {
        if (document.visibilityState === 'visible') {
          const next = await api.findRoom(code);
          if (current) setSeen(next);
        }
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        if (error.status === 404 || error.status === 429) { if (current) setGone(error.message); return; } // asking again would not help
      }
      if (current) timer = setTimeout(() => void look(), 4000);
    };
    void look();
    return () => { current = false; clearTimeout(timer); };
  }, [code]);
  return { seen, gone };
}
