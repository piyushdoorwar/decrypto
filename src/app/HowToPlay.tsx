import { WORD_POINTS } from '../rules.ts';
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
        <p>The code uses three different numbers from 1 to 4. In this example, it’s 4&nbsp;1&nbsp;3. The clue-giver writes one clue for each number, in order. Everyone takes turns.</p>
      </section>
      <section>
        <h3>Decode your team's clues</h3>
        <p>Match each clue to one of your words and enter the three numbers. If you get your own code wrong, the other team gets 1 point.</p>
        <p>The clue-giver sits out the decode and can join the crack. With two or more eligible guessers connected, one suggests a code and another confirms. A lone eligible guesser locks it directly.</p>
      </section>
      <section>
        <h3>Crack the other team's code</h3>
        <Ticket className="waits"><ul>
          {['bank', 'boat', 'swim'].map((clue, k) => <li key={clue}><span>Round {k + 1}</span><span className="word">{clue}</span><span>Word 1</span></li>)}
        </ul></Ticket>
        <p>You can't see their words, but their clues for the same number are linked. After "bank" and "boat", a clue like "swim" is probably 1 again. Get their code right for 1 point. This starts in round 2.</p>
      </section>
      <section>
        <h3>The final: name their words</h3>
        <p>After the last round, each team tries to name the other team’s four words. Each word is worth {WORD_POINTS} points. The team ahead goes first. At level scores, the game picks a team at random.</p>
        <p>The game ignores case, accents, spacing, punctuation and a plural “s”. A word of seven or more letters can have one extra, missing or different letter. The team who owns the words can accept other answers.</p>
        <p>Getting all four on the first turn wins outright. Otherwise the other team guesses. Most points wins. If scores are level, more correct words wins. If both are level, it’s a draw.</p>
      </section>
      <section>
        <h3>Fair clues</h3>
        <p>Clue the meaning of the word, not its spelling, its length or its number. Use one word of up to 40 characters in any language. It needs a letter. Your team can use a clue only once, including its simple plural. Keep your secret words out of the clues.</p>
      </section>
      <p className="teams"><Symbol team="m" /> {TEAM.m} <Symbol team="i" /> {TEAM.i}</p>
    </div>
  );
}
