import { Coin, Symbol, Ticket } from './pieces.tsx';
import { useTeams } from './teams.tsx';

const WORDS = ['Mango', 'Railway', 'Moon', 'Wedding'];

/** One picture for each step (spec 1 and 10.6). */
export function HowToPlay() {
  const { TEAM } = useTeams();
  return (
    <div className="help">
      <section>
        <h3>Your team has four secret words</h3>
        <Ticket className="words">{WORDS.map((w, k) => <div key={w}><Coin digit={k + 1} team="m" /><span className="word">{w}</span></div>)}</Ticket>
        <p>Only your team sees them. They stay the same all game.</p>
      </section>
      <section>
        <h3>One player gives three clues</h3>
        <Ticket className="slots">
          {[['band', 4], ['juice', 1], ['night', 3]].map(([clue, d]) => <div key={clue}><span className="word">{clue}</span><Coin digit={d as number} team="m" /></div>)}
        </Ticket>
        <p>The game shows them a secret code, here 4&nbsp;1&nbsp;3. They write a clue for each of those words, in that order. Everyone takes turns.</p>
      </section>
      <section>
        <h3>Decode your team's clues</h3>
        <p>Match each clue to one of your words and enter the three numbers. If you get your own code wrong, that is a misread.</p>
      </section>
      <section>
        <h3>Intercept the other team</h3>
        <Ticket className="slots">
          {['bank', 'boat', 'swim'].map(clue => <div key={clue}><span className="word">{clue}</span><Coin digit={1} team="i" /></div>)}
        </Ticket>
        <p>You can't see their words, but their clues for the same number are linked. After "bank" and "boat", a clue like "swim" is probably 1 again. You can intercept from round 2.</p>
      </section>
      <section>
        <h3>How it ends</h3>
        <p>Two interceptions win. Two misreads lose. After 8 rounds, interceptions minus misreads decides it.</p>
      </section>
      <section>
        <h3>Fair clues</h3>
        <p>Clue the meaning of the word, not its spelling, its length or its number. Use up to three words, in any language. You can't repeat a clue or use your secret words.</p>
      </section>
      <p className="teams"><Symbol team="m" /> {TEAM.m} <Symbol team="i" /> {TEAM.i}</p>
    </div>
  );
}
