// The harsh cases: 200% text, the longest names and clues, a wide phone, and little height with the keyboard open.
import assert from 'node:assert/strict';
import type { Page } from 'playwright-core';
import { finalists, inViewport, skipResult, Table, wrong } from './table.ts';

const t = await Table.set('phone-sizes', 8804);
const LONG = 'Wmxqzwjkvw'.repeat(4);

/** Looks at one screen at each size, and reports anything that sticks out or is too small to tap. */
async function check(page: Page, name: string) {
  await page.addStyleTag({ content: 'html.big{font-size:200%}' });
  for (const [size, width, height, big] of [['360', 360, 740, false], ['390', 390, 780, false], ['430', 430, 932, false], ['200', 360, 740, true]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(on => document.documentElement.classList.toggle('big', on), big);
    const action = page.locator('.primary-action > button');
    if (await action.count() && !await page.locator('dialog[open]').count()) await inViewport(action, `${name} primary action at ${size}`);
    // Compared with the real width: a phone's browser widens its own idea of the page to fit what overflows.
    const faults = await page.evaluate(({ width, height }) => {
      const out: string[] = [];
      if (document.documentElement.scrollWidth > width) out.push(`page is ${document.documentElement.scrollWidth - width}px too wide`);
      const tabs = document.querySelector('.game > .tabs')?.getBoundingClientRect();
      if (tabs && (tabs.top < 0 || tabs.bottom > height)) out.push('game tabs are outside the viewport');
      const texts: { r: DOMRect; text: string; fixed: boolean }[] = [];
      const walk = document.createTreeWalker(document.querySelector('dialog[open]') ?? document.querySelector('.screen')!, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode;
        if (!node.textContent!.trim() || node.parentElement!.closest('.hush')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width > 1) texts.push({ r, text: node.textContent!, fixed: !node.parentElement!.closest('.game-scroll, .lobby-scroll') });
      }
      for (const { r, text } of texts) if (r.left < 0 || r.right > width) out.push(`text "${text}" runs off the screen`);
      for (const [k, a] of texts.entries()) for (const b of texts.slice(k + 1)) {
        const over = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const down = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (a.fixed !== b.fixed) continue; // the page scrolls under the buttons that stay in reach
        if (a.text !== b.text && over > 2 && down > Math.min(a.r.height, b.r.height) * 0.4) out.push(`"${a.text}" overlaps "${b.text}"`);
      }
      for (const e of document.querySelectorAll<HTMLElement>('button, input')) {
        const r = e.getBoundingClientRect();
        const label = e.ariaLabel || e.innerText || e.id;
        if (r.width && (r.left < -1 || r.right > width + 1)) out.push(`"${label}" sticks out`);
        if (r.height && r.height < 44 && !e.closest('.hist')) out.push(`"${label}" is only ${Math.round(r.height)}px high`);
      }
      return [...new Set(out)];
    }, { width, height });
    t.faults.push(...faults.map(f => `${name} at ${size}: ${f}`));
    if (size === '200') await t.shot(page, `${name}-200`);
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await page.evaluate(() => document.documentElement.classList.remove('big'));
}

try {
  await t.seat(['Venkatanarasimharaju', 'WWWWWWWWWWWWWWWWWWWW', 'Asha', 'Sana']);
  for (const [team, name] of [['Marigold', 'WMWMWMWMWMWMWM'], ['Indigo', 'Venkatanarasim']] as const) {
    await t.host.getByRole('button', { name: `Edit name or colour for ${team}` }).click();
    await t.host.getByLabel('Team name').fill(name);
    if (team === 'Indigo') await check(t.host, '0-edit-team');
    await t.host.getByRole('button', { name: 'Save' }).click();
    await t.host.locator('.stub', { hasText: name }).waitFor();
  }
  await t.host.getByRole('button', { name: '3 rounds' }).click();
  await check(t.host, '1-lobby');
  await t.host.getByRole('button', { name: 'Start the game' }).click();
  await t.host.getByRole('button', { name: 'Ready', exact: true }).waitFor();
  await check(t.host, '2-words');
  await t.all(p => p.getByRole('button', { name: 'Ready', exact: true }).click());
  for (let round = 1; round <= 3; round++) {
    const givers = await t.givers();
    const code = Object.fromEntries(givers.map(g => [g.team, g.code])) as Record<'m' | 'i', number[]>;
    for (const g of givers) {
      if (round === 1 && g === givers[0]) {
        // With the keyboard open, the box being typed in stays in view, and Send can be reached.
        await g.page.setViewportSize({ width: 360, height: 360 });
        await g.page.locator('#clue-2').tap();
        const box = (await g.page.locator('#clue-2').boundingBox())!;
        assert.ok(box.y >= 0 && box.y + box.height <= 360, 'the box in use is visible');
        await inViewport(g.page.getByRole('button', { name: 'Send clues' }), 'Send clues with the keyboard open');
        const size = await g.page.locator('#clue-2').evaluate(e => parseFloat(getComputedStyle(e).fontSize));
        assert.ok(size >= 16, 'iPhones zoom in on smaller text');
        await g.page.setViewportSize({ width: 360, height: 740 });
      }
      for (const k of [0, 1, 2]) await g.page.locator(`#clue-${k}`).fill(LONG.slice(0, 37) + g.team + (round * 3 + k));
      if (round === 1 && g === givers[0]) await check(g.page, '3-give');
      await g.page.getByRole('button', { name: 'Send clues' }).click();
    }
    const seer = t.pages.find(p => !givers.some(g => g.page === p))!;
    await seer.getByRole('heading', { name: /^Which numbers/ }).waitFor();
    if (round === 1) await check(seer, '4-decode');
    else {
      const giver = givers[0]!.page;
      await giver.getByRole('heading', { name: /^Crack/ }).waitFor();
      await check(giver, '5-intercept');
      await giver.getByRole('button', { name: 'Clues', exact: true }).click();
      await check(giver, '6-clues');
      await giver.getByRole('button', { name: 'Help', exact: true }).click();
      await check(giver, '7-help');
      await giver.getByRole('button', { name: 'Play', exact: true }).click();
    }
    await t.guess((kind, side) => (kind === 'decode' ? wrong(code[side]) : code[side])); // everyone misreads
    await t.host.getByText('Codes revealed', { exact: true }).waitFor();
    await skipResult(t.host);
    if (round === 2) await check(t.host, '8-reveal');
    await t.next(round === 3 ? 'Go to the final' : 'Next round');
  }
  const { guessers, owners } = await finalists(t);
  await guessers[0]!.locator('#answer-0').fill(LONG);
  await check(guessers[0]!, '9-naming');
  await check(owners[0]!, '10-their-turn');
  await guessers[0]!.getByRole('button', { name: 'Suggest these' }).click();
  await guessers[1]!.getByRole('button', { name: 'Confirm and send' }).click();
  await owners[0]!.getByRole('button', { name: 'Done checking' }).waitFor();
  await check(owners[0]!, '11-check');
  await check(guessers[0]!, '12-being-checked');
  await owners[0]!.getByRole('button', { name: 'Done checking' }).click();
  await t.host.getByRole('button', { name: 'Skip animation' }).click();
  await check(t.host, '13-named');
  console.log('phone sizes: ok');
} finally { await t.clear(); }
