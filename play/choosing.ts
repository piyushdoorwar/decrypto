// The clue-giver chooses the code, a number counts twice at most, left-out numbers come back, and clues keep away from the words (RND-02 to RND-06).
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { inViewport, Table } from './table.ts';

const t = await Table.set('choosing', 8812);
try {
  await t.seat(['Ravi', 'Kabir', 'Asha', 'Sana']);
  await t.host.getByRole('button', { name: '3 rounds' }).click();
  await t.begin();
  const row = (p: Page, k: number) => p.locator('.clue').nth(k);
  const choose = async (p: Page, k: number, d: number) => {
    await row(p, k).getByRole('button', { name: /Change it$/ }).click();
    await row(p, k).locator('.numbers button').nth(d - 1).click();
  };
  const digits = async (p: Page) => (await p.locator('.clue .coin').allInnerTexts()).map(Number);
  /** Chooses every number, going round by way of ones that are free. */
  const setCode = async (p: Page, code: number[]) => {
    for (let turn = 0; turn < 4 && (await digits(p)).join('') !== code.join(''); turn++) for (const [k, d] of code.entries()) {
      const now = await digits(p);
      if (now[k] !== d && now.filter(x => x === d).length < 2) await choose(p, k, d);
    }
    assert.deepEqual(await digits(p), code);
  };

  // Round 1: 1 1 2 for Marigold.
  let givers = await t.givers();
  let m = givers.find(g => g.team === 'm')!;
  let i = givers.find(g => g.team === 'i')!;
  const p = m.page;
  await p.setViewportSize({ width: 320, height: 568 });
  const words = (await p.locator('.all-words .word').allInnerTexts()).map(w => w.trim());
  assert.equal(words.length, 4, 'all four words are shown');
  assert.equal(await p.getByText('Left out', { exact: true }).count(), 1);
  await p.locator('#clue-0').fill('quibbling');
  await t.shot(p, '1-give-small');
  await setCode(p, [1, 1, 2]);
  assert.equal(await p.getByText('Left out', { exact: true }).count(), 2);
  assert.equal(await p.locator('#clue-0').inputValue() === 'quibbling', m.code[0] === 1, 'another number starts its clue again');
  await p.getByText("Your team’s next code must have 3 and 4 in it.").waitFor();
  await row(p, 2).getByRole('button', { name: /Change it$/ }).click();
  assert.ok(await row(p, 2).locator('.numbers button').first().isDisabled(), 'a third 1 cannot be chosen');
  await t.shot(p, '2-choose-small');
  await row(p, 2).getByRole('button', { name: /Change it$/ }).click();
  // RND-06: the end of a word is refused, even one that was left out.
  await p.locator('#clue-0').fill(words[3]!.slice(-3));
  await p.locator('#clue-1').click();
  await p.getByText(/^That (is too close to|clue contains) your word /).waitFor(); // a word of three letters is contained whole
  await t.shot(p, '3-too-close');
  await p.reload();
  await p.locator('#clue-0').waitFor();
  assert.deepEqual(await digits(p), [1, 1, 2], 'the chosen code survives a reload');
  await t.write(p);
  await p.setViewportSize({ width: 360, height: 740 });
  await t.write(i.page);

  // A number is placed twice, by tapping and by dragging.
  const reader = t.pages.find((x, k) => x !== p && k % 2 === t.pages.indexOf(p) % 2)!;
  await reader.getByRole('heading', { name: /^Which numbers/ }).waitFor();
  const one = reader.locator('.pick button').first();
  await one.click();
  await one.click();
  assert.ok(await one.isDisabled(), 'and not a third time');
  await reader.locator('.slots button').nth(0).click();
  await one.dragTo(reader.locator('.slots > div').nth(0));
  await reader.locator('.pick button').nth(1).click();
  assert.equal((await reader.locator('.slots .coin').allInnerTexts()).join(''), '112');
  await reader.getByRole('button', { name: 'Lock guess' }).click();
  await t.guess((_, side) => (side === 'm' ? [1, 1, 2] : i.code));
  await t.host.getByText('Both codes were safe. No points.').waitFor();
  await t.next();

  // Round 2: Marigold must use 3 and 4.
  givers = await t.givers();
  m = givers.find(g => g.team === 'm')!;
  i = givers.find(g => g.team === 'i')!;
  assert.ok(m.code.includes(3) && m.code.includes(4), 'the suggestion follows the rule');
  await setCode(m.page, [3, 1, 1]);
  for (const k of [0, 1, 2]) await m.page.locator(`#clue-${k}`).fill(`quibbling${k}`);
  await m.page.getByText('The code must have 3 and 4 in it, because they were left out last time.').waitFor();
  assert.ok(await m.page.getByRole('button', { name: 'Send clues' }).isDisabled());
  await t.shot(m.page, '4-must');
  await setCode(m.page, [3, 4, 4]);
  await t.write(m.page);
  await t.write(i.page);
  const rival = i.page; // the giver goes straight to cracking
  await rival.setViewportSize({ width: 320, height: 568 });
  await rival.getByText('This code has 3 and 4 in it.').waitFor();
  for (const d of [1, 2, 3]) await rival.locator('.pick button').nth(d - 1).click();
  await rival.getByText('The code must have 3 and 4 in it').waitFor();
  assert.ok(await rival.getByRole('button', { name: 'Suggest this' }).isDisabled(), 'an impossible guess cannot be sent');
  await t.shot(rival, '5-crack-small');
  for (const k of [0, 1, 2]) await inViewport(rival.locator('.slots .word').nth(k), `clue ${k + 1}`);
  for (const k of [0, 1, 2]) await rival.locator('.slots button').nth(k).click();
  await t.guess((_, side) => (side === 'm' ? [3, 4, 4] : i.code));
  await t.host.getByText("Indigo cracked Marigold's code.").waitFor();
  await t.shot(t.host, '6-reveal');
  console.log('choosing: ok');
} finally { await t.clear(); }
