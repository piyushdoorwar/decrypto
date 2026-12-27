import { useState, type FormEvent } from 'react';
import type { Person } from '../session.ts';
import { api, ApiError } from './api.ts';
import { HowToPlay } from './HowToPlay.tsx';
import { useInstall } from './install.ts';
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

export function Home({ you, onYou, onEnter, onSignOut }: {
  you: Person; onYou: (you: Person) => void; onEnter: (code: string) => void; onSignOut: () => void;
}) {
  const [name, setName] = useState(you.name);
  const [code, setCode] = useState('');
  const [help, setHelp] = useState(false);
  const [steps, setSteps] = useState(false);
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

  return (
    <div className="screen">
      <main>
        <div className="row"><h1>Decrypto</h1><button className="link" onClick={() => setHelp(true)}>How to play</button></div>
        <NameField value={name} onChange={setName} />
        <form className="join" onSubmit={join}>
          <div>
            <label htmlFor="code">Have a room code?</label>
            <input id="code" className="field code-field" value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              placeholder="Six characters" onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          </div>
          <button className="link" disabled={busy || code.length !== 6 || !name.trim()}>Join</button>
        </form>
        <Problem>{problem}</Problem>
      </main>
      <div className="foot">
        <button className="go" disabled={busy || !name.trim()} onClick={() => void create()}>Create a room</button>
        <div className="row">
          <button className="link" onClick={() => void run(async () => { await api.signOut(); onSignOut(); })}>Sign out</button>
          {install.how && <button className="link" onClick={() => (install.how === 'ask' ? install.ask() : setSteps(true))}>Install the app</button>}
        </div>
        <SiteLinks />
      </div>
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
    <form className="screen" onSubmit={join}>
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
