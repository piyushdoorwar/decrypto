// Team names and colours, a themed set of words, reactions, awards and the picture of the result.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { PACKS } from '../src/words.ts';
import { finalists, skipResult, Table, wrong } from './table.ts';

const t = await Table.set('party', 8810);
try {
  await t.seat(['Ravi', 'Kabir', 'Asha', 'Sana']); // Ravi and Asha against Kabir and Sana
  const [ravi, kabir, asha, sana] = t.pages as [typeof t.host, typeof t.host, typeof t.host, typeof t.host];

  // TEAM-01 to TEAM-03
  assert.equal(await asha.getByRole('button', { name: 'Edit name or colour for Indigo' }).count(), 0, "not the other team's");
  await sana.getByRole('button', { name: 'Edit name or colour for Indigo' }).click();
  assert.ok(await sana.getByRole('button', { name: 'Marigold Taken' }).isDisabled());
  await sana.getByRole('button', { name: 'Pink' }).click();
  await sana.getByLabel('Team name').fill('Marigold');
  await sana.getByRole('button', { name: 'Save' }).click();
  await sana.getByText('The other team has that name.').waitFor();
  await sana.getByLabel('Team name').fill('Tigers');
  await t.shot(sana, '1-edit-team');
  await sana.getByRole('button', { name: 'Save' }).click();
  await ravi.getByText('Sana changed Indigo to Tigers.').waitFor();
  await ravi.getByRole('button', { name: 'Edit name or colour for Marigold' }).click();
  await ravi.getByRole('button', { name: 'Plum' }).click();
  await ravi.getByRole('button', { name: 'Save' }).click();
  await t.all(p => p.locator('.stub.m', { hasText: 'Plum' }).waitFor());
  await t.all(p => p.locator('.stub.i', { hasText: 'Tigers' }).waitFor());

  // SET-06
  await ravi.getByRole('button', { name: '3 rounds' }).click();
  await ravi.getByRole('button', { name: 'Bollywood' }).click();
  await kabir.getByText('Bollywood').waitFor();
  await t.shot(ravi, '2-lobby');
  await ravi.getByRole('button', { name: 'Start the game' }).click();
  await kabir.getByRole('heading', { name: 'Tigers, these are your words' }).waitFor();
  for (const word of await kabir.locator('.words .word').allInnerTexts()) assert.ok((PACKS.bollywood.words as readonly string[]).includes(word), word);
  await t.shot(kabir, '3-words');
  await t.all(p => p.getByRole('button', { name: 'Ready', exact: true }).click());

  for (let round = 1; round <= 3; round++) {
    const givers = await t.givers();
    const code = Object.fromEntries(givers.map(g => [g.team, g.code])) as Record<'m' | 'i', number[]>;
    await Promise.all(givers.map(g => t.write(g.page)));
    if (round === 2) {
      const cracker = givers.find(g => g.team === 'm')!.page;
      await cracker.getByRole('heading', { name: "Crack Tigers' code" }).waitFor();
      await cracker.waitForTimeout(500);
      await t.shot(cracker, '4-crack');
    }
    await t.guess((kind, side) => (side === 'm' ? (kind === 'decode' ? code.m : wrong(code.m)) : kind === 'decode' ? wrong(code.i) : code.i));
    await t.all(p => p.getByRole('button', { name: 'Skip animation' }).click());
    if (round === 2) {
      // UI-24: everyone sees who reacted, and it goes away again.
      await asha.getByRole('button', { name: 'Mind blown' }).tap();
      await t.all((p, k) => p.locator('.reaction-log p', { hasText: k === 2 ? 'You' : 'Asha' }).waitFor());
      await kabir.getByRole('button', { name: 'Crying' }).tap();
      await ravi.locator('.reaction-log p', { hasText: 'Kabir' }).waitFor();
      await ravi.waitForTimeout(400);
      if (t.shots) await ravi.screenshot({ path: join(t.shots, '5-reactions.png') });
      await ravi.waitForFunction(() => !document.querySelector('.reaction-log p'));
      const clapping = ravi.getByRole('button', { name: 'Clapping' });
      await clapping.scrollIntoViewIfNeeded();
      assert.ok((await clapping.boundingBox())!.y < 740, 'reactions can be reached without covering results');
    }
    await t.next(round === 3 ? 'Go to the final' : 'Next round');
  }

  const { guessers, words } = await finalists(t);
  await asha.getByRole('button', { name: 'Clues', exact: true }).click();
  await asha.getByLabel('My guess for word 1').fill('Sholay');
  await asha.getByRole('button', { name: 'Play', exact: true }).click();
  for (const [k, w] of words.entries()) await guessers[0]!.locator(`#answer-${k}`).fill(w);
  await guessers[0]!.getByRole('button', { name: 'Suggest these' }).click();
  await guessers[1]!.getByRole('button', { name: 'Confirm and send' }).click();
  await ravi.getByText('All four right, for 20 points.').waitFor();
  await skipResult(ravi);
  await t.readResult();
  await ravi.getByRole('button', { name: 'Next turn' }).click();
  const last = await finalists(t);
  await last.guessers[0]!.locator('#answer-0').fill('no idea');
  await last.guessers[0]!.getByRole('button', { name: 'Suggest these' }).click();
  await last.guessers[1]!.getByRole('button', { name: 'Confirm and send' }).click();
  await last.owners[0]!.getByRole('button', { name: 'Done checking' }).click();
  await ravi.getByText('0 of 4 right, for 0 points.').waitFor();
  await skipResult(ravi);
  await t.readResult();
  await ravi.getByRole('button', { name: 'See the result' }).click();

  // END-10, END-11
  await t.all(p => p.getByRole('heading', { name: 'Plum wins' }).waitFor());
  for (const title of ['Code-cracker', 'Clearest clues', 'Most confusing clue', 'Most often cracked']) await ravi.getByRole('heading', { name: title }).waitFor();
  await ravi.waitForTimeout(3500); // the coins have fallen
  await t.shot(ravi, '6-result');
  const button = ravi.getByRole('button', { name: 'Share the result' });
  await ravi.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); });
  const [download] = await Promise.all([ravi.waitForEvent('download'), button.click()]);
  assert.equal(download.suggestedFilename(), 'decrypto-result.png');
  await ravi.getByText('Picture saved in your downloads').waitFor();
  if (t.shots) await download.saveAs(join(t.shots, '7-picture.png'));
  await ravi.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { value: async (x: ShareData) => { document.title = `${x.files![0]!.type} ${x.text}`; }, configurable: true });
  });
  await button.click();
  assert.match(await ravi.title(), /^image\/png Plum wins at Decrypto\. http/);
  // UI-04: afterwards the Clues tab shows the real words beside this player's guesses. Nothing is cut off on a small phone.
  await asha.setViewportSize({ width: 320, height: 568 });
  await t.shot(asha, '8-result-small');
  const cut = await asha.locator('.log .story > *').evaluateAll(all => all.filter(e => e.getBoundingClientRect().right > innerWidth - 16).map(e => e.textContent));
  assert.deepEqual(cut, [], 'names are not cut off');
  await asha.locator('.log').last().scrollIntoViewIfNeeded();
  await t.shot(asha, '9-result-small-end');
  await asha.getByRole('button', { name: 'Clues', exact: true }).click();
  await asha.getByRole('heading', { name: 'Their words, and your guesses' }).waitFor();
  assert.equal(await asha.getByText('You wrote').count(), 1);
  await t.shot(asha, '10-clues-after');
  await ravi.getByRole('button', { name: 'Play again' }).click();
  await t.all(p => p.locator('.stub.i', { hasText: 'Tigers' }).waitFor());
  console.log('party: ok');
} finally { await t.clear(); }
