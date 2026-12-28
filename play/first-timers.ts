// What tripped up eight first-time players in the test games of 28 December 2026 (UI-30 to UI-35, END-06, TIME-02).
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { finalists, inViewport, skipResult, Table } from './table.ts';

const t = await Table.set('first-timers', 8811);
/** Marigold's guesser and Indigo's are on the smallest phone; the last player is at a computer. */
const SMALL = { width: 320, height: 568 };
const DESK = { width: 1280, height: 800 };

/** Brings a deadline forward on this phone, instead of waiting for it. */
async function hurry(page: Page, late: { now: number }) {
  await page.routeWebSocket(/\/live$/, phone => {
    const room = phone.connectToServer();
    room.onMessage(raw => {
      const message = raw === 'pong' ? null : JSON.parse(String(raw));
      if (message?.type !== 'view' || !message.view.endsAt || !late.now) return phone.send(raw);
      message.view.endsAt -= late.now;
      message.view.skipAt -= late.now;
      phone.send(JSON.stringify(message));
    });
  });
}

try {
  t.atComputer = 'Sana';
  await t.seat(['Ravi', 'Kabir', 'Asha', 'Sana']); // Ravi and Asha against Kabir and Sana
  const [ravi, kabir, asha, sana] = t.pages as [Page, Page, Page, Page];
  await asha.setViewportSize(SMALL);
  await kabir.setViewportSize(SMALL);
  await sana.setViewportSize(DESK);
  await ravi.getByRole('button', { name: '3 rounds' }).click();

  // UI-34: the rules open at the top, and stay open when the game starts.
  await asha.getByRole('button', { name: 'How to play' }).click();
  await asha.getByRole('heading', { name: 'How to play' }).waitFor();
  assert.equal(await asha.locator('dialog').evaluate(e => e.scrollTop), 0, 'the rules open at the top');
  const late = { now: 0 };
  await hurry(ravi, late);
  await ravi.reload();
  await ravi.getByRole('button', { name: 'Start the game' }).click();
  await asha.getByText('The game has started.').waitFor();
  await t.shot(asha, '1-rules-stay');
  await asha.getByRole('button', { name: 'Go to the game' }).click();
  await asha.getByText('More below').waitFor(); // UI-32
  await t.shot(asha, '2-words-small');
  await ravi.getByRole('button', { name: 'Ready', exact: true }).click();
  await ravi.getByText('Waiting for Kabir, Asha and Sana to tap Ready.').waitFor(); // UI-30
  for (const p of [kabir, asha, sana]) await p.getByRole('button', { name: 'Ready', exact: true }).click();

  // UI-33: Enter sends the clues from a computer.
  const words = async (p: Page) => { for (const k of [0, 1, 2]) await p.locator(`#clue-${k}`).fill(['quibbling', 'dithering', 'vexations'][k]! + 'xyz'[t.n]); t.n++; };
  for (let round = 1; round <= 3; round++) {
    const givers = await t.givers();
    const code = Object.fromEntries(givers.map(g => [g.team, g.code])) as Record<'m' | 'i', number[]>;
    if (round === 1) {
      // TIME-02: everybody learns what "Time's up" means.
      const other = givers.find(g => g.page !== ravi)!.page;
      const slow = givers.find(g => g.team === 'm')!.page;
      await t.write(givers.find(g => g.team === 'i')!.page);
      late.now = 125_000;
      await ravi.reload();
      await ravi.getByText(slow === ravi ? 'You can still finish.' : /Still waiting for Asha\. You can move on in 0:\d\d\./).waitFor();
      await t.shot(ravi, '3-time-up');
      late.now = 0;
      await ravi.reload();
      await other.waitForTimeout(100);
      await t.write(slow);
    } else for (const g of givers) {
      t.n = round - 2;
      if (g.page === sana) {
        await words(sana);
        await sana.locator('#clue-2').press('Enter');
        await sana.getByRole('heading', { name: 'Give a clue for each word' }).waitFor({ state: 'hidden' });
      } else { await words(g.page); await g.page.getByRole('button', { name: 'Send clues' }).click(); }
    }

    if (round === 2) {
      // UI-32: on the smallest phone, the clues, their spaces and all four numbers can be used together.
      const small = givers.some(g => g.page === asha) ? asha : kabir;
      await small.getByRole('heading', { name: /^Crack/ }).waitFor();
      await small.locator('.pick button').nth(3).scrollIntoViewIfNeeded();
      await t.shot(small, '4-crack-small');
      for (const k of [0, 1, 2]) await inViewport(small.locator('.slots .word').nth(k), `clue ${k + 1} while choosing the last number`);
      // UI-35: words get smaller instead of breaking.
      for (const word of await small.locator('.slots .fit').all()) {
        const lines = await word.evaluate(e => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
        assert.ok(lines < 1.5, 'a clue stays on one line');
      }

      // UI-31, RND-12: Marigold cracks together. A suggestion cannot be confirmed by the tap meant for something else.
      const helper = givers.find(g => g.team === 'm')!.page;
      const decoder = helper === ravi ? asha : ravi;
      await t.decode(decoder, code.m);
      await decoder.getByRole('heading', { name: /^Crack/ }).waitFor();
      for (const d of code.i) await helper.locator('.pick button').nth(d - 1).click();
      const confirm = decoder.getByRole('button', { name: 'Confirm' });
      await helper.getByRole('button', { name: 'Suggest this' }).click();
      await confirm.waitFor();
      assert.ok(await confirm.isDisabled(), 'Confirm cannot be pressed the moment it appears');
      await decoder.getByText(/^(Ravi|Asha) suggests \d.\d.\d\. Waiting for you\.$/).waitFor();
      await inViewport(confirm, 'Confirm');
      await t.shot(decoder, '5-confirm');
      await decoder.getByRole('button', { name: 'Change it' }).click();
      await helper.getByText(/^(Ravi|Asha) is changing your suggestion, \d.\d.\d\.$/).waitFor();
      await t.shot(helper, '6-changed');
      // A dropped teammate is named.
    }
    await t.guess((kind, side) => (kind === 'decode' ? code[side] : code[side]));
    await t.all(p => p.getByText('Codes revealed', { exact: true }).waitFor());
    if (round === 3) for (const p of t.pages) {
      await skipResult(p);
      await p.mouse.move(100, 300);
      for (let k = 0; k < 8; k++) await p.mouse.wheel(0, 600);
      await t.shot(p, `7-result-${t.pages.indexOf(p)}`); // the page may not have slid away
      assert.equal(await p.evaluate(() => scrollY), 0);
    }
    await t.next(round === 3 ? 'Go to the final' : 'Next round');
  }

  const { guessers, owners, words: real } = await finalists(t);
  const [a, b] = guessers as [Page, Page];
  for (const p of t.pages) await p.getByText('Points are equal, so the game picked').waitFor(); // END-05
  // END-06: one writer to a box, so nobody's word is lost or glued to another.
  await a.locator('#answer-0').click();
  await a.keyboard.type('neck');
  await b.getByText(/is writing here/).waitFor();
  await b.locator('#answer-0').click({ force: true });
  await b.keyboard.type('chain');
  await a.keyboard.type('lace');
  await b.waitForFunction(() => (document.querySelector('#answer-0') as HTMLInputElement).value === 'necklace');
  assert.ok(await b.getByRole('button', { name: 'Suggest these' }).isDisabled(), 'no sending while a teammate is writing');
  await t.shot(b, '8-writing');
  // Both go for the same empty box at the same moment.
  await a.locator('#answer-1').blur();
  await a.locator('#answer-0').blur();
  await Promise.all([a, b].map(async (p, k) => { await p.locator('#answer-2').focus(); await p.keyboard.type(['painter', 'chain'][k]!, { delay: 40 }); }));
  await a.waitForTimeout(900);
  const both = await Promise.all([a, b].map(p => p.locator('#answer-2').inputValue()));
  assert.equal(both[0], both[1], 'both see the same word');
  assert.ok(['painter', 'chain'].includes(both[0]!), `one whole word stands, not ${both[0]}`);
  for (const p of [a, b]) await p.locator('#answer-2').blur();
  await a.locator('#answer-0').fill(real[0]!);
  await a.locator('#answer-0').blur();
  await a.getByRole('button', { name: 'Suggest these' }).click();
  await b.getByRole('button', { name: 'Confirm and send' }).click();
  await owners[0]!.getByRole('button', { name: 'Done checking' }).waitFor();

  // NET-05: the pause can be read on a computer.
  t.pages.splice(1, 1);
  t.names.splice(1, 1);
  await kabir.close();
  await sana.getByText(/^Game paused until Kabir is back\./).waitFor({ timeout: 45_000 });
  const box = (await sana.locator('.game > .banner').boundingBox())!;
  assert.ok(box.width === DESK.width && box.height < 60, `the pause message is ${box.width} by ${box.height}`);
  await t.shot(sana, '9-paused-computer');
  console.log('first timers: ok');
} finally { await t.clear(); }
