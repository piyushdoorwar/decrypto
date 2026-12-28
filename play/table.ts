// Real browsers, one per player, tapping the real screens on this computer.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, errors, type Browser, type Locator, type Page } from 'playwright-core';
import { createServer, type ViteDevServer } from 'vite';

export class Table {
  pages: Page[] = [];
  names: string[] = [];
  code = '';
  faults: string[] = [];
  /** This player has a mouse and a keyboard instead of a phone. */
  atComputer = '';
  readonly home: string;
  readonly server: ViteDevServer;
  readonly browser: Browser;
  readonly state: string;
  readonly shots: string;
  private constructor(home: string, server: ViteDevServer, browser: Browser, state: string, shots: string) {
    this.home = home;
    this.server = server;
    this.browser = browser;
    this.state = state;
    this.shots = shots;
  }

  static async set(name: string, port: number, mode = 'development') {
    const state = await mkdtemp(join(tmpdir(), `decrypto-${name}-`));
    process.env.TEST_STATE = state;
    const server = await createServer({ mode, logLevel: 'error', cacheDir: join(state, 'vite'), server: { port, strictPort: true, hmr: false } });
    await server.listen();
    const browser = await chromium.launch({ channel: 'chrome' });
    const shots = process.env.SHOTS ? join(process.env.SHOTS, name) : '';
    if (shots) await mkdir(shots, { recursive: true });
    return new Table(`http://localhost:${port}`, server, browser, state, shots);
  }

  async clear() {
    // How every screen looked at the end, which is what matters if something failed.
    if (this.shots) await this.all((p, k) => p.screenshot({ path: join(this.shots, `end-${this.names[k]}.png`) }).catch(() => {}));
    await this.browser.close();
    await this.server.close();
    await rm(this.state, { recursive: true, force: true });
    assert.equal(this.faults.join('\n'), '', 'no faults in any browser');
  }

  async player(name: string, width = 360, height = 740) {
    const context = await this.browser.newContext({ viewport: { width, height }, hasTouch: name !== this.atComputer, isMobile: name !== this.atComputer, permissions: ['clipboard-read', 'clipboard-write'] });
    await context.addInitScript(() => sessionStorage.setItem('intro', 'yes')); // play/sign-in.ts watches the opening
    const page = await context.newPage();
    page.setDefaultTimeout(process.env.CI ? 20_000 : 8000); // GitHub's computers are slower
    page.on('pageerror', e => this.faults.push(`${name}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|WebSocket connection/.test(m.text())) this.faults.push(`${name}: ${m.text()}`); });
    return page;
  }

  async signIn(page: Page, name: string) {
    await page.getByLabel("Test player's name").fill(name);
    await page.getByRole('button', { name: 'Sign in as a test player' }).click();
  }

  /** The first player makes the room, and the rest open the invite link. */
  async seat(names: string[]) {
    for (const name of names) {
      const page = await this.player(name);
      if (!this.code) {
        await page.goto(this.home);
        await this.signIn(page, name);
        await page.getByRole('button', { name: 'Create a room' }).click();
        await page.waitForURL(/\/r\//);
        this.code = page.url().split('/r/')[1]!;
      } else {
        await page.goto(`${this.home}/r/${this.code}`);
        await this.signIn(page, name);
        await page.getByRole('button', { name: 'Join the room' }).click();
      }
      await page.getByRole('heading', { name: this.code }).waitFor();
      this.pages.push(page);
      this.names.push(name);
    }
  }
  get host() { return this.pages[0]!; }

  async all(work: (page: Page, k: number) => Promise<unknown>) { await Promise.all(this.pages.map(work)); }

  async shot(page: Page, name: string) {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth) - page.viewportSize()!.width;
    if (wide > 0) this.faults.push(`${name} is ${wide}px too wide`);
    // During a game the page itself never scrolls, or its menu could slide away and leave an empty screen.
    const long = await page.evaluate(() => (document.querySelector('.game') ? document.documentElement.scrollHeight - innerHeight : 0));
    if (long > 0) this.faults.push(`${name} is ${long}px longer than the screen`);
    if (this.shots) await page.screenshot({ path: join(this.shots, `${name}.png`), fullPage: true });
  }

  async begin() {
    await this.host.getByRole('button', { name: 'Start the game' }).click();
    await this.all(p => p.getByRole('button', { name: 'Ready', exact: true }).click());
  }

  async givers() {
    const out: { page: Page; team: 'm' | 'i'; code: number[] }[] = [];
    await this.all(async page => {
      await page.getByRole('heading', { name: /^(Give a clue for each word|.* is writing your clues|.* has sent your clues)$/ }).waitFor();
      if (!await page.getByRole('button', { name: 'Send clues' }).count()) return;
      const code = (await page.locator('.clue .coin').allInnerTexts()).map(Number);
      out.push({ page, team: await page.locator('.screen.m').count() ? 'm' : 'i', code });
    });
    assert.equal(out.length, 2);
    return out;
  }

  n = 0;
  async write(page: Page) {
    for (const k of [0, 1, 2]) await page.locator(`#clue-${k}`).fill(`clue${++this.n}`);
    await page.getByRole('button', { name: 'Send clues' }).click();
  }

  /** Makes every guess on the screen until nothing is left. `pick` decides the numbers for each code. */
  async guess(pick: (kind: 'decode' | 'intercept', side: 'm' | 'i') => number[]) {
    // Limited by time, not by looks: a button waiting for the room's answer can be looked at 60 times in a second.
    const until = Date.now() + (process.env.CI ? 60_000 : 20_000);
    while (Date.now() < until) {
      let acted = false;
      for (const page of this.pages) {
        if (await page.getByText('Codes revealed', { exact: true }).count()) return;
        try {
          const confirm = page.getByRole('button', { name: 'Confirm' });
          if (await confirm.isVisible()) {
            await inViewport(confirm, 'Confirm');
            await confirm.click({ timeout: 800 });
            acted = true;
            continue;
          }
          if (!await page.getByRole('button', { name: /^(Suggest this|Lock guess)$/ }).count()) continue;
          const side = await page.locator('.screen.m').count() ? 'm' : 'i';
          const kind = await page.getByRole('heading', { name: /^Which numbers/ }).count() ? 'decode' : 'intercept';
          for (const d of pick(kind, side)) {
            const coin = page.locator('.pick button').nth(d - 1);
            if (await coin.isEnabled()) {
              await coin.click({ timeout: 800 });
              acted = true;
            }
          }
          const lock = page.getByRole('button', { name: /^(Suggest this|Lock guess)$/ });
          if (await lock.count() && await lock.isEnabled()) {
            await inViewport(lock, 'Lock or suggest guess');
            await lock.click({ timeout: 800 });
            acted = true;
          }
        } catch (error) {
          // The screen moved on under the finger. Look again.
          if (!(error instanceof errors.TimeoutError)) throw error;
          acted = true;
        }
      }
      if (!acted) await this.host.waitForTimeout(50);
    }
    const screens = await Promise.all(this.pages.map(async (p, k) => `${this.names[k]}: ${(await p.locator('body').innerText()).replace(/\s+/g, ' ')}`));
    assert.fail(`the guesses never finished\n${screens.join('\n')}`);
  }

  /** Decodes alone, as the only partner of the clue-giver. */
  async decode(page: Page, code: number[]) {
    await page.getByRole('heading', { name: /^Which numbers/ }).waitFor();
    for (const d of code) await page.locator('.pick button').nth(d - 1).click();
    await page.getByRole('button', { name: 'Lock guess' }).click();
  }

  async next(label: string | RegExp = 'Next round') {
    await this.host.getByText('Codes revealed', { exact: true }).waitFor();
    await skipResult(this.host);
    await this.readResult();
    await this.host.getByRole('button', { name: label }).click();
  }

  async readResult() {
    await this.all(async p => {
      if (p === this.host) return;
      await p.locator('.game').getByText(/^(Codes revealed|Words revealed)$/).waitFor();
      await skipResult(p);
      const read = p.getByRole('button', { name: 'Done reading' });
      await inViewport(read, 'Done reading');
      await read.click();
    });
  }
}

export async function skipResult(page: Page) {
  const skip = page.getByRole('button', { name: 'Skip animation' });
  if (!await skip.count()) return;
  try {
    await skip.click({ timeout: 1500 });
  } catch (error) {
    // The animation can finish while Playwright is trying to tap its skip button.
    if (!(error instanceof errors.TimeoutError) || await skip.count()) throw error;
  }
}

/** Capture the opening score in the browser, before the animation can finish. */
export async function firstRevealScore(page: Page, reveal: () => Promise<void>) {
  const start = await page.evaluateHandle(() => {
    const snapshot = { score: null as string | null };
    const observer = new MutationObserver(() => {
      if (document.querySelector('.primary-action button')?.textContent !== 'Skip animation') return;
      snapshot.score = document.querySelector('.score')?.getAttribute('aria-label') ?? null;
      if (snapshot.score !== null) observer.disconnect();
    });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true });
    return { snapshot, observer };
  });
  try {
    await reveal();
    const score = await page.waitForFunction(start => start.snapshot.score, start);
    return await score.jsonValue();
  } finally {
    await start.evaluate(({ observer }) => observer.disconnect());
    await start.dispose();
  }
}

