// Five players, three against two, three rounds, and all four words named by the first team. Then another game.
import assert from 'node:assert/strict';
import { broughtBack, finalists, firstRevealScore, inViewport, leaveAndReturnToResult, skipResult, Table, wrong } from './table.ts';

const t = await Table.set('full-game', 8801);
try {
  const welcome = await t.player('Visitor');
  await welcome.goto(t.home);
  await welcome.getByLabel("Test player's name").waitFor();
  await t.shot(welcome, '01-welcome');
  await t.seat(['Ravi']);
  await t.shot(t.host, '02-lobby-alone');
  await t.seat(['Asha', 'Kabir', 'Sana']);
  await t.seat(['Meera']);
  await t.host.getByRole('button', { name: 'Start the game' }).waitFor();
  await t.host.getByRole('button', { name: '3 rounds' }).click();
  await t.shot(t.host, '03-lobby');
  await t.host.getByRole('button', { name: 'Copy link' }).click();
  assert.equal(await t.host.evaluate(() => navigator.clipboard.readText()), `${t.home}/r/${t.code}`);

  await t.host.getByRole('button', { name: 'Start the game' }).click();
  await t.host.getByRole('heading', { name: /these are your words/ }).waitFor();
  const request = t.pages[2]!;
  const oldWords = await t.host.locator('.words .word').allInnerTexts();
  await t.host.getByRole('button', { name: 'Clues', exact: true }).tap();
  await t.host.getByLabel('My guess for word 1').fill('Keep this note');
  await t.host.getByRole('button', { name: 'Help', exact: true }).tap();
  await request.getByRole('button', { name: 'Ask your team for new words' }).tap();
  await t.pages[4]!.getByRole('button', { name: 'Agree to new words' }).tap();
  await t.host.locator('.tabs').getByText('Words changed').waitFor();
  await t.host.getByRole('button', { name: 'Clues', exact: true }).tap();
  assert.equal(await t.host.getByLabel('My guess for word 1').inputValue(), 'Keep this note');
  await t.host.getByRole('button', { name: 'Play', exact: true }).tap();
  assert.notDeepEqual(await t.host.locator('.words .word').allInnerTexts(), oldWords);
  await t.shot(t.host, '04-words');
  await t.all(p => p.getByRole('button', { name: 'Ready', exact: true }).click());

  for (let round = 1; round <= 3; round++) {
    const givers = await t.givers();
    const code = Object.fromEntries(givers.map(g => [g.team, g.code])) as Record<'m' | 'i', number[]>;
    const waiting = t.pages.find(p => !givers.some(g => g.page === p))!;
    if (round === 1) {
      const g = givers[0]!.page;
      const word = await g.locator('.clue label').first().innerText();
      await g.locator('#clue-0').fill(`${word}s`);
      await g.locator('#clue-1').click();
      await g.getByText(`That clue contains your word ${word}`).waitFor();
      await g.locator('#clue-1').pressSequentially('water in'); // RND-05: said while still typing
      await g.getByText('Only one word is allowed.').waitFor();
      await t.shot(g, '05-clue-refused');
    }
    if (round === 3) await t.shot(waiting, '06-waiting');
    await t.write(givers[0]!.page);
    await givers[0]!.page.getByRole('heading', { name: 'Your clues are in' }).waitFor();
    // UI-25: who is done and who is not.
    const rows = givers[0]!.page.locator('.waits li');
    assert.deepEqual([await rows.count(), await rows.filter({ hasText: 'Clues sent' }).count(), await rows.filter({ hasText: 'Writing clues' }).count()], [2, 1, 1]);
    if (round === 1) await givers[0]!.page.waitForTimeout(400);
    if (round === 1) await t.shot(givers[0]!.page, '05-waiting');
    if (round === 1 && t.shots) { // the same step on a computer
      await givers[0]!.page.setViewportSize({ width: 1280, height: 900 });
      await t.shot(givers[0]!.page, '05-waiting-computer');
      await givers[0]!.page.setViewportSize({ width: 360, height: 740 });
    }
    if (round === 1) {
      await waiting.getByRole('button', { name: 'Clues', exact: true }).tap();
      await waiting.getByLabel('My guess for word 4').fill('part');
    }
    await t.write(givers[1]!.page);
    if (round === 1) {
      await waiting.locator('.tabs').getByText('Your turn').waitFor();
      await waiting.keyboard.type('ial');
      assert.equal(await waiting.getByLabel('My guess for word 4').inputValue(), 'partial');
      await waiting.getByText('Saved', { exact: true }).waitFor();
      await waiting.getByRole('button', { name: 'Play', exact: true }).tap();
    }
    await t.host.getByText(/Which numbers|Crack|Do not give hints/).first().waitFor();
    if (round === 1) {
      await t.shot(givers[0]!.page, '07-watching');
      const guesser = t.pages.find(p => !givers.some(g => g.page === p))!;
      await t.shot(guesser, '08-decode');
    }
    if (round === 3) {
      const page = givers.find(g => g.team === 'm')!.page; // a clue-giver may help intercept
      await page.getByRole('heading', { name: "Crack Indigo's code" }).waitFor();
      await t.shot(page, '09-intercept');
      await page.getByRole('button', { name: 'Clues', exact: true }).click();
      await page.getByRole('button', { name: /round 1\. Show the code/ }).first().click();
      await page.locator('.told').getByText(/^Clues by .*Decoded by /).waitFor(); // UI-28
      if (t.shots) await page.waitForTimeout(500);
      await t.shot(page, '10-clues');
      await page.getByRole('button', { name: 'Help', exact: true }).click();
      await t.shot(page, '11-help');
      await page.getByRole('button', { name: 'Play', exact: true }).click();
    }
    const guess = () => t.guess((kind, side) => (kind === 'decode' ? code[side] : side === 'i' && round > 1 ? code.i : wrong(code[side])));
    // UI-21: whoever is on another tab when the result arrives is brought back to it, and keeps their notes.
    const aside = round === 1 ? givers.map(g => g.page).find(p => p !== t.host)! : null;
    await aside?.getByRole('button', { name: 'Clues', exact: true }).click();
    await aside?.getByLabel('My guess for word 2').fill('Still here');
    if (round === 2) {
      assert.equal(await firstRevealScore(t.host, guess), 'Points: Marigold 0, Indigo 0', 'the first view starts with the old score');
    } else {
      await guess();
    }
    if (aside) {
      await broughtBack(aside, 'Codes revealed');
      await aside.getByRole('button', { name: 'Clues', exact: true }).click(); // and they may leave again
      assert.equal(await aside.getByLabel('My guess for word 2').inputValue(), 'Still here');
      await aside.getByRole('button', { name: 'Play', exact: true }).click();
    }
    await t.all(p => p.getByText('Codes revealed', { exact: true }).waitFor());
    const next = t.host.getByRole('button', { name: round === 3 ? 'Go to the final' : 'Next round' });
    await skipResult(t.host);
    if (round === 1) {
      assert.ok(await t.host.getByRole('button', { name: 'Next round' }).isDisabled());
      await t.host.getByText(/Waiting for .* to finish reading/).waitFor();
    }
    if (round === 2) {
      await leaveAndReturnToResult(t.host);
      assert.equal(await t.host.getByRole('button', { name: 'Skip animation' }).count(), 0, 'the host keeps the settled reveal before the others are ready');
      assert.equal(await t.host.locator('.score').getAttribute('aria-label'), 'Points: Marigold 1, Indigo 0', 'the settled score does not rewind');
      assert.ok(await next.isDisabled(), 'the host still waits for readers');
      await inViewport(next, 'Next round after changing tabs');
    }
    // UI-23: each guess says whether it was right, and marks the numbers that missed.
    const verdicts = t.host.locator('.verdicts li');
    assert.deepEqual((await verdicts.locator('.word').allInnerTexts()).map(x => x.trim()), round === 1 ? ['Decoded', 'Decoded'] : ['Decoded', 'Not cracked', 'Decoded', 'Cracked']);
    if (round > 1) {
      const missed = wrong(code.m).map((d, k) => (d === code.m[k] ? 'hit' : 'miss'));
      assert.deepEqual(await verdicts.nth(1).locator('.digits > :not(.hush)').evaluateAll(all => all.map(e => e.className)), missed);
      assert.equal(await verdicts.nth(3).locator('.miss').count(), 0);
    }
    // UI-27: what the round meant, and who was behind each guess.
    await t.host.getByRole('heading', { name: round === 1 ? 'Both codes were safe. No points.' : "Marigold cracked Indigo's code." }).waitFor();
    if (round > 1) await verdicts.nth(3).getByText('1 point to Marigold').waitFor();
    for (const line of await verdicts.locator('.lab b').allInnerTexts()) assert.match(line, /^(You|Ravi|Kabir|Asha|Sana|Meera)( and (You|Ravi|Kabir|Asha|Sana|Meera))?$/);
    assert.equal(await verdicts.locator('.lab b').count(), round === 1 ? 2 : 4);
    await t.shot(t.host, `12-reveal-${round}`);
    await t.readResult();
    if (round === 2) {
      const reader = t.pages[1]!;
      await reader.getByText('You are done. Waiting for Ravi to go on.').waitFor();
      await leaveAndReturnToResult(reader);
      assert.equal(await reader.getByRole('button', { name: 'Skip animation' }).count(), 0, 'the reveal does not replay after acknowledging');
      assert.equal(await reader.locator('.primary-action button').count(), 0, 'nothing left to press');
      await reader.getByText('Codes revealed', { exact: true }).waitFor();
    }
    await next.click();
  }
  // END-05, END-06, END-08: the team ahead goes first and writes together, and the other team still gets its turn.
  const { guessers, owners, words } = await finalists(t);
  assert.ok(guessers.includes(t.host), 'Marigold leads, so it goes first');
  const [one, two] = guessers as [typeof t.host, typeof t.host];
  await one.locator('#answer-0').fill(words[0]!);
  await two.locator('#answer-1').fill(words[1]!.toLowerCase());
  await one.locator('#answer-2').fill(`${words[2]}s`);
  await one.locator('#answer-3').fill(words[3]!);
  await two.waitForFunction(w => (document.querySelector('#answer-3') as HTMLInputElement).value === w, words[3]);
  await t.shot(two, '13-name-words');
  await t.shot(owners[0]!, '13-their-turn');
  await two.locator('#answer-3').focus();
  await one.getByRole('button', { name: 'Suggest these' }).click();
  await two.getByRole('button', { name: 'Confirm and send' }).click();
  await t.all(p => p.getByText("All four right, for 20 points. Now it's Indigo's turn.").waitFor());
  await skipResult(t.host);
  await t.readResult();
  await t.shot(t.host, '14-named');
  await t.host.getByRole('button', { name: 'Next turn' }).click();
  const last = await finalists(t);
  assert.ok(last.guessers.includes(owners[0]!));
  await last.guessers[0]!.getByText('This is the last turn. Marigold have 22 points and you have 0.').waitFor();
  await last.guessers[0]!.locator('#answer-0').fill(last.words[0]!);
  await last.guessers[0]!.getByRole('button', { name: 'Suggest these' }).click();
  await last.guessers[1]!.getByRole('button', { name: 'Confirm and send' }).click();
  await t.all(p => p.getByText('1 of 4 right, for 5 points.').waitFor());
  await skipResult(t.host);
  await t.readResult();
  await owners[0]!.getByRole('button', { name: 'Help', exact: true }).click();
  await t.host.getByRole('button', { name: 'See the result' }).click();
  await t.all(p => p.getByRole('heading', { name: 'Marigold wins' }).waitFor());
  await t.host.getByText('22 points to 5.').waitFor();
  assert.equal(await t.host.locator('.rain .coin').count(), 18, 'coins rain for the winners');
  await t.host.waitForTimeout(900);
  await t.shot(t.host, '15-result');
  await t.host.getByRole('button', { name: 'Play again' }).click();
  await t.begin();
  await t.givers();
  console.log('full game: ok');
} finally { await t.clear(); }
