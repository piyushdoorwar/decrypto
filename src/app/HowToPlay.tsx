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
        <p>Match each clue to one of your words and enter the three numbers. If you get your own code wrong, the other team gets 1 point.</p>
      </section>
      <section>
        <h3>Crack the other team's code</h3>
        <Ticket className="slots">
          {['bank', 'boat', 'swim'].map(clue => <div key={clue}><span className="word">{clue}</span><Coin digit={1} team="i" /></div>)}
        </Ticket>
        <p>You can't see their words, but their clues for the same number are linked. After "bank" and "boat", a clue like "swim" is probably 1 again. Get their code right for 1 point. This starts in round 2.</p>
      </section>
      <section>
        <h3>The final: name their words</h3>
        <p>After the last round, each team tries to name the other's four words from all the clues. Each word is 5 points. The team ahead goes first, and all four at once wins the game. Otherwise the other team has a turn, and the most points wins.</p>
      </section>
      <section>
        <h3>Fair clues</h3>
        <p>Clue the meaning of the word, not its spelling, its length or its number. Use up to three words, in any language. You can't repeat a clue or use your secret words.</p>
      </section>
      <p className="teams"><Symbol team="m" /> {TEAM.m} <Symbol team="i" /> {TEAM.i}</p>
    </div>
  );
}
