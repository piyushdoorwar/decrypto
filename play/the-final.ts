// Level after three rounds. One team names the words, the owners check them, and then the other team has its turn.
import assert from 'node:assert/strict';
import { finalists, Table, wrong } from './table.ts';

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
  await a.getByRole('button', { name: 'Suggest these' }).click();
  await t.shot(b, '01-confirm');
  await b.getByRole('button', { name: 'Confirm and send' }).click();

  // END-07: the first is accepted already, and the owners accept the second.
  await x.getByRole('heading', { name: /^Check .* answers$/ }).waitFor();
  assert.equal(await x.getByRole('button', { name: 'Accept' }).count(), 2);
  await x.getByRole('button', { name: 'Accept' }).first().click();
  await x.waitForTimeout(400);
  await t.shot(x, '02-check');
  await t.shot(a, '03-being-checked');
  await x.getByRole('button', { name: 'Done checking' }).click();
  await t.all(p => p.getByText(/^2 of 4 right, for 10 points\. Now it's .* turn\.$/).waitFor());
  await t.host.getByText(/^2 of 4 right/).click();
  await t.shot(t.host, '04-named');
  await t.readResult();
  await t.host.getByRole('button', { name: 'Next turn' }).click();

  const second = await finalists(t);
  assert.ok(second.guessers.includes(x));
  await second.guessers[0]!.getByText('have 10 points and you have 0').waitFor();
  for (const k of [0, 1, 2]) await second.guessers[0]!.locator(`#answer-${k}`).fill(second.words[k]!);
  await second.guessers[0]!.getByRole('button', { name: 'Suggest these' }).click();
  await second.guessers[1]!.getByRole('button', { name: 'Confirm and send' }).click();
  await t.all(p => p.getByText('3 of 4 right, for 15 points.').waitFor()); // nothing to check, so no check
  await t.host.getByText('3 of 4 right').click();
  await t.readResult();
  await t.host.getByRole('button', { name: 'See the result' }).click();
  await t.all(p => p.getByText('15 points to 10.').waitFor());
  await t.shot(t.host, '05-result');
  console.log('the final: ok');
} finally { await t.clear(); }
