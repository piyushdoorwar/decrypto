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
        <p>The code is three numbers from 1 to 4. In this example, it’s 4&nbsp;1&nbsp;3. The player writes one clue for each number, in that order. Players take turns at this.</p>
        <p>The game suggests three numbers, and the player can change them. A number can be used twice, like 1&nbsp;1&nbsp;2. Numbers you leave out must be in your next code: after 1&nbsp;1&nbsp;2, it must have a 3 and a 4.</p>
      </section>
      <section>
        <h3>Read your own team's clues</h3>
        <p>Match each clue to one of your words and enter the three numbers. If you get your own code wrong, the other team gets 1 point.</p>
        <p>Whoever wrote the clues cannot help with this. If two or more of you can guess, one player suggests the numbers and another confirms. If only one player can guess, that player decides alone.</p>
      </section>
      <section>
        <h3>Crack the other team's code</h3>
        <Ticket className="waits"><ul>
          {['bank', 'boat', 'swim'].map((clue, k) => <li key={clue}><span>Round {k + 1}</span><span className="word">{clue}</span><span>Word 1</span></li>)}
        </ul></Ticket>
        <p>You can't see their words, but you can see their old clues. If "bank" and "boat" were both number 1, then "swim" is probably 1 again. Get their whole code right to win 1 point. This starts in round 2, and everyone in the team can help.</p>
      </section>
      <section>
        <h3>The final: name their words</h3>
        <p>After the last round, each team tries to name the other team’s four words. Each word is worth {WORD_POINTS} points. The team with more points goes first. If points are equal, the game picks a team at random. Both teams always get a turn.</p>
        <p>Small mistakes are fine: capital letters, spaces, an “s” at the end, or one wrong letter in a word of seven letters or more. The other team can also accept an answer that means the same.</p>
        <p>Then the team with the most points wins. If points are equal, the team that named more words wins. If that is equal too, it is a draw.</p>
      </section>
      <section>
        <h3>The clock</h3>
        <p>The host can set 1, 2 or 3 minutes for each step. When time is up you can still finish, but one minute later the host can move on. A team that has not sent its clues, or not read them, then gives the other team 1 point.</p>
      </section>
      <section>
        <h3>Fair clues</h3>
        <p>A clue is about what the word means, not how it is spelled, how long it is or which number it has. Use one word, in any language. Never use one of your secret words or a part of it, like “marine” for Submarine. Nearly the same letters are not allowed either, like “cream” for Dream. Never use the same clue twice.</p>
      </section>
      <p className="teams"><Symbol team="m" /> {TEAM.m} <Symbol team="i" /> {TEAM.i}</p>
    </div>
  );
}
