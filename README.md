# Decrypto

A word and code guessing game for two teams, played on phones in the browser.

Being rebuilt from scratch. Start with the [game spec](spec/game-spec.md), which is the source of truth. The approved look is in [mockups/index.html](mockups/index.html).

## Commands

Needs Node 24.

```bash
npm install
npm run dev     # http://localhost:8787
npm test
npm run play    # whole games in Chrome, one browser per player
npm run check
```

## Publishing

Push to `main`. GitHub runs every test, including the Playwright games, and publishes to `decrypto.piyushdoorwar.com` only if they all pass. The workflow is in `.github/workflows/ci.yml`. It needs one repository secret, `CLOUDFLARE_API_TOKEN`; without it, the tests run but nothing is published. When a game fails, the run keeps pictures of every player's screen for a week.

`npx cf deploy` still publishes from this computer, without those checks. The `SESSION_KEY` secret is already set in Cloudflare and is kept between deploys. Changing it signs everyone out and gives every player a new ID.

The game can be installed from the browser as an app (`public/manifest.webmanifest`, `src/app/install.ts`). It has no service worker on purpose, so nobody is ever left on an old version.

## How it fits together

| File | What it does |
|---|---|
| `src/rules.ts` | The whole game as plain TypeScript, with no Cloudflare or browser code |
| `src/room.ts` | One room: live connections, saving, dropped phones, deletion after 24 hours |
| `src/worker.ts` | Sign-in, creating and finding rooms, passing connections on |
| `src/google.ts` | Sign in with Google: leaving, coming back, checking the token |
| `src/session.ts` | The signed sign-in cookie |
| `src/bots.ts`, `src/hints.ts` | Practice bots for the test version, and their clue ideas. `BOTS` in `cloudflare.config.ts` turns them off |
| `src/words.ts`, `src/colours.ts`, `src/reactions.ts` | The word sets, the team colours and the reactions players can choose from |
| `src/awards.ts` | The awards on the final screen |
| `src/limits.ts` | Limits on new rooms and wrong codes |
| `src/app/` | The screens, in React. Colours, type and motion live in `theme.css`, coins and tickets in `pieces.tsx`, sounds in `sound.ts` and when they play in `moments.ts` |
| `privacy.html`, `terms.html` | The two public pages, plain HTML with no script. Update them with any change to what is collected, stored or logged |
| `play/` | Whole games played by tapping the real screens. Set `SHOTS=folder` to keep pictures of every screen |

`npm run dev` includes a test sign-in that takes any name, so one person can play several players in separate browser profiles. It is left out of the live build.

## Licence

MIT. The game is inspired by the board game Decrypto, designed by Thomas Dagenais-Lespérance and published by Le Scorpion Masqué. This project is not connected with them.
