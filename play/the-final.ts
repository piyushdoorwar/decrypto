// Level after three rounds. One team names the words, the owners check them, and then the other team has its turn.
import assert from 'node:assert/strict';
import { finalists, firstRevealScore, inViewport, leaveAndReturnToResult, skipResult, Table, wrong } from './table.ts';

const t = await Table.set('the-final', 8802);
try {
  await t.seat(['Ravi', 'Kabir', 'Asha', 'Sana']);
  await t.host.getByRole('button', { name: '3 rounds' }).click();
  await t.begin();
  for (let round = 1; round <= 3; round++) {
    const givers = await t.givers();
    const code = Object.fromEntries(givers.map(g => [g.team, g.code])) as Record<'m' | 'i', number[]>;
    await Promise.all(givers.map(g => t.write(g.page)));
    await t.host.getByText(/Which numbers|Crack|straight face/).first().waitFor();
    if (round === 3) for (const p of t.pages) { // private notes, for later
      await p.getByRole('button', { name: 'Clues', exact: true }).click();
      await p.getByLabel('My guess for word 3').fill('My hunch');
      await p.getByRole('button', { name: 'Play', exact: true }).click();
    }
    await t.guess((kind, side) => (kind === 'decode' ? code[side] : wrong(code[side])));
    await t.next(round === 3 ? 'Go to the final' : 'Next round');
  }

  const first = await finalists(t);
  const [a, b] = first.guessers as [typeof t.host, typeof t.host];
  const [x] = first.owners as [typeof t.host];
  await x.getByText('If they name all four, they win.').waitFor();
  await a.locator('#answer-0').fill(first.words[0]!);
  await a.locator('#answer-1').pressSequentially('close enough ', { delay: 30 });
  assert.equal(await a.locator('#answer-1').inputValue(), 'close enough ', 'sharing does not disturb typing');
  await b.waitForFunction(() => (document.querySelector('#answer-1') as HTMLInputElement).value === 'close enough');
  await b.reload();
  assert.equal(await b.locator('#answer-0').inputValue(), first.words[0], 'a reload loses nothing');
  await b.getByRole('button', { name: 'Fill in my notes' }).click();
  await a.waitForFunction(() => (document.querySelector('#answer-2') as HTMLInputElement).value === 'My hunch');
  assert.ok(!(await x.locator('body').innerText()).includes('My hunch'), 'the other team sees nothing');
  const suggest = a.getByRole('button', { name: 'Suggest these' });
  await inViewport(suggest, 'Suggest the final words');
  await suggest.click();
  await t.shot(b, '01-confirm');
  await b.getByRole('button', { name: 'Confirm and send' }).click();

  // END-07: the first is accepted already, and the owners accept the second.
  await x.getByRole('heading', { name: /^Check .* answers$/ }).waitFor();
  assert.equal(await x.getByRole('button', { name: 'Accept' }).count(), 2);
  await x.getByRole('button', { name: 'Accept' }).first().click();
  await x.waitForTimeout(400);
  await t.shot(x, '02-check');
  await t.shot(a, '03-being-checked');
  const aside = first.guessers.find(p => p !== t.host)!;
  await aside.getByRole('button', { name: 'Clues', exact: true }).click();
  const firstScore = await firstRevealScore(t.host, () => x.getByRole('button', { name: 'Done checking' }).click());
  assert.equal(firstScore, 'Points: Marigold 0, Indigo 0', 'the first turn starts with the old score');
  await aside.locator('.tabs').getByText('Result to read').waitFor();
  assert.equal(await aside.locator('.score').getAttribute('aria-label'), 'Points: Marigold 0, Indigo 0', 'the Clues tab does not give the points away');
  await aside.getByRole('button', { name: 'Play', exact: true }).click();
  await aside.getByRole('button', { name: 'Skip animation' }).waitFor();
  await t.all(p => p.getByText(/^2 of 4 right, for 10 points\. Now it's .* turn\.$/).waitFor());
  await leaveAndReturnToResult(t.host);
  assert.equal(await t.host.getByRole('button', { name: 'Skip animation' }).count(), 0, 'returning from Clues settles the first reveal');
  const nextTurn = t.host.getByRole('button', { name: 'Next turn' });
  assert.ok(await nextTurn.isDisabled(), 'returning from Clues settles the first turn without advancing');
  await inViewport(nextTurn, 'Next turn');
  await t.shot(t.host, '04-named');
  await t.readResult();
  await nextTurn.click();

  const second = await finalists(t);
  assert.ok(second.guessers.includes(x));
  await second.guessers[0]!.getByText('have 10 points and you have 0').waitFor();
  for (const k of [0, 1, 2]) await second.guessers[0]!.locator(`#answer-${k}`).fill(second.words[k]!);
  await second.guessers[0]!.getByRole('button', { name: 'Suggest these' }).click();
  const secondScore = await firstRevealScore(t.host, () => second.guessers[1]!.getByRole('button', { name: 'Confirm and send' }).click());
  assert.equal(secondScore, second.guessers.includes(t.host) ? 'Points: Marigold 0, Indigo 10' : 'Points: Marigold 10, Indigo 0',
    'the second turn starts with the first turn’s score');
  await t.all(p => p.getByText('3 of 4 right, for 15 points.').waitFor()); // nothing to check, so no check
  await skipResult(t.host);
  await t.readResult();
  const result = t.host.getByRole('button', { name: 'See the result' });
  // Readers can submit before the host receives the new readiness state.
  await result.and(t.host.locator(':enabled')).waitFor();
  await leaveAndReturnToResult(t.host);
  assert.equal(await t.host.getByRole('button', { name: 'Skip animation' }).count(), 0, 'returning from Clues keeps the second reveal settled');
  assert.ok(await result.isEnabled(), 'the settled second turn retains the host’s action');
  await result.click();
  await t.all(p => p.getByText('15 points to 10.').waitFor());
  assert.deepEqual(await t.host.locator('.final-tally thead th').allInnerTexts(), ['Team', 'Round points', 'Word points', 'Total']);
  await t.shot(t.host, '05-result');
  console.log('the final: ok');
} finally { await t.clear(); }