/** UI-21: a result brings a player back from another tab without a tap. */
export async function broughtBack(page: Page, text: string) {
  await page.getByRole('button', { name: 'Play', exact: true }).and(page.locator('[aria-current="page"]')).waitFor();
  await page.locator('.game').getByText(text, { exact: true }).waitFor();
}

export async function leaveAndReturnToResult(page: Page) {
  const current = page.locator('[aria-current="page"]');
  for (const name of ['Clues', 'Play']) {
    const tab = page.getByRole('button', { name, exact: true });
    await tab.click();
    await tab.and(current).waitFor();
  }
}

/** Playwright clicks can scroll to offscreen controls, so check the live hit target first. */
export async function inViewport(button: Locator, label: string) {
  assert.ok(await button.evaluate(e => {
    const { top, bottom, left, right } = e.getBoundingClientRect();
    const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    return top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth && e.contains(hit);
  }), `${label} is in the viewport and tappable`);
}

/** The pages of the team whose turn it is in the final, the other team's pages, and the words to be named. */
export async function finalists(t: Table) {
  await t.all(p => p.getByRole('heading', { name: /^Name .* four words$|turn to guess your words$/ }).waitFor());
  const guessers: Page[] = [];
  const owners: Page[] = [];
  for (const p of t.pages) (await p.getByRole('heading', { name: /^Name .* four words$/ }).count() ? guessers : owners).push(p);
  return { guessers, owners, words: (await owners[0]!.locator('.words .word').allInnerTexts()).map(w => w.trim()) };
}

/** RND-02a: the numbers the code being guessed must have, as this player is told. */
export async function mustHave(page: Page): Promise<number[]> {
  const line = page.locator('.must');
  return await line.count() ? [...(await line.innerText()).matchAll(/[1-4]/g)].map(m => Number(m[0])) : [];
}

export const wrong = (c: number[]) => [c[1]!, c[0]!, c[2]!];
